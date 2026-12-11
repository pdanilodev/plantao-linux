import { link } from '../rotas'

/** Barra do topo das páginas de leitura: início, trilha e aulas. */
export function BarraTopo({ ativa, aoAbrirProgresso }: { ativa: 'inicio' | 'aprender' | 'plantao'; aoAbrirProgresso: () => void }) {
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
        <a className="botao pequeno fantasma" href="https://github.com/pdanilodev/plantao-linux" target="_blank" rel="noreferrer">GitHub</a>
        <button className="botao pequeno" onClick={aoAbrirProgresso}>Meu progresso</button>
      </div>
    </header>
  )
}
