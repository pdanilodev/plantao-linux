import { useEffect, useMemo, useRef, useState } from 'react'
import { bloqueio, ordemDeJogo } from '../dados/jogo'
import type { Capitulo, Chamado, GuiaComando } from '../dados/tipos'

export type AbaGuia = number | 'jogar' | 'glossario'

interface Props {
  capitulos: Capitulo[]
  chamados: Chamado[]
  glossario: { termo: string; texto: string }[]
  resolvidos: Set<number>
  inicial: AbaGuia
  /** Existe quando há um terminal aberto: o exemplo pode ser digitado nele. */
  aoDigitar?: (comando: string) => void
  aoAbrirChamado: (c: Chamado) => void
  aoFechar: () => void
  aoVerTour: () => void
}

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function Exemplo({ comando, aoDigitar }: { comando: string; aoDigitar?: (c: string) => void }) {
  const [copiado, setCopiado] = useState(false)
  const copiar = () =>
    navigator.clipboard
      ?.writeText(comando)
      .then(() => {
        setCopiado(true)
        setTimeout(() => setCopiado(false), 1400)
      })
      .catch(() => undefined)
  return (
    <div className="exemplo">
      <code><span>$</span> {comando}</code>
      <button onClick={copiar}>{copiado ? 'copiado ✓' : 'copiar'}</button>
      {aoDigitar && <button className="digitar" onClick={() => aoDigitar(comando)}>digitar no terminal ↵</button>}
    </div>
  )
}

function ItemComando({ it, aoDigitar, capitulo }: { it: GuiaComando; aoDigitar?: (c: string) => void; capitulo?: string }) {
  return (
    <div className="guia-cmd">
      <div className="esq">
        <code className="nome">{it.cmd}</code>
        {capitulo && <span className="de">{capitulo}</span>}
      </div>
      <div>
        <p>{it.faz}</p>
        {it.exemplo && <Exemplo comando={it.exemplo} aoDigitar={aoDigitar} />}
      </div>
    </div>
  )
}

function ComoJogar({ aoVerTour }: { aoVerTour: () => void }) {
  return (
    <div className="guia-corpo">
      <span className="rotulo">Comece por aqui</span>
      <h2>Como jogar</h2>
      <p className="guia-resumo">Você é a pessoa de TI da Acme Cloud. Os problemas chegam como chamados, e você resolve cada um num terminal Linux, como no trabalho de verdade.</p>
      <div className="guia-passos">
        {[
          ['Escolha um chamado', 'Na fila à esquerda, ou clicando no servidor que pulsa no mapa. Vermelho é urgente, amarelo pode esperar um pouco e azul é tranquilo.'],
          ['Leia a missão', 'O painel da esquerda mostra a conversa com quem pediu ajuda, o objetivo e, nos primeiros níveis, um passo a passo.'],
          ['Resolva no terminal', 'Digite os comandos e aperte Enter. O botão "digitar" escreve o comando sugerido para você conferir antes.'],
          ['Acompanhe o raio-X', 'À direita, ele mostra por dentro do servidor o que cada comando mudou.'],
          ['Verifique', 'Clique em "Verificar solução" ou aperte Ctrl + Enter. Quando todos ficam verdes, o chamado está resolvido.'],
        ].map(([t, d], i) => (
          <div key={t} className="guia-passo"><span>{i + 1}</span><div><b>{t}</b><p>{d}</p></div></div>
        ))}
      </div>
      <h3>Quando travar</h3>
      <div className="guia-conceitos">
        <div className="conceito"><b>Mentor</b><p>À direita, abaixo do raio-X. São três dicas, da mais leve à mais direta: abra só o que precisar.</p></div>
        <div className="conceito"><b>Guia do capítulo</b><p>Cada comando explicado com um exemplo que dá para copiar ou digitar no terminal.</p></div>
        <div className="conceito"><b>Desfazer</b><p>No topo do terminal. Volta a máquina ao estado do começo do chamado, sem perder o que já foi resolvido.</p></div>
        <div className="conceito"><b>ajuda</b><p>Digitada no terminal, lista os comandos disponíveis no modo demonstração.</p></div>
      </div>
      <h3>Atalhos</h3>
      <table className="guia-tabela"><tbody>
        <tr><td><span className="kbd">Ctrl</span> + <span className="kbd">Enter</span></td><td>Verificar a solução</td></tr>
        <tr><td><span className="kbd">Esc</span></td><td>Fechar o terminal ou este guia</td></tr>
        <tr><td><span className="kbd">?</span></td><td>Pedir a próxima dica ao mentor</td></tr>
        <tr><td><span className="kbd">↑</span></td><td>No terminal, repete o comando anterior</td></tr>
        <tr><td><span className="kbd">Ctrl</span> + <span className="kbd">C</span></td><td>No terminal, cancela a linha</td></tr>
      </tbody></table>
      <h3>Seu progresso</h3>
      <p>Fica salvo neste navegador, sem conta. Para continuar em outro computador, clique em "Meu progresso", no canto de cima, e copie o código de progresso.</p>
      <button className="botao" onClick={aoVerTour}>Rever o tour da tela</button>
    </div>
  )
}

function DoCapitulo(p: { c: Capitulo; chamados: Chamado[]; resolvidos: Set<number>; aoDigitar?: (c: string) => void; aoAbrirChamado: (c: Chamado) => void; rolar: (id: string) => void }) {
  const g = p.c.guia!
  const lista = p.chamados.filter((h) => h.capitulo === p.c.numero).sort(ordemDeJogo)
  const feitos = lista.filter((h) => p.resolvidos.has(h.id)).length
  return (
    <div className="guia-corpo">
      <span className="rotulo">Capítulo {p.c.numero} · níveis {p.c.niveis.join(', ')}</span>
      <h2>{g.titulo}</h2>
      <p className="guia-resumo">{g.resumo}</p>
      <nav className="guia-secoes" aria-label="Seções do capítulo">
        {[['aprender', 'O que aprender'], ['conceitos', 'Conceitos'], ['comandos', 'Comandos'], ['cuidados', 'Cuidados'], ['chamados', 'Chamados']].map(([id, nome]) => (
          <button key={id} onClick={() => p.rolar(id)}>{nome}</button>
        ))}
      </nav>

      <h3 id="sec-aprender">Você vai aprender a</h3>
      <ul className="guia-aprender">{g.aprender.map((a) => <li key={a}>{a}</li>)}</ul>

      <h3 id="sec-conceitos">Conceitos</h3>
      <div className="guia-conceitos">
        {g.conceitos.map((k) => <div key={k.nome} className="conceito"><b>{k.nome}</b><p>{k.texto}</p></div>)}
      </div>

      <h3 id="sec-comandos">Comandos</h3>
      {g.comandos.map((grupo) => (
        <div key={grupo.grupo} className="guia-grupo">
          <span className="rotulo">{grupo.grupo}</span>
          {grupo.itens.map((it) => <ItemComando key={it.cmd} it={it} aoDigitar={p.aoDigitar} />)}
        </div>
      ))}

      {g.cuidados && (
        <div className="guia-cuidados" id="sec-cuidados">
          <b>Cuidados</b>
          <ul>{g.cuidados.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}

      <h3 id="sec-chamados">Chamados deste capítulo <span className="contagem">{feitos} de {lista.filter((h) => !h.rascunho).length}</span></h3>
      <div className="guia-chamados">
        {lista.map((h) => {
          const feito = p.resolvidos.has(h.id)
          const motivo = bloqueio(h, lista, { versao: 1, xp: 0, resolvidos: Object.fromEntries([...p.resolvidos].map((id) => [id, { em: 0, segundos: 0, dicas: 0, xp: 0 }])), dicasAbertas: {} })
          return (
            <button key={h.id} disabled={Boolean(motivo) && !feito} onClick={() => p.aoAbrirChamado(h)} className={feito ? 'feito' : ''}>
              <span className="mono">#{h.id}</span>
              <span className="t">{h.titulo}</span>
              <span className="s">{feito ? '✓ resolvido' : motivo ?? `nível ${h.nivel}`}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Glossario({ termos }: { termos: Props['glossario'] }) {
  return (
    <div className="guia-corpo">
      <span className="rotulo">{termos.length} termos</span>
      <h2>Glossário</h2>
      <p className="guia-resumo">As palavras que aparecem nos chamados, explicadas sem jargão.</p>
      <dl className="glossario">
        {termos.map((t) => (
          <div key={t.termo}><dt>{t.termo}</dt><dd>{t.texto}</dd></div>
        ))}
      </dl>
    </div>
  )
}

function Busca({ q, capitulos, glossario, aoDigitar }: { q: string; capitulos: Capitulo[]; glossario: Props['glossario']; aoDigitar?: (c: string) => void }) {
  const n = normal(q.trim())
  const cmds = capitulos.flatMap((c) => (c.guia?.comandos ?? []).flatMap((g) => g.itens.filter((it) => normal(`${it.cmd} ${it.faz} ${it.exemplo ?? ''}`).includes(n)).map((it) => ({ it, cap: `Cap. ${c.numero}` }))))
  const conc = capitulos.flatMap((c) => (c.guia?.conceitos ?? []).filter((k) => normal(`${k.nome} ${k.texto}`).includes(n)).map((k) => ({ k, cap: `Cap. ${c.numero}` })))
  const glos = glossario.filter((t) => normal(`${t.termo} ${t.texto}`).includes(n))
  const total = cmds.length + conc.length + glos.length
  return (
    <div className="guia-corpo">
      <span className="rotulo">{total} {total === 1 ? 'resultado' : 'resultados'}</span>
      <h2>Busca: “{q.trim()}”</h2>
      {total === 0 && <p className="guia-resumo">Nada encontrado. Tente o nome do comando, como "find", ou uma palavra, como "disco".</p>}
      {cmds.length > 0 && <h3>Comandos</h3>}
      {cmds.map(({ it, cap }) => <ItemComando key={cap + it.cmd} it={it} capitulo={cap} aoDigitar={aoDigitar} />)}
      {conc.length > 0 && <h3>Conceitos</h3>}
      <div className="guia-conceitos">{conc.map(({ k, cap }) => <div key={cap + k.nome} className="conceito"><span className="de">{cap}</span><b>{k.nome}</b><p>{k.texto}</p></div>)}</div>
      {glos.length > 0 && <h3>Glossário</h3>}
      <dl className="glossario">{glos.map((t) => <div key={t.termo}><dt>{t.termo}</dt><dd>{t.texto}</dd></div>)}</dl>
    </div>
  )
}

/** O manual do plantão: como jogar, o guia de cada capítulo, o glossário e a busca. */
export function Guia(p: Props) {
  const [aba, setAba] = useState<AbaGuia>(p.inicial)
  const [q, setQ] = useState('')
  const conteudoRef = useRef<HTMLDivElement>(null)
  const buscaRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (q ? setQ('') : p.aoFechar())
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        buscaRef.current?.focus()
      }
    }
    window.addEventListener('keydown', t)
    return () => window.removeEventListener('keydown', t)
  }, [p, q])

  useEffect(() => {
    conteudoRef.current?.scrollTo({ top: 0 })
  }, [aba, q])

  const cap = typeof aba === 'number' ? p.capitulos.find((c) => c.numero === aba) : undefined
  const rolar = (id: string) => conteudoRef.current?.querySelector(`#sec-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const escolher = (a: AbaGuia) => {
    setQ('')
    setAba(a)
  }
  const porCap = useMemo(() => Object.fromEntries(p.capitulos.map((c) => [c.numero, p.chamados.filter((h) => h.capitulo === c.numero && !h.rascunho)])), [p.capitulos, p.chamados])

  return (
    <div className="veu guia-veu" onMouseDown={(e) => e.target === e.currentTarget && p.aoFechar()} role="dialog" aria-modal aria-label="Guia do plantão">
      <div className="guia vidro">
        <nav className="guia-nav">
          <div className="painel-cab" style={{ marginBottom: 6 }}><h2>Guia</h2></div>
          <label className="guia-busca">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" /><path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            <input ref={buscaRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar no guia" aria-label="Buscar no guia" />
            <span className="kbd">Ctrl K</span>
          </label>
          <button aria-pressed={!q && aba === 'jogar'} onClick={() => escolher('jogar')}>Como jogar</button>
          <span className="rotulo" style={{ margin: '10px 10px 2px' }}>Capítulos</span>
          {p.capitulos.map((c) => {
            const lista = porCap[c.numero] ?? []
            const feitos = lista.filter((h) => p.resolvidos.has(h.id)).length
            return (
              <button key={c.numero} aria-pressed={!q && aba === c.numero} onClick={() => escolher(c.numero)} disabled={!c.guia} className="cap">
                <span><span className="mono">{c.numero}</span> {c.titulo}</span>
                <span className="barrinha"><i style={{ width: `${lista.length ? (feitos / lista.length) * 100 : 0}%` }} /></span>
              </button>
            )
          })}
          <span className="rotulo" style={{ margin: '10px 10px 2px' }}>Consulta</span>
          <button aria-pressed={!q && aba === 'glossario'} onClick={() => escolher('glossario')}>Glossário</button>
          <div style={{ flex: 1 }} />
          <button className="fechar" onClick={p.aoFechar}>Fechar <span className="kbd">Esc</span></button>
        </nav>
        <div className="guia-conteudo" ref={conteudoRef}>
          {q.trim().length >= 2 ? (
            <Busca q={q} capitulos={p.capitulos} glossario={p.glossario} aoDigitar={p.aoDigitar} />
          ) : aba === 'jogar' ? (
            <ComoJogar aoVerTour={p.aoVerTour} />
          ) : aba === 'glossario' ? (
            <Glossario termos={p.glossario} />
          ) : cap?.guia ? (
            <DoCapitulo c={cap} chamados={p.chamados} resolvidos={p.resolvidos} aoDigitar={p.aoDigitar} aoAbrirChamado={p.aoAbrirChamado} rolar={rolar} />
          ) : null}
        </div>
      </div>
    </div>
  )
}
