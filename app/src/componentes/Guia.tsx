import { useEffect, useState } from 'react'
import type { Capitulo } from '../dados/tipos'

interface Props {
  capitulos: Capitulo[]
  inicial: number | 'jogar'
  aoFechar: () => void
  aoVerTour: () => void
}

function ComoJogar({ aoVerTour }: { aoVerTour: () => void }) {
  return (
    <div className="guia-corpo">
      <h2>Como jogar</h2>
      <p className="guia-resumo">Você é a pessoa de TI da Acme Cloud. Os problemas chegam como chamados, e você resolve cada um num terminal Linux, como no trabalho de verdade.</p>
      <div className="guia-passos">
        {[
          ['Escolha um chamado', 'Na fila à esquerda, ou clicando no servidor que pulsa no mapa. Rosa é urgente; âmbar pode esperar um pouco.'],
          ['Leia a missão', 'O painel da esquerda mostra a conversa com quem pediu ajuda, o objetivo e, nos primeiros níveis, um passo a passo.'],
          ['Resolva no terminal', 'Digite os comandos e aperte Enter. O botão "digitar" escreve o comando sugerido para você conferir antes.'],
          ['Acompanhe o raio-X', 'À direita, ele mostra por dentro do servidor o que cada comando mudou.'],
          ['Verifique', 'Clique em "Verificar solução" ou aperte Ctrl + Enter. Critérios verdes valem XP.'],
        ].map(([t, d], i) => (
          <div key={t} className="guia-passo"><span>{i + 1}</span><div><b>{t}</b><p>{d}</p></div></div>
        ))}
      </div>
      <h3>Quando travar</h3>
      <ul>
        <li><b>Mentor:</b> à direita, abaixo do raio-X. A primeira dica é grátis; as outras custam XP.</li>
        <li><b>Guia do capítulo:</b> as abas acima explicam cada comando com um exemplo.</li>
        <li><b>Desfazer:</b> no topo do terminal, volta a máquina ao estado do começo do chamado.</li>
        <li><b>ajuda:</b> digitada no terminal, lista os comandos disponíveis no modo demonstração.</li>
      </ul>
      <h3>Atalhos</h3>
      <table className="guia-tabela"><tbody>
        <tr><td><span className="kbd">Ctrl</span> + <span className="kbd">Enter</span></td><td>Verificar a solução</td></tr>
        <tr><td><span className="kbd">Esc</span></td><td>Fechar o terminal e voltar ao mapa</td></tr>
        <tr><td><span className="kbd">?</span></td><td>Pedir a próxima dica ao mentor</td></tr>
        <tr><td><span className="kbd">↑</span></td><td>No terminal, repete o comando anterior</td></tr>
      </tbody></table>
      <h3>Seu progresso</h3>
      <p>Fica salvo neste navegador, sem conta. Para continuar em outro computador, clique no seu nível, no canto de cima, e copie o código de progresso.</p>
      <button className="botao" onClick={aoVerTour}>Rever o tour da tela</button>
    </div>
  )
}

function DoCapitulo({ c }: { c: Capitulo }) {
  const g = c.guia!
  return (
    <div className="guia-corpo">
      <span className="rotulo">Capítulo {c.numero} · níveis {c.niveis.join(', ')}</span>
      <h2>{g.titulo}</h2>
      <p className="guia-resumo">{g.resumo}</p>
      <h3>Você vai aprender a</h3>
      <ul className="guia-aprender">{g.aprender.map((a) => <li key={a}>{a}</li>)}</ul>
      <h3>Conceitos</h3>
      <div className="guia-conceitos">
        {g.conceitos.map((k) => <div key={k.nome} className="conceito"><b>{k.nome}</b><p>{k.texto}</p></div>)}
      </div>
      <h3>Comandos</h3>
      {g.comandos.map((grupo) => (
        <div key={grupo.grupo} className="guia-grupo">
          <span className="rotulo">{grupo.grupo}</span>
          {grupo.itens.map((it) => (
            <div key={it.cmd} className="guia-cmd">
              <code className="nome">{it.cmd}</code>
              <div>
                <p>{it.faz}</p>
                {it.exemplo && <code className="exemplo">$ {it.exemplo}</code>}
              </div>
            </div>
          ))}
        </div>
      ))}
      {g.cuidados && (
        <div className="guia-cuidados">
          <b>Cuidados</b>
          <ul>{g.cuidados.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}
    </div>
  )
}

/** O manual do plantão: como jogar e o guia de cada capítulo. */
export function Guia(p: Props) {
  const [aba, setAba] = useState<number | 'jogar'>(p.inicial)
  useEffect(() => {
    const t = (e: KeyboardEvent) => e.key === 'Escape' && p.aoFechar()
    window.addEventListener('keydown', t)
    return () => window.removeEventListener('keydown', t)
  }, [p])
  const cap = typeof aba === 'number' ? p.capitulos.find((c) => c.numero === aba) : undefined
  return (
    <div className="veu guia-veu" onMouseDown={(e) => e.target === e.currentTarget && p.aoFechar()} role="dialog" aria-modal aria-label="Guia do plantão">
      <div className="guia vidro">
        <nav className="guia-nav">
          <div className="painel-cab" style={{ marginBottom: 10 }}><h2>Guia</h2></div>
          <button aria-pressed={aba === 'jogar'} onClick={() => setAba('jogar')}>Como jogar</button>
          {p.capitulos.map((c) => (
            <button key={c.numero} aria-pressed={aba === c.numero} onClick={() => setAba(c.numero)} disabled={!c.guia}>
              <span className="mono">Cap. {c.numero}</span> {c.titulo}
            </button>
          ))}
          <div style={{ flex: 1 }} />
          <button className="fechar" onClick={p.aoFechar}>Fechar <span className="kbd">Esc</span></button>
        </nav>
        <div className="guia-conteudo">
          {aba === 'jogar' ? <ComoJogar aoVerTour={p.aoVerTour} /> : cap?.guia ? <DoCapitulo c={cap} /> : null}
        </div>
      </div>
    </div>
  )
}
