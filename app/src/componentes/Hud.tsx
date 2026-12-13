import { link } from '../rotas'
import { relogio } from '../dados/jogo'
import type { Capitulo } from '../dados/tipos'

interface Props {
  capitulo: Capitulo
  capitulos: Capitulo[]
  capituloLiberado: (n: number) => boolean
  aoTrocarCapitulo: (n: number) => void
  servidores: number
  incidentes: number
  disponibilidade: number
  segundosDePlantao: number
  aulasFeitas: number
  chamadosResolvidos: number
  aoAbrirProgresso: () => void
  aoAbrirGuia: () => void
  aoVerTour: () => void
}

export function Hud(p: Props) {
  return (
    <header className="hud vidro">
      <a href={link.inicio} className="hud-volta" title="Voltar ao site">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 18l-6-6 6-6" /></svg>
        <img src="./favicon.svg" width="22" height="22" alt="" />
        <span>plantão<b>.</b>linux</span>
      </a>
      <nav className="hud-nav" aria-label="Seções do site">
        <a href={link.inicio}>Início</a>
        <a href={link.aprender}>Aprender</a>
        <a href={link.plantao} aria-current="page">Chamados</a>
        <a href={link.servidor}>Meu servidor</a>
      </nav>
      <div className="hud-titulo">
        <b>Acme Cloud</b>
        <span>Capítulo {p.capitulo.numero} · {p.capitulo.titulo}</span>
      </div>
      <span className="selo-previa" title="Versão de prévia: as máquinas ainda são simuladas e só os comandos de cada cenário funcionam. O Linux real chega na próxima fase.">prévia</span>
      <nav className="capitulos" aria-label="Capítulos">
        {p.capitulos.map((c) => (
          <button key={c.numero} aria-pressed={c.numero === p.capitulo.numero} disabled={!p.capituloLiberado(c.numero)} onClick={() => p.aoTrocarCapitulo(c.numero)} title={c.titulo}>
            Cap. {c.numero}
          </button>
        ))}
      </nav>
      <div className="hud-ajuda">
        <button className="botao pequeno hud-guia" onClick={p.aoAbrirGuia}>📖 Guia</button>
        <button className="botao pequeno" onClick={p.aoVerTour} aria-label="Rever o tour" title="Rever o tour">?</button>
      </div>
      <div style={{ flex: 1 }} />
      <div className="estatistica e1"><b>{p.servidores}</b><span>{p.servidores === 1 ? 'servidor' : 'servidores'}</span></div>
      <div className="estatistica e2"><b style={{ color: p.incidentes ? 'var(--rosa)' : 'var(--verde)' }}>{p.incidentes}</b><span>{p.incidentes === 1 ? 'incidente' : 'incidentes'}</span></div>
      <div className="estatistica e3"><b style={{ color: 'var(--verde)' }}>{p.disponibilidade.toFixed(1).replace('.', ',')}%</b><span>disponibilidade</span></div>
      <div className="estatistica e4"><b>{relogio(p.segundosDePlantao)}</b><span>de plantão</span></div>
      <button className="nivel" onClick={p.aoAbrirProgresso} title="Seu progresso: exportar, importar e código">
        <div style={{ textAlign: 'left' }}>
          <div style={{ fontSize: 11.5 }}><b>Progresso</b></div>
          <div className="mono" style={{ fontSize: 10.5, color: 'var(--t2)' }}>{p.aulasFeitas} aulas · {p.chamadosResolvidos} chamados</div>
        </div>
        <span className="avatar" style={{ width: 30, height: 30, borderRadius: 9, background: 'rgba(255, 255, 255, 0.06)', color: 'var(--t1)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
        </span>
      </button>
    </header>
  )
}
