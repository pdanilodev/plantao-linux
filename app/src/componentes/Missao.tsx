import { corPrioridade, iniciais, relogio } from '../dados/jogo'
import { passoAtual } from '../dados/trilha'
import type { Chamado, Mensagem } from '../dados/tipos'

interface Props {
  chamado: Chamado
  feitos: ReadonlySet<number>
  resolvido: boolean
  slaRestante?: number
  mensagens: Mensagem[]
  alerta?: string
  aoVerFila: () => void
  aoDigitar: (comando: string) => void
  aoAbrirGuia: () => void
}

/** O chamado aberto: o que está acontecendo, o objetivo e a trilha de passos. */
export function Missao(p: Props) {
  const c = p.chamado
  const passos = c.passos ?? []
  const atual = p.resolvido ? -1 : passoAtual(passos, p.feitos)
  const cor = corPrioridade(c.prioridade)
  return (
    <div className="missao">
      <button className="voltar" onClick={p.aoVerFila}>← Fila de chamados</button>
      <div className="missao-cab">
        <div className="linha1">
          <span className={`pilula p-${cor}`}>{c.prova ? 'prova' : c.prioridade}</span>
          <span className="meta">#{c.id} · {c.servidor} · nível {c.nivel}</span>
          <div style={{ flex: 1 }} />
          {p.slaRestante !== undefined && !p.resolvido && (
            <span className="mono" style={{ fontSize: 11, color: p.slaRestante < 300 ? 'var(--rosa)' : 'var(--t2)' }} title="Tempo do SLA">{relogio(p.slaRestante)}</span>
          )}
        </div>
        <h3>{c.titulo}</h3>
      </div>

      <div className="rolagem">
        <div className="chat" aria-live="polite">
          <div className="chat-cab">
            <span className="avatar">{iniciais(c.usuario.nome)}</span>
            <b style={{ fontSize: 12 }}>{c.usuario.nome} · {c.usuario.setor}</b>
          </div>
          {p.mensagens.map((m, i) => <div key={i} className="balao">“{m.texto}”</div>)}
          {p.alerta && <div className="balao alerta">{p.alerta}</div>}
        </div>

        {c.objetivo && (
          <div className="objetivo">
            <span className="rotulo">Seu objetivo</span>
            <p>{c.objetivo}</p>
          </div>
        )}

        {passos.length > 0 && (
          <div className="trilha">
            <div className="painel-cab"><span className="rotulo">Passo a passo</span><div style={{ flex: 1 }} /><span className="mono" style={{ fontSize: 11, color: 'var(--t3)' }}>{p.resolvido ? passos.length : p.feitos.size}/{passos.length}</span></div>
            <ol>
              {passos.map((passo, i) => {
                const feito = p.resolvido || p.feitos.has(i)
                const agora = i === atual
                return (
                  <li key={i} className={feito ? 'feito' : agora ? 'agora' : ''}>
                    <span className="bolinha">{feito ? '✓' : i + 1}</span>
                    <div>
                      <div className="texto">{passo.texto}</div>
                      {agora && passo.explica && <div className="explica">{passo.explica}</div>}
                      {agora && passo.comando && (
                        <button className="cmd" onClick={() => p.aoDigitar(passo.comando!)} title="Digita no terminal para você conferir e apertar Enter">
                          <code>{passo.comando}</code><span>digitar ↵</span>
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        )}
        {passos.length === 0 && c.prova && <p className="raiox-texto">Prova de nível: sem passo a passo e sem dicas. Use o que aprendeu no nível. O guia do capítulo continua aberto para consulta.</p>}
        {passos.length === 0 && !c.prova && !c.rascunho && <p className="raiox-texto">Este chamado não tem passo a passo. Investigue e peça ajuda ao mentor se travar.</p>}
      </div>

      <button className="botao" style={{ justifyContent: 'center' }} onClick={p.aoAbrirGuia}>📖 Guia do capítulo: comandos e conceitos</button>
    </div>
  )
}
