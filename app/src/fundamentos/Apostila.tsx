import { useEffect, useMemo, useState } from 'react'
import { link } from '../rotas'
import { MODULOS } from './curriculo'
import { ModoApostila } from './Interativos'
import type { Aula, Pergunta } from './tipos'

const LETRAS = 'abcdefgh'

/**
 * A apostila de um módulo: tudo o que dá para ler longe da tela, numa página feita
 * para imprimir. "Baixar PDF" abre a impressão do navegador, onde se escolhe salvar em PDF.
 */
export function Apostila({ moduloId }: { moduloId: string }) {
  const modulo = MODULOS.find((m) => m.id === moduloId)
  useEffect(() => {
    if (modulo) document.title = `Apostila · Módulo ${modulo.numero}: ${modulo.titulo} · plantão.linux`
  }, [modulo])
  if (!modulo) return <main className="apostila-vazia"><p>Módulo não encontrado.</p><a className="botao" href={link.aprender}>Voltar para a trilha</a></main>
  const aulas = modulo.itens.filter((i) => i.aula).map((i) => i.aula!) as Aula[]
  const faltam = modulo.itens.filter((i) => !i.aula)
  const n = (a: Aula) => `${modulo.numero}.${modulo.itens.findIndex((i) => i.id === a.id) + 1}`

  return (
    <main className="apostila-pagina">
      <div className="apostila-barra">
        <a className="botao pequeno" href={link.modulo(modulo.id)}>← Trilha</a>
        <span>Apostila do módulo {modulo.numero} · {aulas.length} {aulas.length === 1 ? 'aula' : 'aulas'}</span>
        <button className="botao principal pequeno" onClick={() => window.print()}>Baixar PDF</button>
      </div>
      <p className="apostila-dica">No quadro de impressão, escolha <b>Salvar como PDF</b> no destino. Para o PDF sair com as cores dos códigos, marque "Gráficos de plano de fundo".</p>

      <ModoApostila.Provider value={true}>
        <article className="apostila">
          <header className="ap-capa">
            <div className="ap-marca">plantão<span>.</span>linux</div>
            <div className="ap-capa-meio">
              <div className="ap-rotulo">Apostila · Módulo {String(modulo.numero).padStart(2, '0')}</div>
              <h1>{modulo.titulo}</h1>
              <p>{modulo.resumo}</p>
            </div>
            <ol className="ap-sumario">
              {aulas.map((a) => (
                <li key={a.id}><span>{n(a)}</span><b>{a.titulo}</b><em>{a.resumo}</em></li>
              ))}
              {faltam.map((i) => (
                <li key={i.id} className="falta"><span>·</span><b>{i.titulo}</b><em>aula em preparação</em></li>
              ))}
            </ol>
            <p className="ap-como">Os visuais interativos de cada aula ficam na versão online, marcados aqui com ▸. Os exercícios de clicar aparecem já respondidos. As perguntas do fim de cada aula têm gabarito no final da apostila.</p>
          </header>

          {aulas.map((a) => (
            <section key={a.id} className="ap-aula">
              <div className="ap-aula-cab">
                <span>Aula {n(a)} · {a.minutos} min</span>
                <h2>{a.titulo}</h2>
                <p>{a.resumo}</p>
                <div className="ap-aprende"><b>Nesta aula:</b> {a.aprende.join(' · ')}</div>
              </div>

              {a.secoes.map((s) => (
                <div key={s.id} className="ap-secao">
                  <h3>{s.titulo}</h3>
                  {s.conteudo}
                </div>
              ))}

              {a.diferencas && (
                <div className="ap-secao">
                  <h3>Debian e Rocky</h3>
                  <table className="ap-tabela">
                    <thead><tr><th /><th>Debian / Ubuntu</th><th>Rocky / RHEL</th></tr></thead>
                    <tbody>{a.diferencas.map(([t, d, r]) => <tr key={t}><td>{t}</td><td>{d}</td><td>{r}</td></tr>)}</tbody>
                  </table>
                </div>
              )}

              {a.investigacoes?.map((c) => (
                <div key={c.titulo} className="ap-secao ap-caso">
                  <h3>Como quebra: {c.titulo}</h3>
                  <blockquote>“{c.sintoma}”{c.quem && <cite> · {c.quem}</cite>}</blockquote>
                  <ol>
                    {c.etapas.map((e) => {
                      const certa = e.opcoes.find((o) => o.certa) ?? e.opcoes[0]
                      return (
                        <li key={e.pergunta}>
                          <p className="ap-pergunta">{e.pergunta}</p>
                          <pre><span>$ </span>{certa.cmd}{certa.saida && `\n${certa.saida}`}</pre>
                          <p>{certa.nota}</p>
                        </li>
                      )
                    })}
                  </ol>
                  <p><b>Causa:</b> {c.causa}</p>
                  <pre className="ap-solucao">{c.solucao.join('\n')}</pre>
                </div>
              ))}

              {a.pratica.tarefas.length > 0 && (
                <div className="ap-secao">
                  <h3>Para praticar no terminal</h3>
                  <table className="ap-tabela ap-tarefas">
                    <tbody>{a.pratica.tarefas.map((t, k) => <tr key={k}><td>{k + 1}. {t.texto}</td><td><code>{t.comando}</code></td></tr>)}</tbody>
                  </table>
                </div>
              )}

              {a.cola && (
                <div className="ap-secao ap-cola-bloco">
                  <h3>Cola da aula</h3>
                  <table className="ap-tabela">
                    <tbody>{a.cola.map(([c, f]) => <tr key={c}><td><code>{c}</code></td><td>{f}</td></tr>)}</tbody>
                  </table>
                </div>
              )}

              <div className="ap-secao">
                <h3>Exercícios</h3>
                <ol className="ap-exercicios">
                  {a.quiz.map((q) => (
                    <li key={q.texto}>
                      <p>{q.texto}</p>
                      <ol type="a">{q.opcoes.map((o) => <li key={o}>{o}</li>)}</ol>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          ))}

          <section className="ap-aula ap-gabarito">
            <div className="ap-aula-cab"><span>Fim do módulo</span><h2>Gabarito</h2></div>
            {aulas.map((a) => (
              <div key={a.id} className="ap-secao">
                <h3>Aula {n(a)} · {a.titulo}</h3>
                <ol>{a.quiz.map((q) => <li key={q.texto}><b>{LETRAS[q.certa]})</b> {q.explica}</li>)}</ol>
              </div>
            ))}
            <p className="ap-rodape">plantão.linux · projeto aberto, licença MIT · aulas, terminais e o plantão em github.com/pdanilodev/plantao-linux</p>
          </section>
        </article>
      </ModoApostila.Provider>
    </main>
  )
}

// ---------- revisão do módulo ----------

interface PerguntaRevisao extends Pergunta { aula: Aula; numero: string }

const embaralhar = <T,>(a: T[]) => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

/** Uma revisão do módulo inteiro: perguntas de todas as aulas, misturadas, e no fim o que vale rever. */
export function Revisao({ moduloId }: { moduloId: string }) {
  const modulo = MODULOS.find((m) => m.id === moduloId)
  const [rodada, setRodada] = useState(0)
  const perguntas = useMemo<PerguntaRevisao[]>(() => {
    if (!modulo) return []
    const todas = modulo.itens.flatMap((i, k) => (i.aula ? i.aula.quiz.map((q) => ({ ...q, aula: i.aula!, numero: `${modulo.numero}.${k + 1}` })) : []))
    // Até 12 perguntas, com pelo menos uma de cada aula.
    const porAula = embaralhar(modulo.itens.filter((i) => i.aula)).map((i) => embaralhar(todas.filter((q) => q.aula.id === i.id)))
    const escolhidas: PerguntaRevisao[] = []
    for (let volta = 0; escolhidas.length < Math.min(12, todas.length); volta++)
      for (const lista of porAula) if (lista[volta] && escolhidas.length < 12) escolhidas.push(lista[volta])
    return embaralhar(escolhidas)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modulo, rodada])
  const [resp, setResp] = useState<Record<number, number>>({})
  const [i, setI] = useState(0)

  if (!modulo || !perguntas.length) return <main className="apostila-vazia"><p>Este módulo ainda não tem aulas prontas para revisar.</p><a className="botao" href={link.aprender}>Voltar para a trilha</a></main>

  const fim = i >= perguntas.length
  const acertos = perguntas.filter((q, k) => resp[k] === q.certa).length
  const erradas = perguntas.filter((q, k) => resp[k] !== undefined && resp[k] !== q.certa)
  const rever = [...new Map(erradas.map((q) => [q.aula.id, q])).values()]
  const q = perguntas[i]
  const r = resp[i]

  return (
    <main className="revisao">
      <div className="rev-topo">
        <a className="botao pequeno" href={link.modulo(modulo.id)}>← Trilha</a>
        <div>
          <div className="rotulo">revisão · módulo {modulo.numero}</div>
          <h1>{modulo.titulo}</h1>
        </div>
        <div className="rev-pontos">{perguntas.map((p, k) => <i key={k} className={resp[k] === undefined ? (k === i ? 'atual' : '') : resp[k] === p.certa ? 'certa' : 'errada'} />)}</div>
      </div>

      {!fim ? (
        <div className="rev-cartao" key={`${rodada}-${i}`}>
          <div className="rev-meta"><span>Pergunta {i + 1} de {perguntas.length}</span><span>da aula {q.numero} · {q.aula.titulo}</span></div>
          <p className="rev-texto">{q.texto}</p>
          <div className="quiz-opcoes">
            {q.opcoes.map((o, k) => {
              const estado = r === undefined ? '' : k === q.certa ? 'certa' : k === r ? 'errada' : 'apagada'
              return <button key={k} className={`quiz-opcao ${estado}`} disabled={r !== undefined} onClick={() => setResp({ ...resp, [i]: k })}><span className="rev-letra">{LETRAS[k]}</span>{o}</button>
            })}
          </div>
          {r !== undefined && (
            <>
              <p className={`quiz-explica ${r === q.certa ? 'ok' : ''}`}><b>{r === q.certa ? 'Isso.' : 'Não é essa.'}</b> {q.explica}</p>
              <div className="rev-acoes">
                {r !== q.certa && <a className="botao" href={link.aula(q.aula.id)}>Rever a aula {q.numero}</a>}
                <button className="botao principal" onClick={() => setI(i + 1)} autoFocus>{i + 1 < perguntas.length ? 'Próxima →' : 'Ver o resultado'}</button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="rev-cartao rev-fim">
          <div className="rev-placar"><b>{acertos}</b><span>de {perguntas.length} certas</span></div>
          <p className="rev-texto">
            {acertos === perguntas.length ? 'Tudo certo. Este módulo está firme: bom momento para levar ao plantão.' : acertos >= perguntas.length * 0.7 ? 'Bom resultado. Vale passar de novo nos pontos abaixo antes de seguir.' : 'Ainda tem coisa para assentar. Reveja as aulas abaixo e faça a revisão de novo: as perguntas mudam a cada vez.'}
          </p>
          {rever.length > 0 && (
            <div className="rev-rever">
              <div className="rotulo">vale rever</div>
              {rever.map((p) => (
                <a key={p.aula.id} href={link.aula(p.aula.id)}>
                  <span>{p.numero}</span><b>{p.aula.titulo}</b><em>{erradas.filter((e) => e.aula.id === p.aula.id).length} {erradas.filter((e) => e.aula.id === p.aula.id).length === 1 ? 'erro' : 'erros'}</em>
                </a>
              ))}
            </div>
          )}
          <div className="rev-acoes">
            <a className="botao" href={link.apostila(modulo.id)}>Apostila do módulo</a>
            <button className="botao principal" onClick={() => { setResp({}); setI(0); setRodada(rodada + 1) }}>Fazer outra revisão</button>
          </div>
        </div>
      )}
    </main>
  )
}
