import { useEffect, useRef, useState } from 'react'
import { estadoDoServidor } from '../dados/jogo'
import type { Capitulo, Chamado } from '../dados/tipos'
import type { Progresso } from '../progresso/progresso'

interface Props {
  capitulo: Capitulo
  chamados: Chamado[]
  progresso: Progresso
  selecionado?: string
  recuado: boolean
  recemResolvido?: string
  aoAbrirServidor: (id: string) => void
}

const LARG = 154
const ALT = 64

/** O mapa da Acme Cloud: servidores com status ao vivo e conexões com tráfego. */
export function Mapa(p: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [tam, setTam] = useState({ w: 700, h: 460 })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new ResizeObserver(([e]) => setTam({ w: e.contentRect.width, h: e.contentRect.height }))
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const altUtil = p.recuado ? tam.h * 0.52 : tam.h - 30
  const pos = (x: number, y: number) => ({ left: (x / 100) * (tam.w - LARG), top: 30 + (y / 100) * Math.max(120, altUtil - ALT) })
  const centro = (id: string) => {
    const s = p.capitulo.servidores.find((v) => v.id === id)!
    const { left, top } = pos(s.x, s.y)
    const larg = s.tipo === 'nuvem' ? 96 : LARG
    return { x: left + larg / 2, y: top + ALT / 2 }
  }
  const estados = Object.fromEntries(p.capitulo.servidores.map((s) => [s.id, estadoDoServidor(s, p.chamados, p.progresso)]))

  return (
    <section ref={ref} className={`mapa ${p.recuado ? 'recuado' : ''}`} aria-label="Mapa da infraestrutura">
      <div className="mapa-legenda rotulo">Mapa da infraestrutura · clique num servidor para abrir o terminal</div>
      <svg aria-hidden>
        <defs>
          <linearGradient id="lnB" x1="0" x2="1"><stop offset="0" stopColor="#4FD1FF" stopOpacity=".55" /><stop offset="1" stopColor="#9D8CFF" stopOpacity=".55" /></linearGradient>
          <linearGradient id="lnR" x1="0" x2="1"><stop offset="0" stopColor="#4FD1FF" stopOpacity=".5" /><stop offset="1" stopColor="#FF5C7A" stopOpacity=".95" /></linearGradient>
        </defs>
        {p.capitulo.conexoes.map(([a, b]) => {
          const A = centro(a)
          const B = centro(b)
          const mx = (A.x + B.x) / 2
          const d = `M${A.x} ${A.y} C ${mx} ${A.y}, ${mx} ${B.y}, ${B.x} ${B.y}`
          const quente = estados[a]?.estado === 'incidente' || estados[b]?.estado === 'incidente'
          return (
            <g key={a + b}>
              <path className="conexao" d={d} stroke={quente ? 'url(#lnR)' : 'url(#lnB)'} strokeWidth={quente ? 2.2 : 1.5} />
              <circle r={quente ? 3 : 2.4} fill={quente ? '#FF5C7A' : '#4FD1FF'} className="particula" style={{ offsetPath: `path('${d}')`, animationDelay: `${(a.length * 0.37) % 3}s` }} />
            </g>
          )
        })}
      </svg>
      {p.capitulo.servidores.map((s) => {
        const { left, top } = pos(s.x, s.y)
        if (s.tipo === 'nuvem')
          return (
            <div key={s.id} className="no nuvem" style={{ left, top }}>
              <div className="nome">{s.nome}</div>
              <div className="funcao">{s.funcao}</div>
            </div>
          )
        const { estado, chamado } = estados[s.id]
        const cls = ['no', estado, p.selecionado === s.id && 'selecionado', p.recemResolvido === s.id && 'resolvido-agora'].filter(Boolean).join(' ')
        const uso = estado === 'saudavel' ? Math.min(s.uso ?? 30, 60) : (s.uso ?? 30)
        const corUso = uso >= 90 ? 'var(--rosa)' : uso >= 75 ? 'var(--ambar)' : 'var(--verde)'
        return (
          <button key={s.id} className={cls} style={{ left, top }} onClick={() => p.aoAbrirServidor(s.id)}
            aria-label={`${s.nome}, ${s.funcao}, ${s.distro}. ${chamado ? `Chamado ${chamado.id} aberto, prioridade ${chamado.prioridade}` : 'Sem chamados'}`}>
            {chamado && <span className="selo" style={{ background: estado === 'incidente' ? 'var(--rosa)' : 'var(--ambar)' }}>#{chamado.id} · {chamado.prioridade}</span>}
            <div className="nome">{s.nome}<i className="status" /></div>
            <div className="funcao">{s.funcao} · {s.distro}</div>
            <div className="uso"><i style={{ width: `${uso}%`, background: corUso }} /></div>
          </button>
        )
      })}
    </section>
  )
}
