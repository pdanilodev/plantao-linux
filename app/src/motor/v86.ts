import type { Chamado } from '../dados/tipos'
import { lerVerificacao, type Motor, type RaioX } from './tipos'

/**
 * Motor real: um PC emulado pelo v86 rodando Linux de 32 bits no navegador.
 *
 * - O terminal da pessoa fala com a porta serial 0 (ttyS0).
 * - Comandos internos (raio-X, verificação, cenário) vão pela porta serial 1 (ttyS1),
 *   onde a imagem roda o agente /usr/local/bin/plantao-agente. Assim eles nunca
 *   aparecem no terminal nem no histórico da pessoa.
 *
 * As imagens são descritas em /maquinas/manifesto.json, gerado pelas receitas em imagens/.
 * ESTADO: experimental. Ainda não foi testado com uma imagem real.
 */

interface Manifesto {
  v86: { biblioteca: string; wasm: string; bios: string; vgaBios: string }
  imagens: Record<string, { bzimage: string; initrd?: string; cmdline?: string; memoriaMb?: number }>
}

interface EmuladorV86 {
  add_listener(evento: string, fn: (byte: number) => void): void
  serial0_send(dados: string): void
  serial_send_bytes(porta: number, dados: Uint8Array): void
  save_state(): Promise<ArrayBuffer>
  restore_state(estado: ArrayBuffer): Promise<void>
  destroy(): void
}

declare global {
  interface Window {
    V86?: new (opcoes: Record<string, unknown>) => EmuladorV86
  }
}

let manifesto: Manifesto | null | undefined

/** Lê o manifesto das máquinas. Sem ele, o site usa o modo demonstração. */
export async function carregarManifesto(): Promise<Manifesto | null> {
  if (manifesto !== undefined) return manifesto
  try {
    const r = await fetch('./maquinas/manifesto.json')
    manifesto = r.ok ? ((await r.json()) as Manifesto) : null
  } catch {
    manifesto = null
  }
  return manifesto
}

const carregarScript = (src: string) =>
  new Promise<void>((ok, falha) => {
    const s = document.createElement('script')
    s.src = src
    s.onload = () => ok()
    s.onerror = () => falha(new Error(`Não foi possível carregar ${src}`))
    document.head.appendChild(s)
  })

export class MotorV86 implements Motor {
  readonly tipo = 'v86' as const
  private emu?: EmuladorV86
  private chamado?: Chamado
  private ouvintes = new Set<(d: string) => void>()
  private agente = ''
  private esperando: { marca: string; resolver: (saida: string) => void }[] = []
  private dec = new TextDecoder()

  constructor(private m: Manifesto) {}

  async iniciar(chamado: Chamado) {
    const img = this.m.imagens[chamado.maquina.distro]
    if (!img) throw new Error(`Não há imagem para ${chamado.maquina.distro} no navegador. Use o modo local.`)
    if (!window.V86) await carregarScript(this.m.v86.biblioteca)
    this.chamado = chamado
    this.emu = new window.V86!({
      wasm_path: this.m.v86.wasm,
      memory_size: (img.memoriaMb ?? 256) * 1024 * 1024,
      bios: { url: this.m.v86.bios },
      vga_bios: { url: this.m.v86.vgaBios },
      bzimage: { url: img.bzimage },
      initrd: img.initrd ? { url: img.initrd } : undefined,
      cmdline: img.cmdline ?? 'console=ttyS0 quiet',
      autostart: true,
      disable_keyboard: true,
      disable_mouse: true,
    })
    this.emu.add_listener('serial0-output-byte', (b) => {
      const s = this.dec.decode(new Uint8Array([b]), { stream: true })
      if (!this.ouvintes.size) this.pendente += s
      for (const fn of this.ouvintes) fn(s)
    })
    this.emu.add_listener('serial1-output-byte', (b) => this.aoAgente(String.fromCharCode(b)))
    if (chamado.scripts.quebrar) await this.interno(chamado.scripts.quebrar)
  }

  /** Saída que chegou antes de o terminal começar a ouvir. */
  private pendente = ''

  aoReceber(fn: (d: string) => void) {
    this.ouvintes.add(fn)
    if (this.pendente) {
      fn(this.pendente)
      this.pendente = ''
    }
    return () => this.ouvintes.delete(fn)
  }

  escrever(dados: string) {
    this.emu?.serial0_send(dados)
  }

  /** Manda um script ao agente pela ttyS1 e espera a marca de fim. */
  private interno(script: string): Promise<string> {
    const marca = `__PLANTAO_${Math.random().toString(36).slice(2)}__`
    const pacote = `${btoa(unescape(encodeURIComponent(script)))} ${marca}\n`
    return new Promise((resolver) => {
      this.esperando.push({ marca, resolver })
      this.emu?.serial_send_bytes(1, new TextEncoder().encode(pacote))
    })
  }

  private aoAgente(ch: string) {
    this.agente += ch
    for (const [i, e] of this.esperando.entries()) {
      const fim = this.agente.indexOf(e.marca)
      if (fim >= 0) {
        e.resolver(this.agente.slice(0, fim))
        this.agente = this.agente.slice(fim + e.marca.length)
        this.esperando.splice(i, 1)
        break
      }
    }
  }

  async raioX(): Promise<RaioX> {
    const json = await this.interno('plantao-raiox')
    try {
      return JSON.parse(json) as RaioX
    } catch {
      return {}
    }
  }

  async verificar() {
    return lerVerificacao(await this.interno(this.chamado?.scripts.verificar ?? 'echo "FALHA sem verificar.sh"'))
  }

  async salvarEstado() {
    return this.emu?.save_state()
  }

  async restaurar(estado: unknown) {
    if (estado instanceof ArrayBuffer) await this.emu?.restore_state(estado)
  }

  encerrar() {
    this.emu?.destroy()
    this.ouvintes.clear()
  }
}
