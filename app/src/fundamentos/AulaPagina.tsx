import { useEffect, useRef, useState } from 'react'
import { link } from '../rotas'
import { aulaSeguinte, itemPorId, MODULOS } from './curriculo'
import { MiniTerminal } from './MiniTerminal'
import { Quiz } from './Quiz'
import { AntesDaAula, Cola, DebianRocky, Investigacao } from './Interativos'

interface Props {
  id: string
  concluida: boolean
  aoConcluir: () => void
}

/** Uma aula aberta: seções à esquerda, conteúdo à direita, prática e teste no fim. */
export function AulaPagina({ id, concluida, aoConcluir }: Props) {
  const item = itemPorId(id)
  const aula = item?.aula
  const [i, setI] = useState(0)
  const [tarefas, setTarefas] = useState(0)
  const [fim, setFim] = useState<number>()
  const corpo = useRef<HTMLDivElement>(null)

  useEffect(() => {
    corpo.current?.scrollTo({ top: 0 })
  }, [i])

  if (!item || !aula)
    return (
      <main className="aula-ausente">
        <h1>{item ? item.titulo : 'Aula não encontrada'}</h1>
        <p>{item ? 'Esta aula ainda está sendo escrita. Ela vai ensinar:' : 'O endereço não corresponde a nenhuma aula.'}</p>
        {item && <ul>{item.topicos.map((t) => <li key={t}>{t}</li>)}</ul>}
        <a className="botao principal" href={link.aprender}>Voltar à trilha</a>
      </main>
    )

  const modulo = item.modulo
  const posicao = modulo.itens.findIndex((x) => x.id === id) + 1
  const seguinte = aulaSeguinte(id)
  // Toda aula segue o mesmo roteiro: conteúdo, diferenças entre famílias, como quebra, prática, cola e teste.
  const secoes = [
    ...aula.secoes.filter((s) => s.conteudo !== null),
    ...(aula.diferencas ? [{ id: 'debian-rocky', titulo: 'Debian e Rocky', conteudo: null }] : []),
    ...(aula.investigacoes ? [{ id: 'quebra', titulo: 'Como quebra', conteudo: null }] : []),
    { id: 'pratica', titulo: 'Pratique no terminal', conteudo: null },
    ...(aula.cola ? [{ id: 'cola', titulo: 'Cola da aula', conteudo: null }] : []),
    { id: 'quiz', titulo: 'Teste rápido', conteudo: null },
  ]
  const s = secoes[i]

  return (
    <main className="aula">
      <nav className="aula-nav" aria-label="Seções da aula">
        <a className="botao fantasma pequeno" href={link.modulo(modulo.id)}>← Trilha</a>
        <div className="aula-nav-cab">
          <span className="trilha-icone">{aula.icone}</span>
          <div>
            <div className="rotulo">módulo {modulo.numero} · aula {posicao} de {modulo.itens.length}</div>
            <b>{aula.titulo}</b>
          </div>
        </div>
        <ol>
          {secoes.map((x, k) => (
            <li key={x.id}>
              <button className={`${k === i ? 'ativa' : ''} ${k < i ? 'vista' : ''}`} onClick={() => setI(k)}>
                <span>{k < i ? '✓' : k + 1}</span>
                <em>{x.titulo}</em>
              </button>
            </li>
          ))}
        </ol>
        <div className="aula-barra"><i style={{ width: `${((i + 1) / secoes.length) * 100}%` }} /></div>
      </nav>

      <div className="aula-corpo" ref={corpo}>
        <div className="aula-conteudo">
          {i === 0 && aula.antes && <AntesDaAula ids={aula.antes} titulo={(x) => itemPorId(x)?.titulo} />}
          <div className="rotulo">{i + 1} de {secoes.length}</div>
          <h1>{s.titulo}</h1>
          {s.id === 'debian-rocky' ? (
            <>
              <p>O que muda nesta aula de uma família para outra. Na Acme você encontra as duas: Debian na garagem, Rocky no banco de dados.</p>
              <DebianRocky linhas={aula.diferencas!} />
            </>
          ) : s.id === 'quebra' ? (
            <>
              <p>É assim que o assunto aparece num chamado: com um sintoma, não com o nome do comando. Escolha o que investigar a cada etapa. Os caminhos errados também mostram o que você veria, para ajudar a entender por que não levam à causa.</p>
              {aula.investigacoes!.map((c) => <Investigacao key={c.titulo} caso={c} />)}
            </>
          ) : s.id === 'cola' ? (
            <>
              <p>Os comandos da aula num lugar só. Clique num comando para copiar.</p>
              <Cola itens={aula.cola!} titulo={aula.titulo} />
            </>
          ) : s.id === 'pratica' ? (
            <>
              <p>Agora no teclado. Este terminal responde aos comandos da aula como uma máquina de verdade responderia. As tarefas ao lado se marcam sozinhas quando você acerta o comando.</p>
              <MiniTerminal pratica={aula.pratica} aoTarefas={setTarefas} />
            </>
          ) : s.id === 'quiz' ? (
            <>
              <p>{aula.quiz.length} perguntas para fixar. Cada resposta mostra na hora se está certa e por quê. Não vale nota: é só para conferir o que ficou.</p>
              <Quiz perguntas={aula.quiz} jaConcluida={concluida} aoTerminar={(acertos) => { if (!concluida) aoConcluir(); setFim(acertos) }} />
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
            <div className="rotulo">módulo {modulo.numero} · aula concluída</div>
            <h2>{aula.titulo}</h2>
            <p>{fim === aula.quiz.length ? 'Acertou todas as perguntas.' : `${fim} de ${aula.quiz.length} certas. As explicações continuam lá se quiser rever.`}</p>
            <div className="aula-fim-acoes">
              <button className="botao" onClick={() => setFim(undefined)}>Rever a aula</button>
              {seguinte ? (
                <a className="botao principal" href={link.aula(seguinte.id)}>Próxima: {seguinte.titulo} →</a>
              ) : (
                <a className="botao principal" href={link.aprender}>Voltar à trilha</a>
              )}
            </div>
            {(!seguinte || !modulo.itens.some((x) => x.id === seguinte.id)) && modulo.itens.filter((x) => x.aula).length >= 2 ? (
              <div className="aula-fim-modulo">
                <b>Fim do módulo {modulo.numero} por enquanto.</b>
                <span>Feche com a revisão, que mistura perguntas de todas as aulas, ou leve a apostila.</span>
                <div><a className="botao pequeno principal" href={link.revisao(modulo.id)}>Revisão do módulo</a><a className="botao pequeno" href={link.apostila(modulo.id)}>Apostila em PDF</a></div>
              </div>
            ) : (
              <p className="aula-fim-nota">
                {MODULOS.flatMap((m) => m.itens).filter((x) => !x.aula).length} aulas da trilha ainda estão sendo escritas.{' '}
                <a href={link.plantao}>Enquanto isso, pratique no plantão.</a>
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
