import { bloqueio, corPrioridade, ordemDeJogo, relogio, resolvido } from '../dados/jogo'
import type { Capitulo, Chamado } from '../dados/tipos'
import type { Progresso } from '../progresso/progresso'

interface Props {
  capitulo: Capitulo
  chamados: Chamado[]
  progresso: Progresso
  aberto?: Chamado
  slaRestante?: number
  aoAbrir: (c: Chamado) => void
}

export function ProgressoCapitulo({ capitulo, chamados, progresso, aberto }: Pick<Props, 'capitulo' | 'chamados' | 'progresso' | 'aberto'>) {
  const doNivel = aberto ? chamados.filter((c) => c.nivel === aberto.nivel && !c.rascunho) : chamados.filter((c) => !c.rascunho)
  return (
    <div className="progresso-cap">
      <span className="rotulo">Capítulo {capitulo.numero}{aberto ? ` · nível ${aberto.nivel}` : ''}</span>
      <div className="segmentos">
        {doNivel.map((c) => <i key={c.id} className={resolvido(c, progresso) ? 'feito' : aberto?.id === c.id ? 'agora' : ''} title={`#${c.id}`} />)}
      </div>
      <span style={{ fontSize: 11.5, color: 'var(--t2)' }}>{chamados.filter((c) => resolvido(c, progresso)).length} de {chamados.filter((c) => !c.rascunho).length} chamados resolvidos</span>
    </div>
  )
}

export function Fila(p: Props) {
  const pendentes = p.chamados.filter((c) => !resolvido(c, p.progresso) && !c.rascunho)
  const peso = (c: Chamado) => (resolvido(c, p.progresso) ? 3 : c.rascunho ? 2 : bloqueio(c, p.chamados, p.progresso) ? 1 : 0)
  const ordem = [...p.chamados].sort((a, b) => peso(a) - peso(b) || ordemDeJogo(a, b))
  return (
    <aside className="painel-esq vidro" aria-label="Fila de chamados">
      <div className="painel-cab">
        <h2>Chamados</h2>
        <span className="mono" style={{ fontSize: 11, color: 'var(--t3)' }}>{pendentes.length} {pendentes.length === 1 ? 'aberto' : 'abertos'}</span>
        <div style={{ flex: 1 }} />
        {pendentes.length > 0 && <span className="pilula p-ciano"><i />{pendentes.length} na fila</span>}
      </div>
      <div className="lista-chamados">
        {ordem.map((c) => {
          const feito = resolvido(c, p.progresso)
          const motivo = bloqueio(c, p.chamados, p.progresso)
          const ativo = p.aberto?.id === c.id
          const cor = corPrioridade(c.prioridade)
          return (
            <button key={c.id} className={`chamado ${ativo ? 'ativo' : ''} ${ativo && cor !== 'rosa' ? 'calmo' : ''} ${feito ? 'feito' : ''}`} disabled={Boolean(motivo) && !feito} onClick={() => p.aoAbrir(c)}>
              <div className="linha1">
                <span className={`pilula p-${feito ? 'verde' : motivo ? 'cinza' : cor}`}>{feito ? '✓' : c.prova ? 'prova' : c.prioridade}</span>
                <span className="meta">#{c.id}{motivo && !feito ? "" : ` · ${c.servidor}`}</span>
                <div style={{ flex: 1 }} />
                {ativo && p.slaRestante !== undefined && !feito && (
                  <span className="mono" style={{ fontSize: 11, color: p.slaRestante < 300 ? 'var(--rosa)' : 'var(--t2)' }}>{relogio(p.slaRestante)}</span>
                )}
                {motivo && !feito && <span className="meta">{motivo}</span>}
              </div>
              <div className="titulo">{c.titulo}</div>
            </button>
          )
        })}
      </div>
      <ProgressoCapitulo capitulo={p.capitulo} chamados={p.chamados} progresso={p.progresso} aberto={p.aberto} />
    </aside>
  )
}
