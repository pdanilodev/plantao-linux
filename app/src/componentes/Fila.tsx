import { bloqueio, corPrioridade, iniciais, porPrioridade, relogio, resolvido } from '../dados/jogo'
import type { Capitulo, Chamado, Mensagem } from '../dados/tipos'
import type { Progresso } from '../progresso/progresso'

interface Props {
  capitulo: Capitulo
  chamados: Chamado[]
  progresso: Progresso
  aberto?: Chamado
  slaRestante?: number
  mensagens: Mensagem[]
  alerta?: string
  aoAbrir: (c: Chamado) => void
}

export function Fila(p: Props) {
  const pendentes = p.chamados.filter((c) => !resolvido(c, p.progresso) && !c.rascunho)
  const peso = (c: Chamado) => (resolvido(c, p.progresso) ? 3 : c.rascunho ? 2 : bloqueio(c, p.chamados, p.progresso) ? 1 : 0)
  const ordem = [...p.chamados].sort((a, b) => peso(a) - peso(b) || porPrioridade(a, b))
  const doNivel = p.aberto ? p.chamados.filter((c) => c.nivel === p.aberto!.nivel && !c.rascunho) : []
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
      {p.aberto && (
        <div className="chat" aria-live="polite">
          <div className="chat-cab">
            <span className="avatar">{iniciais(p.aberto.usuario.nome)}</span>
            <b style={{ fontSize: 12 }}>{p.aberto.usuario.nome} · {p.aberto.usuario.setor}</b>
          </div>
          {p.mensagens.map((m, i) => <div key={i} className="balao">“{m.texto}”</div>)}
          {p.alerta && <div className="balao alerta">{p.alerta}</div>}
        </div>
      )}
      <div className="progresso-cap">
        <span className="rotulo">Capítulo {p.capitulo.numero}{p.aberto ? ` · nível ${p.aberto.nivel}` : ''}</span>
        <div className="segmentos">
          {(p.aberto ? doNivel : p.chamados.filter((c) => !c.rascunho)).map((c) => (
            <i key={c.id} className={resolvido(c, p.progresso) ? 'feito' : p.aberto?.id === c.id ? 'agora' : ''} title={`#${c.id}`} />
          ))}
        </div>
        <span style={{ fontSize: 11.5, color: 'var(--t2)' }}>
          {p.chamados.filter((c) => resolvido(c, p.progresso)).length} de {p.chamados.filter((c) => !c.rascunho).length} chamados resolvidos
        </span>
      </div>
    </aside>
  )
}
