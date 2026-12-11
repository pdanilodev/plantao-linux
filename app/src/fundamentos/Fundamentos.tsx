import { useEffect, useRef, useState } from 'react'
import type { Progresso } from '../progresso/progresso'
import { aulaBoot } from './aulaBoot'
import { aulaDisco } from './aulaDisco'
import { aulaDistros } from './aulaDistros'
import { aulaSsh } from './aulaSsh'
import { MiniTerminal } from './MiniTerminal'
import { Quiz } from './Quiz'
import type { Aula } from './tipos'

export const AULAS: Aula[] = [aulaDistros, aulaSsh, aulaBoot, aulaDisco]

/** XP de uma aula: 10 por concluir e 10 por resposta certa no teste. */
export const xpDaAula = (acertos: number) => 10 + acertos * 10

interface Props {
  progresso: Progresso
  aoConcluir: (id: string, xp: number) => void
  aoIrParaCapitulo1: () => void
}

export function Fundamentos({ progresso, aoConcluir, aoIrParaCapitulo1 }: Props) {
  const [aberta, setAberta] = useState<Aula>()
  const feitas = progresso.aulas ?? {}
  const total = AULAS.filter((a) => feitas[a.id] !== undefined).length
  const xp = AULAS.reduce((s, a) => s + (feitas[a.id] ?? 0), 0)
  const proxima = AULAS.find((a) => feitas[a.id] === undefined)

  if (aberta)
    return (
      <AulaAberta
        key={aberta.id}
        aula={aberta}
        concluida={feitas[aberta.id] !== undefined}
        aoVoltar={() => setAberta(undefined)}
        aoConcluir={(acertos) => aoConcluir(aberta.id, xpDaAula(acertos))}
        proxima={AULAS[AULAS.indexOf(aberta) + 1]}
        aoAbrir={setAberta}
        aoIrParaCapitulo1={aoIrParaCapitulo1}
      />
    )

  return (
    <section className="fundamentos" aria-label="Fundamentos">
      <div className="fund-cab">
        <div>
          <div className="rotulo">capítulo 0 · antes do plantão</div>
          <h1>Fundamentos</h1>
          <p>Antes de atender o primeiro chamado, quatro aulas curtas sobre o que todo plantonista precisa saber: o que é uma distro, como entrar numa máquina, como ela liga e como o disco é dividido. Cada aula tem visual interativo, um terminal para praticar e um teste rápido.</p>
        </div>
        <div className="fund-placar">
          <b>{total}<span>/{AULAS.length}</span></b>
          <span>aulas concluídas</span>
          <em>{xp} XP</em>
        </div>
      </div>

      <ol className="fund-trilha">
        {AULAS.map((a) => {
          const feita = feitas[a.id] !== undefined
          const atual = a === proxima
          return (
            <li key={a.id} className={`trilha-aula ${feita ? 'feita' : ''} ${atual ? 'atual' : ''}`}>
              <button onClick={() => setAberta(a)}>
                <div className="trilha-topo">
                  <span className="trilha-icone">{a.icone}</span>
                  <span className="trilha-num">{feita ? '✓ concluída' : `aula ${a.numero} · ${a.minutos} min`}</span>
                </div>
                <h2>{a.titulo}</h2>
                <p>{a.resumo}</p>
                <ul>{a.aprende.map((x) => <li key={x}>{x}</li>)}</ul>
                <span className={`botao ${atual ? 'principal' : ''}`}>{feita ? 'Rever' : atual ? 'Começar' : 'Abrir'}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className={`fund-depois ${total === AULAS.length ? 'pronto' : ''}`}>
        <div>
          <div className="rotulo">depois das aulas</div>
          <b>Capítulo 1 · A garagem</b>
          <p>Seu primeiro dia na Acme Cloud: cinco chamados reais no garagem-01, com mapa, terminal e raio-X. As aulas são recomendadas, mas não obrigatórias.</p>
        </div>
        <button className={`botao ${total === AULAS.length ? 'principal' : ''}`} onClick={aoIrParaCapitulo1}>Ir para o capítulo 1 →</button>
      </div>
    </section>
  )
}

interface PropsAula {
  aula: Aula
  concluida: boolean
  proxima?: Aula
  aoVoltar: () => void
  aoConcluir: (acertos: number) => void
  aoAbrir: (a: Aula) => void
  aoIrParaCapitulo1: () => void
}

function AulaAberta({ aula, concluida, proxima, aoVoltar, aoConcluir, aoAbrir, aoIrParaCapitulo1 }: PropsAula) {
  const secoes = [
    ...aula.secoes.filter((s) => s.conteudo !== null),
    { id: 'pratica', titulo: 'Pratique no terminal', conteudo: null },
    { id: 'quiz', titulo: 'Teste rápido', conteudo: null },
  ]
  const [i, setI] = useState(0)
  const [tarefas, setTarefas] = useState(0)
  const [fim, setFim] = useState<number>()
  const corpo = useRef<HTMLDivElement>(null)
  const s = secoes[i]

  useEffect(() => {
    corpo.current?.scrollTo({ top: 0 })
  }, [i])

  return (
    <section className="aula" aria-label={aula.titulo}>
      <nav className="aula-nav">
        <button className="botao fantasma pequeno" onClick={aoVoltar}>← Trilha de fundamentos</button>
        <div className="aula-nav-cab">
          <span className="trilha-icone">{aula.icone}</span>
          <div>
            <div className="rotulo">aula {aula.numero} de 4</div>
            <b>{aula.titulo}</b>
          </div>
        </div>
        <ol>
          {secoes.map((x, k) => (
            <li key={x.id}>
              <button className={`${k === i ? 'ativa' : ''} ${k < i ? 'vista' : ''}`} onClick={() => setI(k)}>
                <span>{k < i ? '✓' : k + 1}</span>{x.titulo}
              </button>
            </li>
          ))}
        </ol>
        <div className="aula-barra"><i style={{ width: `${((i + 1) / secoes.length) * 100}%` }} /></div>
      </nav>

      <div className="aula-corpo" ref={corpo}>
        <div className="aula-conteudo">
          <div className="rotulo">{i + 1} de {secoes.length}</div>
          <h1>{s.titulo}</h1>
          {s.id === 'pratica' ? (
            <>
              <p>Agora no teclado. Este terminal responde aos comandos da aula, como uma máquina de verdade responderia. As tarefas ao lado se marcam sozinhas quando você acerta o comando.</p>
              <MiniTerminal pratica={aula.pratica} aoTarefas={setTarefas} />
            </>
          ) : s.id === 'quiz' ? (
            <>
              <p>{aula.quiz.length} perguntas para fixar. Cada resposta mostra na hora se acertou e por quê. {concluida ? 'Você já concluiu esta aula: refazer o teste não soma XP de novo.' : 'Você ganha 10 XP por concluir e mais 10 por resposta certa.'}</p>
              <Quiz perguntas={aula.quiz} jaConcluida={concluida} aoTerminar={(acertos) => { if (concluida) aoVoltar(); else { aoConcluir(acertos); setFim(acertos) } }} />
            </>
          ) : (
            s.conteudo
          )}
          <div className="aula-rodape">
            <button className="botao" disabled={i === 0} onClick={() => setI(i - 1)}>← Anterior</button>
            {s.id === 'pratica' && <span className="aula-dica">{tarefas} de {aula.pratica.tarefas.length} tarefas feitas</span>}
            {i < secoes.length - 1 && <button className="botao principal" onClick={() => setI(i + 1)}>{secoes[i + 1].titulo} →</button>}
          </div>
        </div>
      </div>

      {fim !== undefined && (
        <div className="veu" role="dialog" aria-modal>
          <div className="modal vidro aula-fim">
            <div className="selo-ok"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#5FC48A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></div>
            <div className="rotulo">aula {aula.numero} concluída</div>
            <h2>{aula.titulo}</h2>
            <p>{fim} de {aula.quiz.length} certas no teste · <b style={{ color: 'var(--verde)' }}>+{xpDaAula(fim)} XP</b></p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              <button className="botao" onClick={aoVoltar}>Voltar à trilha</button>
              {proxima ? (
                <button className="botao principal" onClick={() => aoAbrir(proxima)}>Próxima: {proxima.titulo} →</button>
              ) : (
                <button className="botao principal" onClick={aoIrParaCapitulo1}>Ir para o capítulo 1 →</button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
