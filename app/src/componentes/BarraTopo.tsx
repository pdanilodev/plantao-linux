import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AULAS_PRONTAS } from '../fundamentos/curriculo'
import type { Progresso } from '../progresso/progresso'
import { link } from '../rotas'
import { Anel } from './Anel'

const SECOES = [
  { id: 'inicio', nome: 'Início', href: link.inicio },
  { id: 'aprender', nome: 'Aprender', href: link.aprender },
  { id: 'plantao', nome: 'Chamados', href: link.plantao },
  { id: 'servidor', nome: 'Meu servidor', href: link.servidor },
] as const

/** O topo das páginas de leitura: uma pílula flutuante, centralizada, que fica mais firme ao rolar. */
export { SECOES }

export function BarraTopo({ ativa, aoAbrirProgresso, progresso }: { ativa: 'inicio' | 'aprender' | 'plantao' | 'servidor'; aoAbrirProgresso: () => void; progresso?: Progresso }) {
  const feitas = progresso?.aulas ?? {}
  const n = AULAS_PRONTAS.filter((i) => feitas[i.id] !== undefined).length
  const [rolou, setRolou] = useState(false)
  const nav = useRef<HTMLElement>(null)
  const [marca, setMarca] = useState<{ x: number; w: number }>()

  // A marca laranja segue o link ativo, medido de verdade (os nomes têm larguras diferentes).
  useLayoutEffect(() => {
    const el = nav.current
    if (!el) return
    const medir = () => {
      const a = el.querySelector<HTMLElement>('a[aria-current="page"]')
      setMarca(a ? { x: a.offsetLeft, w: a.offsetWidth } : undefined)
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    document.fonts?.ready.then(medir)
    return () => ro.disconnect()
  }, [ativa])

  useEffect(() => {
    const ver = () => setRolou(window.scrollY > 12)
    ver()
    window.addEventListener('scroll', ver, { passive: true })
    return () => window.removeEventListener('scroll', ver)
  }, [])

  return (
    <header className={`barra-topo flutuante ${rolou ? 'rolou' : ''}`}>
      <div className="topo-pilula">
        <a href={link.inicio} className="marca-topo" aria-label="plantão.linux, início">
          <img src="./favicon.svg" width="26" height="26" alt="" />
          <span>plantão<b>.</b>linux</span>
        </a>
        <nav aria-label="Seções" className="topo-nav" ref={nav}>
          {marca && <span className="topo-nav-marca" aria-hidden style={{ transform: `translateX(${marca.x}px)`, width: marca.w }} />}
          {SECOES.map((s) => (
            <a key={s.id} href={s.href} aria-current={ativa === s.id ? 'page' : undefined} className={`topo-${s.id}`}>{s.nome.startsWith('Meu ') ? <><span className="nav-longo">{s.nome}</span><span className="nav-curto">Servidor</span></> : s.nome}</a>
          ))}
        </nav>
        <div className="barra-topo-acoes">
          <a className="topo-github" href="https://github.com/pdanilodev/plantao-linux" target="_blank" rel="noreferrer" aria-label="Código no GitHub" title="Código no GitHub">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.15-1.11-1.46-1.11-1.46-.9-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.64-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.86v2.76c0 .27.18.58.69.48A10 10 0 0 0 12 2z" /></svg>
          </a>
          <button className="topo-progresso" onClick={aoAbrirProgresso} title="Meu progresso: salvar, levar para outro computador ou recomeçar">
            <Anel valor={n} total={AULAS_PRONTAS.length} tam={22} traco={3} />
            <span><b>{n}</b>/{AULAS_PRONTAS.length}</span>
            <em>Meu progresso</em>
          </button>
        </div>
      </div>
    </header>
  )
}
