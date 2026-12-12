import { AULAS_PRONTAS } from '../fundamentos/curriculo'
import { Anel } from './Anel'
import type { Progresso } from '../progresso/progresso'
import { link } from '../rotas'

/** Barra do topo das páginas de leitura: início, trilha e aulas. */
export function BarraTopo({ ativa, aoAbrirProgresso, progresso }: { ativa: 'inicio' | 'aprender' | 'plantao'; aoAbrirProgresso: () => void; progresso?: Progresso }) {
  const feitas = progresso?.aulas ?? {}
  const n = AULAS_PRONTAS.filter((i) => feitas[i.id] !== undefined).length
  return (
    <header className="barra-topo">
      <a href={link.inicio} className="marca-topo" aria-label="plantão.linux, início">
        <img src="./favicon.svg" width="28" height="28" alt="" />
        <span>plantão<b>.</b>linux</span>
      </a>
      <nav aria-label="Seções">
        <a href={link.inicio} aria-current={ativa === 'inicio' ? 'page' : undefined}>Início</a>
        <a href={link.aprender} aria-current={ativa === 'aprender' ? 'page' : undefined}>Aprender</a>
        <a href={link.plantao} aria-current={ativa === 'plantao' ? 'page' : undefined}>Praticar</a>
      </nav>
      <div className="barra-topo-acoes">
        <a className="topo-github" href="https://github.com/pdanilodev/plantao-linux" target="_blank" rel="noreferrer" aria-label="Código no GitHub">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.15-1.11-1.46-1.11-1.46-.9-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.64-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.86v2.76c0 .27.18.58.69.48A10 10 0 0 0 12 2z" /></svg>
          <span>GitHub</span>
        </a>
        <button className="topo-progresso" onClick={aoAbrirProgresso} title="Meu progresso: salvar, levar para outro computador ou recomeçar">
          <Anel valor={n} total={AULAS_PRONTAS.length} tam={22} traco={3} />
          <span><b>{n}</b>/{AULAS_PRONTAS.length}</span>
          <em>Meu progresso</em>
        </button>
      </div>
    </header>
  )
}
