import { useState } from 'react'
import type { Pergunta } from './tipos'

/** Teste rápido do fim da aula: cada resposta mostra na hora se acertou e por quê. */
export function Quiz({ perguntas, aoTerminar, jaConcluida }: { perguntas: Pergunta[]; aoTerminar: (acertos: number) => void; jaConcluida: boolean }) {
  const [respostas, setRespostas] = useState<(number | undefined)[]>(() => perguntas.map(() => undefined))
  const respondidas = respostas.filter((r) => r !== undefined).length
  const acertos = respostas.filter((r, i) => r === perguntas[i].certa).length

  return (
    <div className="quiz">
      {perguntas.map((p, i) => {
        const r = respostas[i]
        return (
          <div key={i} className="quiz-pergunta">
            <div className="quiz-texto"><span>{i + 1}</span>{p.texto}</div>
            <div className="quiz-opcoes">
              {p.opcoes.map((o, k) => {
                const estado = r === undefined ? '' : k === p.certa ? 'certa' : k === r ? 'errada' : 'apagada'
                return (
                  <button key={k} className={`quiz-opcao ${estado}`} disabled={r !== undefined} onClick={() => setRespostas(respostas.map((x, j) => (j === i ? k : x)))}>
                    {o}
                  </button>
                )
              })}
            </div>
            {r !== undefined && (
              <p className={`quiz-explica ${r === p.certa ? 'ok' : ''}`}>
                <b>{r === p.certa ? 'Isso.' : 'Não é essa.'}</b> {p.explica}
              </p>
            )}
          </div>
        )
      })}
      <div className="quiz-fim">
        <span>{respondidas < perguntas.length ? `${respondidas} de ${perguntas.length} respondidas` : `${acertos} de ${perguntas.length} certas`}</span>
        {respondidas === perguntas.length && (
          <button className="botao" onClick={() => setRespostas(perguntas.map(() => undefined))}>Refazer</button>
        )}
        <button className="botao principal" disabled={respondidas < perguntas.length} onClick={() => aoTerminar(acertos)}>
          {jaConcluida ? 'Voltar à trilha' : 'Concluir aula'}
        </button>
      </div>
    </div>
  )
}
