import type { Chamado } from '../dados/tipos'
import { CenarioArquivos } from './cenarios/arquivos'
import type { Cenario } from './cenarios/cenario'
import { CenarioDisco } from './cenarios/disco'
import { m1011, m1012, m1013, m1014, m1015 } from './cenarios/nivel1'
import { lerVerificacao, type Motor } from './tipos'

const CENARIOS: Record<number, () => Cenario> = {
  1011: () => new CenarioArquivos(m1011),
  1012: () => new CenarioArquivos(m1012),
  1013: () => new CenarioArquivos(m1013),
  1014: () => new CenarioArquivos(m1014),
  1015: () => new CenarioArquivos(m1015),
  1042: () => new CenarioDisco(),
}

export const temDemonstracao = (id: number) => id in CENARIOS

const quebra = (s: string) => s.replace(/\r?\n/g, '\r\n')

/**
 * Motor de demonstração: simula a máquina do chamado em TypeScript, com um
 * editor de linha simples (apagar, histórico, Ctrl+C, Ctrl+L). Serve para
 * jogar e testar a interface enquanto as imagens reais do v86 não ficam prontas.
 */
export class MotorDemonstracao implements Motor {
  readonly tipo = 'demonstracao' as const
  private cenario?: Cenario
  private ouvintes = new Set<(d: string) => void>()
  private linha = ''
  private historico: string[] = []
  private posHist = 0

  async iniciar(chamado: Chamado) {
    const criar = CENARIOS[chamado.id]
    if (!criar) throw new Error(`O chamado #${chamado.id} ainda não tem máquina de demonstração.`)
    this.cenario = criar()
    this.linha = ''
    this.emitir(this.cenario.boasVindas + '\r\n' + this.cenario.prompt())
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

  private emitir(d: string) {
    if (!this.ouvintes.size) this.pendente += d
    for (const fn of this.ouvintes) fn(d)
  }

  private trocarLinha(nova: string) {
    this.emitir('\b \b'.repeat(this.linha.length) + nova)
    this.linha = nova
  }

  escrever(dados: string) {
    const c = this.cenario
    if (!c) return
    if (dados === '\x1b[A' || dados === '\x1b[B') {
      if (!this.historico.length) return
      this.posHist = Math.max(0, Math.min(this.historico.length, this.posHist + (dados === '\x1b[A' ? -1 : 1)))
      this.trocarLinha(this.historico[this.posHist] ?? '')
      return
    }
    if (dados.startsWith('\x1b')) return
    for (const ch of dados) {
      if (ch === '\r' || ch === '\n') {
        const cmd = this.linha
        this.linha = ''
        if (cmd.trim()) {
          this.historico.push(cmd)
          this.posHist = this.historico.length
        }
        const saida = c.rodar(cmd)
        if (saida === null) this.emitir('\x1b[2J\x1b[H' + c.prompt())
        else this.emitir('\r\n' + (saida ? quebra(saida) + '\r\n' : '') + c.prompt())
      } else if (ch === '\x7f' || ch === '\b') {
        if (this.linha) {
          this.linha = this.linha.slice(0, -1)
          this.emitir('\b \b')
        }
      } else if (ch === '\x03') {
        this.linha = ''
        this.emitir('^C\r\n' + c.prompt())
      } else if (ch === '\x0c') {
        this.emitir('\x1b[2J\x1b[H' + c.prompt() + this.linha)
      } else if (ch === '\t') {
        // sem autocompletar na demonstração
      } else if (ch >= ' ') {
        this.linha += ch
        this.emitir(ch)
      }
    }
  }

  async raioX() {
    return this.cenario?.raioX() ?? {}
  }

  async verificar() {
    return lerVerificacao(this.cenario?.verificar() ?? '')
  }

  async salvarEstado() {
    return this.cenario?.estado()
  }

  async restaurar(estado: unknown) {
    if (!this.cenario || estado === undefined) return
    this.cenario.restaurar(estado)
    this.linha = ''
    this.emitir('\r\n\x1b[38;2;79;209;255m↺ máquina restaurada ao snapshot\x1b[0m\r\n' + this.cenario.prompt())
  }

  encerrar() {
    this.ouvintes.clear()
    this.cenario = undefined
  }
}
