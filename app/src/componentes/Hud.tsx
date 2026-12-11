import { nivelDe } from '../progresso/progresso'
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
  xp: number
  aoAbrirProgresso: () => void
  aoAbrirGuia: () => void
  aoVerTour: () => void
  fundamentos?: boolean
}

export function Hud(p: Props) {
  const n = nivelDe(p.xp)
  return (
    <header className="hud vidro">
      <img src="./favicon.svg" width="32" height="32" alt="" style={{ flex: "none" }} />
      <div className="hud-titulo">
        <b>Acme Cloud</b>
        <span>{p.fundamentos ? 'Capítulo 0 · Fundamentos' : `Capítulo ${p.capitulo.numero} · ${p.capitulo.titulo}`}</span>
      </div>
      <span className="selo-previa" title="Versão de prévia: as máquinas ainda são simuladas e só os comandos de cada cenário funcionam. O Linux real chega na próxima fase.">prévia</span>
      <nav className="capitulos" aria-label="Capítulos">
        <button aria-pressed={p.fundamentos} onClick={() => p.aoTrocarCapitulo(0)} title="Aulas de fundamentos: distros, SSH, boot e partições">Fundamentos</button>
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
      {!p.fundamentos && <>
      <div className="estatistica"><b>{p.servidores}</b><span>{p.servidores === 1 ? 'servidor' : 'servidores'}</span></div>
      <div className="estatistica"><b style={{ color: p.incidentes ? 'var(--rosa)' : 'var(--verde)' }}>{p.incidentes}</b><span>{p.incidentes === 1 ? 'incidente' : 'incidentes'}</span></div>
      <div className="estatistica"><b style={{ color: 'var(--verde)' }}>{p.disponibilidade.toFixed(1).replace('.', ',')}%</b><span>disponibilidade</span></div>
      </>}
      <div className="estatistica"><b>{relogio(p.segundosDePlantao)}</b><span>de plantão</span></div>
      <button className="nivel" onClick={p.aoAbrirProgresso} title="Progresso: exportar, importar e código">
        <div>
          <div style={{ fontSize: 11.5, textAlign: 'left' }}><b>Nível {n.nivel}</b> <span style={{ color: 'var(--t2)' }} className="mono">{p.xp} XP</span></div>
          <div className="nivel-barra"><i style={{ width: `${(n.noNivel / n.total) * 100}%` }} /></div>
        </div>
        <span className="avatar" style={{ width: 30, height: 30, borderRadius: 9, background: 'rgba(255, 255, 255, 0.06)', color: 'var(--t1)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
        </span>
      </button>
    </header>
  )
}
