import { useEffect, useRef, useState } from 'react'
import { estadoDoServidor } from '../dados/jogo'
import type { Capitulo, Chamado } from '../dados/tipos'
import type { Progresso } from '../progresso/progresso'
import { infoDistro, SeloDistro } from './Distro'

interface Props {
  capitulo: Capitulo
  chamados: Chamado[]
  progresso: Progresso
  selecionado?: string
  recuado: boolean
  recemResolvido?: string
  aoAbrirServidor: (id: string) => void
}

const NUVEM = { w: 112, h: 64 }
const TEXTO_ESTADO = { saudavel: 'rodando', atencao: 'atenção', incidente: 'incidente' } as const

const corDe = (v: number) => (v >= 90 ? 'var(--rosa)' : v >= 75 ? 'var(--ambar)' : 'var(--verde)')

function Metrica({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="metrica" title={`${rotulo}: ${valor}% em uso`}>
      <div className="metrica-topo"><span>{rotulo}</span><b style={{ color: valor >= 75 ? corDe(valor) : undefined }}>{valor}%</b></div>
      <div className="barra"><i style={{ width: `${valor}%`, background: corDe(valor) }} /></div>
    </div>
  )
}

/** O mapa da Acme Cloud: cada servidor mostra distro, IP, estado e o uso de CPU, memória e disco. */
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

  const compacto = p.recuado || tam.w < 560 || tam.h < 460
  const LARG = compacto ? 172 : 200
  const ALT = compacto ? 84 : 142
  const altUtil = p.recuado ? tam.h * 0.52 : tam.h - 40
  const pos = (x: number, y: number) => ({ left: 8 + (x / 100) * (tam.w - LARG - 16), top: 40 + (y / 100) * Math.max(120, altUtil - ALT - 30) })
  const caixa = (id: string) => {
    const s = p.capitulo.servidores.find((v) => v.id === id)!
    const { left, top } = pos(s.x, s.y)
    return s.tipo === 'nuvem' ? { left, top, w: NUVEM.w, h: NUVEM.h } : { left, top, w: LARG, h: ALT }
  }
  const centro = (id: string) => {
    const c = caixa(id)
    return { x: c.left + c.w / 2, y: c.top + c.h / 2 }
  }
  const estados = Object.fromEntries(p.capitulo.servidores.map((s) => [s.id, estadoDoServidor(s, p.chamados, p.progresso)]))

  // A área da rede interna envolve todos os servidores (menos a internet).
  const internos = p.capitulo.servidores.filter((s) => s.tipo !== 'nuvem').map((s) => caixa(s.id))
  const rede = internos.length && {
    left: Math.min(...internos.map((c) => c.left)) - 22,
    top: Math.min(...internos.map((c) => c.top)) - 22,
    right: Math.max(...internos.map((c) => c.left + c.w)) + 22,
    bottom: Math.max(...internos.map((c) => c.top + c.h)) + 34,
  }
  if (rede) rede.right = Math.max(rede.right, rede.left + 290)
  const total = internos.length
  const comProblema = Object.values(estados).filter((e) => e.estado !== 'saudavel').length

  return (
    <section ref={ref} className={`mapa ${p.recuado ? 'recuado' : ''}`} aria-label="Mapa da infraestrutura">
      <div className="mapa-legenda">
        <span className="rotulo">Mapa da infraestrutura</span>
        <span className="mapa-resumo">
          {total} {total === 1 ? 'servidor' : 'servidores'} · {comProblema ? <b>{comProblema} com chamado</b> : 'todos rodando'} · clique num servidor para abrir o terminal
        </span>
      </div>
      {rede && (
        <div className="mapa-rede" style={{ left: rede.left, top: rede.top, width: rede.right - rede.left, height: rede.bottom - rede.top }}>
          <span>{p.capitulo.rede?.nome ?? 'rede interna'}{p.capitulo.rede && <em>{p.capitulo.rede.faixa}</em>}</span>
        </div>
      )}
      <svg aria-hidden>
        {p.capitulo.conexoes.map(([a, b]) => {
          const A = centro(a)
          const B = centro(b)
          const mx = (A.x + B.x) / 2
          const d = `M${A.x} ${A.y} C ${mx} ${A.y}, ${mx} ${B.y}, ${B.x} ${B.y}`
          const quente = estados[a]?.estado === 'incidente' || estados[b]?.estado === 'incidente'
          return (
            <g key={a + b}>
              <path className="conexao" d={d} stroke={quente ? '#F0453A' : '#3A3E44'} strokeWidth={quente ? 2.2 : 1.5} />
              <circle r={quente ? 3 : 2.4} fill={quente ? '#F0453A' : '#8A9097'} className="particula" style={{ offsetPath: `path('${d}')`, animationDelay: `${(a.length * 0.37) % 3}s` }} />
            </g>
          )
        })}
      </svg>
      {p.capitulo.servidores.map((s) => {
        const { left, top } = pos(s.x, s.y)
        if (s.tipo === 'nuvem')
          return (
            <div key={s.id} className="no nuvem" style={{ left, top, width: NUVEM.w }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18" />
              </svg>
              <div className="nome">{s.nome}</div>
              <div className="funcao">{s.funcao}</div>
            </div>
          )
        const { estado, chamado } = estados[s.id]
        const cls = ['no', estado, compacto && 'compacto', p.selecionado === s.id && 'selecionado', p.recemResolvido === s.id && 'resolvido-agora'].filter(Boolean).join(' ')
        const disco = estado === 'saudavel' ? Math.min(s.uso ?? 30, 60) : (s.uso ?? 30)
        const d = infoDistro(s.distro)
        return (
          <button key={s.id} className={cls} style={{ left, top, width: LARG }} onClick={() => p.aoAbrirServidor(s.id)}
            aria-label={`${s.nome}, ${s.funcao}, ${s.distro}, ${TEXTO_ESTADO[estado]}. ${chamado ? `Chamado ${chamado.id} aberto, prioridade ${chamado.prioridade}` : 'Sem chamados'}`}>
            {chamado && <span className="selo" style={{ background: estado === 'incidente' ? 'var(--rosa)' : 'var(--ambar)' }}>#{chamado.id} · {chamado.prioridade}</span>}
            <div className="no-cab">
              <SeloDistro distro={s.distro} />
              <div className="no-id">
                <div className="nome">{s.nome}</div>
                <div className="funcao">{s.funcao}</div>
              </div>
            </div>
            {!compacto && (
              <>
                <div className="no-info"><span>{s.distro}</span> · kernel {d.kernel}</div>
                <div className="metricas">
                  <Metrica rotulo="CPU" valor={s.cpu ?? 10} />
                  <Metrica rotulo="RAM" valor={s.ram ?? 30} />
                  <Metrica rotulo="DISCO" valor={disco} />
                </div>
              </>
            )}
            <div className="no-rodape">
              <span className="estado"><i className="status" />{TEXTO_ESTADO[estado]}</span>
              {!compacto && s.ip && <span title={s.no_ar_dias !== undefined ? `no ar há ${s.no_ar_dias} dias` : undefined}>{s.ip}</span>}
            </div>
          </button>
        )
      })}
    </section>
  )
}
