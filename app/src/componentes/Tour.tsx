import { useEffect, useLayoutEffect, useState } from 'react'

export interface EtapaTour {
  alvo: string
  titulo: string
  texto: string
}

interface Props {
  etapas: EtapaTour[]
  aoTerminar: () => void
  aoPular: () => void
  textoFinal: string
}

/** Tour da primeira vez: destaca uma parte da tela por vez e explica para que ela serve. */
export function Tour({ etapas, aoTerminar, aoPular, textoFinal }: Props) {
  const [i, setI] = useState(0)
  const [r, setR] = useState<DOMRect | null>(null)
  const e = etapas[i]

  useLayoutEffect(() => {
    const medir = () => setR(document.querySelector(e.alvo)?.getBoundingClientRect() ?? null)
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [e.alvo])

  useEffect(() => {
    const t = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') aoPular()
      if (ev.key === 'ArrowRight' || ev.key === 'Enter') (i < etapas.length - 1 ? setI(i + 1) : aoTerminar())
      if (ev.key === 'ArrowLeft' && i > 0) setI(i - 1)
    }
    window.addEventListener('keydown', t)
    return () => window.removeEventListener('keydown', t)
  }, [i, etapas.length, aoPular, aoTerminar])

  const m = 8
  const caixa = r && { left: r.left - m, top: r.top - m, width: r.width + 2 * m, height: r.height + 2 * m }
  const W = 320
  let cartao: React.CSSProperties = { left: '50%', top: '50%', transform: 'translate(-50%,-50%)' }
  if (caixa) {
    const direita = caixa.left + caixa.width + 16
    const esquerda = caixa.left - W - 16
    if (direita + W < window.innerWidth) cartao = { left: direita, top: Math.max(16, Math.min(caixa.top, window.innerHeight - 260)) }
    else if (esquerda > 0) cartao = { left: esquerda, top: Math.max(16, Math.min(caixa.top, window.innerHeight - 260)) }
    else cartao = { left: Math.max(16, caixa.left), top: Math.min(caixa.top + caixa.height + 16, window.innerHeight - 260) }
  }
  const ultima = i === etapas.length - 1

  return (
    <div className="tour" role="dialog" aria-modal aria-label="Tour da tela">
      {caixa ? <div className="tour-foco" style={caixa} /> : <div className="tour-fundo" />}
      <div className="tour-cartao vidro" style={{ ...cartao, width: W }}>
        <span className="rotulo">{i + 1} de {etapas.length}</span>
        <h3>{e.titulo}</h3>
        <p>{e.texto}</p>
        <div className="tour-acoes">
          <button className="botao fantasma pequeno" onClick={aoPular}>Pular tour</button>
          <div style={{ flex: 1 }} />
          {i > 0 && <button className="botao pequeno" onClick={() => setI(i - 1)}>Voltar</button>}
          <button className="botao principal pequeno" onClick={() => (ultima ? aoTerminar() : setI(i + 1))}>{ultima ? textoFinal : 'Próximo'}</button>
        </div>
        <div className="tour-pontos">{etapas.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
      </div>
    </div>
  )
}
