import React, { createContext, useContext, useMemo, useState } from 'react'
import { link } from '../rotas'
import type { Investigacao as TInvestigacao } from './tipos'

/** Verdadeiro dentro da apostila: os exercícios viram versões estáticas, com a resposta. */
export const ModoApostila = createContext(false)

// ---------- diagnóstico guiado ----------

/** Um chamado em miniatura: a cada etapa a pessoa escolhe o comando e vê o que ele mostraria. */
export function Investigacao({ caso }: { caso: TInvestigacao }) {
  const [etapa, setEtapa] = useState(0)
  const [tentativas, setTentativas] = useState<{ etapa: number; opcao: number }[]>([])
  const atual = caso.etapas[etapa]
  const resolvido = etapa >= caso.etapas.length
  const acertouAtual = tentativas.some((t) => t.etapa === etapa && caso.etapas[t.etapa].opcoes[t.opcao].certa)

  const recomecar = () => {
    setEtapa(0)
    setTentativas([])
  }

  return (
    <div className="investigacao">
      <div className="inv-chamado">
        <span className="pilula p-rosa">sintoma</span>
        <div>
          <b>{caso.titulo}</b>
          <p>"{caso.sintoma}"{caso.quem && <em> · {caso.quem}</em>}</p>
        </div>
      </div>
      <div className="inv-corpo">
        <div className="inv-historico">
          {tentativas.length === 0 && <p className="inv-vazio">Nada investigado ainda. Escolha o primeiro comando ao lado.</p>}
          {tentativas.map((t, k) => {
            const o = caso.etapas[t.etapa].opcoes[t.opcao]
            return (
              <div key={k} className={`inv-passo ${o.certa ? 'certo' : 'desvio'}`}>
                <div className="inv-cmd"><span>$</span> {o.cmd}</div>
                {o.saida && <pre>{o.saida}</pre>}
                <p><b>{o.certa ? 'Boa pista.' : 'Não é por aqui ainda.'}</b> {o.nota}</p>
              </div>
            )
          })}
          {resolvido && (
            <div className="inv-conclusao">
              <div className="rotulo">a causa</div>
              <p>{caso.causa}</p>
              <div className="rotulo">como resolver</div>
              <ol>{caso.solucao.map((s) => <li key={s}><code>{s}</code></li>)}</ol>
            </div>
          )}
        </div>
        <div className="inv-escolha">
          {!resolvido ? (
            <>
              <div className="rotulo">etapa {etapa + 1} de {caso.etapas.length}</div>
              <p className="inv-pergunta">{atual.pergunta}</p>
              <div className="inv-opcoes">
                {atual.opcoes.map((o, k) => {
                  const usada = tentativas.some((t) => t.etapa === etapa && t.opcao === k)
                  return (
                    <button key={k} className={`inv-opcao ${usada ? (o.certa ? 'certa' : 'errada') : ''}`} disabled={usada || acertouAtual} onClick={() => setTentativas([...tentativas, { etapa, opcao: k }])}>
                      <code>{o.cmd}</code>
                    </button>
                  )
                })}
              </div>
              {acertouAtual && <button className="botao principal" onClick={() => setEtapa(etapa + 1)}>{etapa === caso.etapas.length - 1 ? 'Ver a causa' : 'Próxima etapa →'}</button>}
            </>
          ) : (
            <>
              <div className="rotulo" style={{ color: 'var(--verde)' }}>resolvido</div>
              <p className="inv-pergunta">Você chegou à causa em {tentativas.length} {tentativas.length === 1 ? 'comando' : 'comandos'}.</p>
              <button className="botao" onClick={recomecar}>Investigar de novo</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------- ordenar ----------

/** Montar uma sequência na ordem certa clicando nos itens. */
type PropsOrdenar = { itens: { id: string; texto: string; explica?: string }[]; instrucao: string }
export function Ordenar(props: PropsOrdenar) {
  const apostila = useContext(ModoApostila)
  if (apostila)
    return (
      <div className="estatico">
        <div className="estatico-titulo">Exercício: {props.instrucao} Resposta:</div>
        <ol>{props.itens.map((i) => <li key={i.id}><b>{i.texto}</b>{i.explica && <> · {i.explica}</>}</li>)}</ol>
      </div>
    )
  return <OrdenarVivo {...props} />
}

function OrdenarVivo({ itens, instrucao }: PropsOrdenar) {
  const embaralhados = useMemo(() => {
    const a = [...itens]
    // Embaralha de um jeito fixo (sempre igual), mas nunca na ordem certa.
    for (let i = a.length - 1; i > 0; i--) {
      const j = (i * 7 + 3) % (i + 1)
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a.every((x, i) => x.id === itens[i].id) ? [...a.slice(1), a[0]] : a
  }, [itens])
  const [escolhidos, setEscolhidos] = useState<string[]>([])
  const [conferido, setConferido] = useState(false)
  const certos = escolhidos.filter((id, i) => itens[i]?.id === id).length
  const completo = escolhidos.length === itens.length

  return (
    <div className="vis ordenar">
      <p className="ordenar-instrucao">{instrucao}</p>
      <ol className="ordenar-seq">
        {itens.map((_, i) => {
          const id = escolhidos[i]
          const item = itens.find((x) => x.id === id)
          const estado = conferido && id ? (itens[i].id === id ? 'certo' : 'errado') : ''
          return (
            <li key={i} className={`${item ? 'cheio' : ''} ${estado}`} onClick={() => !conferido && item && setEscolhidos(escolhidos.filter((x) => x !== id))}>
              <span>{i + 1}</span>{item ? item.texto : <em>…</em>}
            </li>
          )
        })}
      </ol>
      <div className="ordenar-pool">
        {embaralhados.filter((x) => !escolhidos.includes(x.id)).map((x) => (
          <button key={x.id} onClick={() => setEscolhidos([...escolhidos, x.id])}>{x.texto}</button>
        ))}
      </div>
      <div className="vis-acoes" style={{ justifyContent: 'flex-start' }}>
        {!conferido ? (
          <button className="botao principal" disabled={!completo} onClick={() => setConferido(true)}>Conferir</button>
        ) : (
          <>
            <span className={`ordenar-res ${certos === itens.length ? 'ok' : ''}`}>{certos === itens.length ? 'Na ordem certa.' : `${certos} de ${itens.length} no lugar certo.`}</span>
            <button className="botao" onClick={() => { setEscolhidos([]); setConferido(false) }}>Tentar de novo</button>
          </>
        )}
        {!conferido && escolhidos.length > 0 && <button className="botao fantasma" onClick={() => setEscolhidos([])}>Limpar</button>}
      </div>
      {conferido && itens.some((x) => x.explica) && (
        <ol className="ordenar-explica">{itens.map((x) => <li key={x.id}><b>{x.texto}</b>{x.explica && <span> {x.explica}</span>}</li>)}</ol>
      )}
    </div>
  )
}

// ---------- classificar ----------

/** Cada item vai para um grupo; a resposta aparece na hora, com o porquê. */
type PropsClassificar = { grupos: { id: string; nome: string; cor: string }[]; itens: { texto: string; grupo: string; explica: string }[]; instrucao: string }
export function Classificar(props: PropsClassificar) {
  const apostila = useContext(ModoApostila)
  if (apostila)
    return (
      <div className="estatico">
        <div className="estatico-titulo">Exercício: {props.instrucao} Respostas:</div>
        <table>
          <tbody>
            {props.itens.map((it) => (
              <tr key={it.texto}><td>{it.texto}</td><td><b>{props.grupos.find((g) => g.id === it.grupo)?.nome}</b></td><td>{it.explica}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  return <ClassificarVivo {...props} />
}

function ClassificarVivo({ grupos, itens, instrucao }: PropsClassificar) {
  const [resp, setResp] = useState<Record<number, string>>({})
  const feitos = Object.keys(resp).length
  const certos = itens.filter((it, i) => resp[i] === it.grupo).length
  return (
    <div className="vis classificar">
      <p className="ordenar-instrucao">{instrucao}</p>
      <div className="class-lista">
        {itens.map((it, i) => {
          const r = resp[i]
          return (
            <div key={i} className={`class-item ${r ? (r === it.grupo ? 'certo' : 'errado') : ''}`}>
              <code>{it.texto}</code>
              <div className="class-botoes">
                {grupos.map((g) => (
                  <button key={g.id} disabled={Boolean(r)} className={r === g.id ? 'marcado' : r && g.id === it.grupo ? 'resposta' : ''} style={{ ['--cor' as string]: g.cor }} onClick={() => setResp({ ...resp, [i]: g.id })}>
                    {g.nome}
                  </button>
                ))}
              </div>
              {r && <p>{r === it.grupo ? '' : <b>É "{grupos.find((g) => g.id === it.grupo)!.nome}". </b>}{it.explica}</p>}
            </div>
          )
        })}
      </div>
      <div className="vis-acoes" style={{ justifyContent: 'flex-start' }}>
        <span className="ordenar-res">{feitos < itens.length ? `${feitos} de ${itens.length}` : `${certos} de ${itens.length} certas`}</span>
        {feitos > 0 && <button className="botao fantasma" onClick={() => setResp({})}>Recomeçar</button>}
      </div>
    </div>
  )
}

// ---------- Debian x Rocky ----------

export function DebianRocky({ linhas }: { linhas: [string, string, string][] }) {
  return (
    <div className="vis debian-rocky">
      <table>
        <thead>
          <tr><th /><th><span className="selo-distro" style={{ color: '#E0457B', background: '#E0457B1F', borderColor: '#E0457B59' }}>deb</span> Debian / Ubuntu</th><th><span className="selo-distro" style={{ color: '#3FB97F', background: '#3FB97F1F', borderColor: '#3FB97F59' }}>rky</span> Rocky / RHEL</th></tr>
        </thead>
        <tbody>
          {linhas.map(([t, d, r]) => (
            <tr key={t} className={d === r ? 'igual' : ''}>
              <td>{t}</td>
              <td><code>{d}</code></td>
              <td>{d === r ? <span className="igual-txt">igual</span> : <code>{r}</code>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------- cola ----------

export function Cola({ itens, titulo }: { itens: [string, string][]; titulo: string }) {
  const [copiado, setCopiado] = useState<number | 'tudo'>()
  const copiar = (texto: string, k: number | 'tudo') => {
    navigator.clipboard?.writeText(texto).then(() => {
      setCopiado(k)
      setTimeout(() => setCopiado(undefined), 1400)
    })
  }
  return (
    <div className="vis cola">
      <div className="cola-cab">
        <div><div className="rotulo">cola da aula</div><b>{titulo}</b></div>
        <button className="botao pequeno" onClick={() => copiar(itens.map(([c, f]) => `${c}\n    # ${f}`).join('\n'), 'tudo')}>{copiado === 'tudo' ? 'Copiado' : 'Copiar tudo'}</button>
      </div>
      <ul>
        {itens.map(([c, f], k) => (
          <li key={c}>
            <button className="cola-cmd" onClick={() => copiar(c, k)} title="Copiar">
              <code>{c}</code>
              <span>{copiado === k ? 'copiado' : 'copiar'}</span>
            </button>
            <p>{f}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- antes desta aula ----------

export function AntesDaAula({ ids, titulo }: { ids: string[]; titulo: (id: string) => string | undefined }) {
  return (
    <div className="antes">
      <span>Antes desta aula:</span>
      {ids.map((id) => <a key={id} href={link.aula(id)}>{titulo(id) ?? id}</a>)}
    </div>
  )
}

// ---------- laboratório de comandos ----------

export interface AcaoLab {
  rotulo: string
  cmd: string
  /** "hv" = ação fora do Linux (hipervisor, hardware). */
  tipo?: 'hv'
}

/** Um laboratório genérico: botões de comando, um estado que muda e um console com a saída e a explicação. */
export function LabComandos<S>({ acoes, inicial, rodar, visual, chamado, dica }: {
  acoes: AcaoLab[]
  inicial: S
  rodar: (cmd: string, s: S) => { saida: string; nota: string; estado: S }
  visual: (s: S) => React.ReactNode
  chamado?: React.ReactNode
  dica?: string
}) {
  const [s, setS] = useState<S>(inicial)
  const [log, setLog] = useState<{ cmd: string; saida: string; nota: string }[]>([])
  const executar = (a: AcaoLab) => {
    const r = rodar(a.cmd, s)
    setS(r.estado)
    setLog([{ cmd: a.tipo === 'hv' ? a.rotulo : a.cmd, saida: r.saida, nota: r.nota }, ...log].slice(0, 6))
  }
  return (
    <div className="vis lab-expandir">
      <div className="lx-chamado">
        {chamado}
        <button className="botao fantasma pequeno" onClick={() => { setS(inicial); setLog([]) }}>Recomeçar</button>
      </div>
      <div className="lx-grade">
        <div className="lx-pilha">{visual(s)}</div>
        <div className="lx-acoes">
          <div className="rotulo">comandos</div>
          {acoes.map((a) => (
            <button key={a.rotulo} className={`lx-acao ${a.tipo === 'hv' ? 'hv' : ''}`} onClick={() => executar(a)}>
              {a.tipo === 'hv' ? <span className="lx-hv">fora do Linux</span> : <span className="lx-prompt">$</span>}
              <code>{a.rotulo}</code>
            </button>
          ))}
          {dica && <p className="vis-nota">{dica}</p>}
        </div>
      </div>
      <div className="lx-console">
        {log.length === 0 ? (
          <p className="inv-vazio">Escolha um comando. Os que estiverem fora de hora mostram o erro que você veria de verdade.</p>
        ) : (
          log.map((l, i) => (
            <div key={log.length - i} className={i === 0 ? 'ultimo' : 'antigo'}>
              <div className="inv-cmd"><span>$</span> {l.cmd}</div>
              {l.saida && <pre>{l.saida}</pre>}
              {i === 0 && l.nota && <p>{l.nota}</p>}
            </div>
          ))
        )}
      </div>
    </div>
  )
}

/** Uma lista de camadas que acendem conforme ficam prontas. */
export function Camadas({ itens }: { itens: { nome: string; valor: string; ok: boolean; alerta?: boolean }[] }) {
  return (
    <div className="camadas-lab">
      {itens.map((c) => (
        <div key={c.nome} className={`cl-item ${c.ok ? 'ok' : ''} ${c.alerta ? 'alerta' : ''}`}>
          <span className="cl-marca">{c.ok ? '✓' : c.alerta ? '!' : ''}</span>
          <span className="cl-nome">{c.nome}</span>
          <code>{c.valor}</code>
        </div>
      ))}
    </div>
  )
}
