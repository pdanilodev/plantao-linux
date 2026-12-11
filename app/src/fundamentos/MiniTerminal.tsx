import { useEffect, useRef, useState } from 'react'
import type { Pratica } from './tipos'

interface Linha {
  tipo: 'entrada' | 'saida'
  texto: string
  prompt?: string
}

/** Terminal de prática das aulas: responde aos comandos da aula, sem máquina por trás. */
export function MiniTerminal({ pratica, aoTarefas }: { pratica: Pratica; aoTarefas?: (feitas: number) => void }) {
  const [linhas, setLinhas] = useState<Linha[]>([{ tipo: 'saida', texto: pratica.abertura }])
  const [prompt, setPrompt] = useState(pratica.prompt)
  const [entrada, setEntrada] = useState('')
  const [feitas, setFeitas] = useState<Set<number>>(new Set())
  const historico = useRef<string[]>([])
  const posHist = useRef(-1)
  const estado = useRef<Record<string, unknown>>({})
  const tela = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLInputElement>(null)

  useEffect(() => {
    tela.current?.scrollTo({ top: tela.current.scrollHeight })
  }, [linhas])
  useEffect(() => {
    aoTarefas?.(feitas.size)
  }, [feitas, aoTarefas])

  const rodar = (texto: string) => {
    const linha = texto.trim()
    const nova: Linha[] = [{ tipo: 'entrada', texto, prompt }]
    if (linha === 'clear') {
      setLinhas([])
      setEntrada('')
      return
    }
    if (linha) {
      historico.current.push(linha)
      posHist.current = -1
      const r = pratica.executar(linha, estado.current)
      if (r.saida) nova.push({ tipo: 'saida', texto: r.saida })
      if (r.prompt !== undefined) setPrompt(r.prompt)
      const i = pratica.tarefas.findIndex((t, k) => !feitas.has(k) && t.combina.test(linha))
      if (i >= 0) setFeitas(new Set([...feitas, i]))
    }
    setLinhas((l) => [...l, ...nova])
    setEntrada('')
  }

  return (
    <div className="pratica">
      <div className="mini-terminal" onClick={() => campo.current?.focus()}>
        <div className="mini-terminal-barra">
          <i /><i /><i />
          <span>terminal de prática · as respostas são simuladas</span>
        </div>
        <div className="mini-terminal-tela" ref={tela}>
          {linhas.map((l, i) =>
            l.tipo === 'entrada' ? (
              <div key={i}><span className="mt-prompt">{l.prompt}</span>{l.texto}</div>
            ) : (
              <pre key={i}>{l.texto}</pre>
            ),
          )}
          <div className="mt-linha">
            <span className="mt-prompt">{prompt}</span>
            <input
              ref={campo}
              value={entrada}
              spellCheck={false}
              autoCapitalize="off"
              aria-label="Digite um comando"
              onChange={(e) => setEntrada(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  e.preventDefault()
                  if (pratica.completar) setEntrada(pratica.completar(entrada, estado.current))
                } else if (e.key === 'Enter') rodar(entrada)
                else if (e.key === 'ArrowUp' && historico.current.length) {
                  e.preventDefault()
                  posHist.current = posHist.current < 0 ? historico.current.length - 1 : Math.max(0, posHist.current - 1)
                  setEntrada(historico.current[posHist.current])
                } else if (e.key === 'ArrowDown' && posHist.current >= 0) {
                  e.preventDefault()
                  posHist.current = Math.min(historico.current.length, posHist.current + 1)
                  setEntrada(historico.current[posHist.current] ?? '')
                } else if (e.key === 'l' && e.ctrlKey) {
                  e.preventDefault()
                  setLinhas([])
                }
              }}
            />
          </div>
        </div>
      </div>
      <div className="pratica-tarefas">
        <div className="rotulo">Tente fazer</div>
        {pratica.tarefas.map((t, i) => (
          <button key={i} className={`pratica-tarefa ${feitas.has(i) ? 'feita' : ''}`} onClick={() => { setEntrada(t.comando); campo.current?.focus() }} title="Clique para colocar o comando no terminal">
            <span className="tique">{feitas.has(i) ? '✓' : i + 1}</span>
            <span>
              {t.texto}
              <code>{t.comando}</code>
            </span>
          </button>
        ))}
        <p className="pratica-nota">Clique numa tarefa para colocar o comando no terminal, depois aperte Enter. Setas ↑ e ↓ trazem os comandos anteriores{pratica.completar ? ', o Tab completa nomes de arquivos e comandos, e qualquer combinação de comandos funciona, não só as tarefas' : ''}.</p>
      </div>
    </div>
  )
}
