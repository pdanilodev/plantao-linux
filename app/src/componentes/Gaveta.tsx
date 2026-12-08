import { useEffect, useRef } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import type { Chamado } from '../dados/tipos'
import type { Disponibilidade } from '../motor'
import type { Motor } from '../motor/tipos'

interface Props {
  aberta: boolean
  cheia: boolean
  chamado?: Chamado
  distro?: string
  motor: Motor | null
  disponibilidade?: Disponibilidade
  aoComando: () => void
  aoDados: (dados: string) => void
  aoDesfazer: () => void
  aoAlternarCheia: () => void
  aoFechar: () => void
  aoAtalho: (tecla: 'verificar' | 'fechar') => void
}

export function Gaveta(p: Props) {
  const caixa = useRef<HTMLDivElement>(null)
  const term = useRef<Terminal>()
  const fit = useRef<FitAddon>()
  const props = useRef(p)
  props.current = p

  useEffect(() => {
    if (!caixa.current) return
    const t = new Terminal({
      fontFamily: "'Geist Mono Variable', ui-monospace, monospace",
      fontSize: 13,
      lineHeight: 1.25,
      cursorBlink: true,
      allowTransparency: true,
      theme: {
        background: '#00000000', foreground: '#C9D6F2', cursor: '#4FD1FF', cursorAccent: '#050913',
        selectionBackground: 'rgba(79,209,255,.25)', black: '#0B1224', blue: '#4FD1FF', cyan: '#4FD1FF',
        green: '#34E0A1', magenta: '#9D8CFF', red: '#FF5C7A', yellow: '#FFB547', white: '#E6EEFF',
        brightBlack: '#53668C', brightBlue: '#7BE0FF', brightGreen: '#7FE7B9', brightRed: '#FF8AA0',
      },
    })
    const f = new FitAddon()
    t.loadAddon(f)
    t.open(caixa.current)
    t.attachCustomKeyEventHandler((e) => {
      if (e.type !== 'keydown') return true
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        props.current.aoAtalho('verificar')
        return false
      }
      if (e.key === 'Escape') {
        props.current.aoAtalho('fechar')
        return false
      }
      return true
    })
    t.onData((d) => {
      props.current.motor?.escrever(d)
      props.current.aoDados(d)
      if (d.includes('\r')) props.current.aoComando()
    })
    term.current = t
    const focar = () => t.focus()
    window.addEventListener('plantao:focar-terminal', focar)
    fit.current = f
    const obs = new ResizeObserver(() => {
      try { f.fit() } catch { /* ainda sem tamanho */ }
    })
    obs.observe(caixa.current)
    return () => {
      window.removeEventListener('plantao:focar-terminal', focar)
      obs.disconnect()
      t.dispose()
    }
  }, [])

  // Liga o terminal ao motor do chamado aberto.
  useEffect(() => {
    const t = term.current
    if (!t || !p.motor) return
    t.reset()
    const parar = p.motor.aoReceber((d) => t.write(d))
    return () => { parar() }
  }, [p.motor])

  useEffect(() => {
    if (p.aberta && p.motor) setTimeout(() => { fit.current?.fit(); term.current?.focus() }, 380)
  }, [p.aberta, p.motor, p.cheia])

  const modo = p.disponibilidade === 'v86' ? { cls: 'p-verde', txt: 'Linux real' } : p.disponibilidade === 'demonstracao' ? { cls: 'p-ambar', txt: 'demonstração' } : undefined

  return (
    <section className={`gaveta vidro ${p.aberta ? 'aberta' : ''} ${p.cheia ? 'cheia' : ''}`} aria-label="Terminal" aria-hidden={!p.aberta}>
      <div className="alca" />
      <div className="gaveta-cab">
        <i className="ponto-vivo" style={{ background: p.motor ? undefined : 'var(--t3)', boxShadow: p.motor ? undefined : 'none' }} />
        <span className="mono" style={{ fontSize: 12 }}>root@{p.chamado?.servidor ?? '—'}</span>
        {p.distro && <span className="pilula p-violeta">{p.distro}</span>}
        {modo && <span className={`pilula ${modo.cls}`}>{modo.txt}</span>}
        <div style={{ flex: 1 }} />
        <button className="botao fantasma pequeno" onClick={p.aoDesfazer} disabled={!p.motor} title="Volta a máquina ao estado do início do chamado">↺ desfazer</button>
        <button className="botao fantasma pequeno" onClick={p.aoAlternarCheia}>{p.cheia ? '⤡ reduzir' : '⤢ tela cheia'}</button>
        <button className="botao fantasma pequeno" onClick={p.aoFechar} aria-label="Fechar terminal">esc ✕</button>
      </div>
      <div className="terminal" ref={caixa} style={{ display: p.motor ? undefined : 'none' }} />
      {!p.motor && p.chamado && (
        <div className="sem-maquina">
          {p.disponibilidade === 'local' ? (
            <div>
              Este chamado roda em <b>{p.distro}</b>, que só existe em 64 bits.<br />Ele precisa do modo local, com Docker ou Podman:
              <br /><pre>docker run -p 8080:8080 ghcr.io/pdanilodev/plantao-linux</pre>
            </div>
          ) : (
            <div>A máquina deste chamado ainda está sendo preparada.<br />Ele entra no jogo numa das próximas versões.</div>
          )}
        </div>
      )}
    </section>
  )
}
