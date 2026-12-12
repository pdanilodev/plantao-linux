import { useEffect, useMemo, useRef, useState } from 'react'
import { conteudo } from '../dados/conteudo'
import { ACCESS_LOG } from '../fundamentos/aulaPipes'
import { AULAS_PRONTAS, ITENS, MODULOS, proximaAula } from '../fundamentos/curriculo'
import { manuais } from '../fundamentos/manuais'
import { ShellAula } from '../fundamentos/shell'
import type { Progresso } from '../progresso/progresso'
import { link } from '../rotas'

// ---------- o terminal da vitrine ----------

const ROTEIRO = [
  'cat chamado.txt',
  "grep -c ' 500 ' /var/log/nginx/access.log",
  "awk '$9 == 500 {print $4}' /var/log/nginx/access.log | cut -d: -f2 | sort | uniq -c",
]
const SUGESTOES = ['ls -l', 'df -h', 'man grep', "grep ' 404 ' /var/log/nginx/access.log | wc -l"]

/** Um terminal de verdade (simulado) logo na entrada: digita um diagnóstico sozinho e depois passa a vez. */
function TerminalVitrine() {
  const shell = useMemo(
    () => new ShellAula({
      host: 'loja-01',
      man: manuais,
      arquivos: {
        '/home/marina/chamado.txt': '#1042 · O site da loja está dando erro desde as 9h.\n  Lúcia, produto\n',
        '/home/marina/notas.txt': 'olhar o deploy das 9h\n',
        '/var/log/nginx/access.log': ACCESS_LOG,
      },
    }),
    [],
  )
  const [linhas, setLinhas] = useState<{ p?: string; t: string }[]>([])
  const [digitando, setDigitando] = useState('')
  const [suaVez, setSuaVez] = useState(false)
  const [entrada, setEntrada] = useState('')
  const tela = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLInputElement>(null)
  const prompt = shell.prompt()

  // O roteiro: digita cada comando letra por letra e mostra a saída real do shell.
  useEffect(() => {
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let vivo = true
    const esperar = (ms: number) => new Promise((r) => setTimeout(r, reduzido ? 0 : ms))
    ;(async () => {
      await esperar(500)
      for (const cmd of ROTEIRO) {
        for (let i = 1; i <= cmd.length && vivo; i++) { setDigitando(cmd.slice(0, i)); await esperar(cmd.length > 40 ? 18 : 38) }
        await esperar(260)
        if (!vivo) return
        const saida = shell.rodar(cmd).replace(/\n$/, '')
        setDigitando('')
        setLinhas((l) => [...l, { p: prompt, t: cmd }, ...(saida ? [{ t: saida }] : [])])
        await esperar(900)
      }
      if (vivo) setSuaVez(true)
    })()
    return () => { vivo = false }
  }, [shell, prompt])

  useEffect(() => { tela.current?.scrollTo({ top: tela.current.scrollHeight }) }, [linhas, digitando, suaVez])

  const rodar = (cmd: string) => {
    if (!cmd.trim()) return
    if (cmd.trim() === 'clear') { setLinhas([]); setEntrada(''); return }
    const saida = shell.rodar(cmd).replace(/\n$/, '')
    setLinhas((l) => [...l, { p: shell.prompt(), t: cmd }, ...(saida ? [{ t: saida }] : [])].slice(-60))
    setEntrada('')
  }

  return (
    <div className="vitrine">
      <div className="janela" onClick={() => campo.current?.focus()}>
        <div className="janela-barra"><i /><i /><i /><span>marina@loja-01: ~</span><em className={suaVez ? 'vivo' : ''}>{suaVez ? '● sua vez' : 'diagnosticando…'}</em></div>
        <div className="janela-tela" ref={tela}>
          {linhas.map((l, i) => (
            <div key={i} className={l.p ? 'jl-cmd' : 'jl-saida'}>{l.p && <span className="v">{l.p} </span>}{l.t}</div>
          ))}
          {!suaVez ? (
            <div className="jl-cmd"><span className="v">{prompt} </span>{digitando}<span className="cursor">▌</span></div>
          ) : (
            <label className="jl-cmd jl-entrada">
              <span className="v">{shell.prompt()} </span>
              <input
                ref={campo}
                value={entrada}
                onChange={(e) => setEntrada(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') rodar(entrada)
                  if (e.key === 'Tab') { e.preventDefault(); setEntrada(shell.completar(entrada)) }
                }}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                aria-label="Digite um comando"
              />
            </label>
          )}
        </div>
      </div>
      <div className={`vitrine-pe ${suaVez ? 'mostrar' : ''}`}>
        <span>Experimente:</span>
        {SUGESTOES.map((s) => <button key={s} onClick={() => { rodar(s); campo.current?.focus() }}>{s}</button>)}
      </div>
    </div>
  )
}

// ---------- mini-ilustrações de "como é uma aula" ----------

const MiniVisual = () => (
  <div className="mini mini-visual" aria-hidden>
    {['cat', 'grep', 'sort', 'uniq -c'].map((x, i) => <span key={x} className={i === 1 ? 'on' : ''}>{x}</span>)}
  </div>
)
const MiniTerm = () => (
  <div className="mini mini-term" aria-hidden>
    <div><i>$</i> find /etc -mtime -1</div>
    <div className="ok">✓ veja o que mudou ontem</div>
  </div>
)
const MiniCaso = () => (
  <div className="mini mini-caso" aria-hidden>
    <b>O log do backup sai vazio</b>
    <span className="certa">… &gt; log 2&gt;&amp;1</span>
    <span>… 2&gt;&amp;1 &gt; log</span>
  </div>
)
const MiniTeste = () => (
  <div className="mini mini-teste" aria-hidden>
    <span>O que faz o <code>&gt;&gt;</code>?</span>
    <span className="certa">acrescenta no fim</span>
  </div>
)

const FASES = ['A base', 'O sistema por dentro', 'Em produção']

const PERGUNTAS = [
  ['Preciso instalar alguma coisa?', 'Não. As aulas, os terminais e o plantão rodam no navegador. Os terminais são simulados: respondem como um Linux de verdade, sem risco de quebrar nada.'],
  ['Preciso saber alguma coisa antes?', 'Não. A trilha começa do zero, com o que é uma distribuição e como entrar num servidor. Cada aula diz o que vale ter visto antes.'],
  ['Por que Debian e Rocky?', 'São as duas famílias que você mais vai encontrar no trabalho: Debian e Ubuntu de um lado, Red Hat, Rocky e Alma do outro. Toda aula mostra o que muda entre elas.'],
  ['Dá para estudar offline ou imprimir?', 'Sim. Cada módulo tem uma apostila em PDF com o texto das aulas, a cola de comandos, os casos e os exercícios com gabarito.'],
  ['Meu progresso fica salvo?', 'Fica no seu navegador, sem cadastro. Em "Meu progresso" você gera um código para levar para outro computador.'],
  ['É de graça mesmo?', 'É. O projeto é aberto, com licença MIT, e qualquer pessoa pode sugerir aulas e chamados no GitHub.'],
]

/** Página de entrada: o que é o projeto, uma demonstração viva, os dois caminhos e o mapa da trilha. */
export function Inicio({ progresso }: { progresso: Progresso }) {
  const feitas = progresso.aulas ?? {}
  const nFeitas = AULAS_PRONTAS.filter((i) => feitas[i.id] !== undefined).length
  const proxima = proximaAula(feitas)
  const resolvidos = Object.keys(progresso.resolvidos).length
  const comecou = nFeitas > 0 || resolvidos > 0
  const chamados = conteudo.chamados.filter((c) => !c.rascunho).length
  const modulosProntos = MODULOS.filter((m) => m.itens.every((i) => i.aula)).length

  return (
    <main className="inicio">
      <section className="heroi">
        <div className="heroi-texto">
          <div className="rotulo">aberto · gratuito · em português</div>
          <h1>Aprenda Linux do jeito que ele é usado: <em>de plantão.</em></h1>
          <p>Uma trilha do zero ao servidor de produção, com aulas visuais e um terminal em cada uma. Depois, um plantão: chamados chegando numa empresa fictícia, e você resolvendo no terminal.</p>
          <div className="heroi-acoes">
            {comecou && proxima ? (
              <a className="botao principal grande" href={link.aula(proxima.id)}>Continuar: {proxima.titulo} →</a>
            ) : (
              <a className="botao principal grande" href={proxima ? link.aula(proxima.id) : link.aprender}>Começar pela aula 1 →</a>
            )}
            <a className="botao grande" href={link.aprender}>Ver a trilha</a>
          </div>
          {comecou ? (
            <div className="heroi-progresso">
              <div className="barra-fina"><i style={{ width: `${(nFeitas / AULAS_PRONTAS.length) * 100}%` }} /></div>
              <span>{nFeitas} de {AULAS_PRONTAS.length} aulas prontas concluídas · {resolvidos} {resolvidos === 1 ? 'chamado resolvido' : 'chamados resolvidos'}</span>
            </div>
          ) : (
            <p className="heroi-nota">Sem cadastro. O terminal desta página é de verdade: espere ele terminar o diagnóstico e digite.</p>
          )}
        </div>
        <TerminalVitrine />
      </section>

      <section className="numeros" aria-label="O projeto em números">
        <div><b>{AULAS_PRONTAS.length}<small>/{ITENS.length}</small></b><span>aulas prontas, {modulosProntos} módulos completos</span></div>
        <div><b>{chamados}</b><span>chamados no plantão</span></div>
        <div><b>2</b><span>famílias lado a lado: Debian e Rocky</span></div>
        <div><b>0</b><span>coisas para instalar: tudo no navegador</span></div>
      </section>

      <section className="caminhos">
        <a className="caminho" href={link.aprender}>
          <span className="caminho-num">1</span>
          <div>
            <div className="rotulo">aprender</div>
            <h2>A trilha</h2>
            <p>{ITENS.length} aulas em {MODULOS.length} módulos, da instalação aos serviços de rede. Cada aula tem visuais que você mexe, um caso real para diagnosticar, um terminal de prática e um teste rápido.</p>
            <span className="caminho-link">{AULAS_PRONTAS.length} aulas prontas, as outras chegando →</span>
          </div>
        </a>
        <a className="caminho" href={link.plantao}>
          <span className="caminho-num">2</span>
          <div>
            <div className="rotulo">praticar</div>
            <h2>O plantão</h2>
            <p>Você é a pessoa de TI da Acme Cloud. Os chamados aparecem no mapa da empresa, você entra no servidor, resolve no terminal e o sistema confere se ficou certo.</p>
            <span className="caminho-link">{chamados} chamados em {conteudo.capitulos.length} capítulos →</span>
          </div>
        </a>
      </section>

      <section className="secao-inicio">
        <div className="secao-cab">
          <div>
            <div className="rotulo">a trilha completa</div>
            <h2>Nove módulos, do primeiro comando ao servidor de produção</h2>
          </div>
          <a className="botao" href={link.aprender}>Ver todas as aulas</a>
        </div>
        <div className="fases">
          {FASES.map((fase, f) => (
            <div key={fase} className="fase">
              <div className="fase-nome"><span>{f + 1}</span>{fase}</div>
              <ol className="mapa-modulos">
                {MODULOS.slice(f * 3, f * 3 + 3).map((m) => {
                  const prontas = m.itens.filter((i) => i.aula).length
                  const feitasM = m.itens.filter((i) => feitas[i.id] !== undefined).length
                  const estado = feitasM && feitasM === m.itens.length ? 'completo' : prontas === m.itens.length ? 'pronto' : prontas ? 'parcial' : 'breve'
                  return (
                    <li key={m.id}>
                      <a href={link.modulo(m.id)} className={estado}>
                        <div className="mod-topo">
                          <span className="mod-num">{String(m.numero).padStart(2, '0')}</span>
                          <span className={`mod-selo ${estado}`}>{estado === 'completo' ? 'concluído' : estado === 'pronto' ? 'pronto' : estado === 'parcial' ? `${prontas} de ${m.itens.length} prontas` : 'em breve'}</span>
                        </div>
                        <b>{m.titulo}</b>
                        <p>{m.resumo}</p>
                        <div className="mod-pe">
                          <span>{m.itens.length} aulas{feitasM ? ` · ${feitasM} feitas` : ''}</span>
                          <div className="mod-pontos">{m.itens.map((i) => <i key={i.id} className={feitas[i.id] !== undefined ? 'feita' : i.aula ? 'pronta' : ''} />)}</div>
                        </div>
                      </a>
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
        </div>
        <div className="legenda-pontos"><i className="feita" /> concluída <i className="pronta" /> pronta para fazer <i /> em breve</div>
      </section>

      <section className="secao-inicio">
        <div className="rotulo">como é uma aula</div>
        <h2>Entender, diagnosticar, praticar, fixar</h2>
        <div className="passos-aula">
          <div><MiniVisual /><span>1</span><b>Entenda vendo</b><p>Cada conceito tem um visual que reage ao clique: o boot ligando etapa por etapa, um pipeline mostrando os dados entre cada comando, o disco crescendo com LVM.</p></div>
          <div><MiniCaso /><span>2</span><b>Veja como quebra</b><p>Um problema real em miniatura: você escolhe o próximo comando, vê a saída e chega à causa. É assim que o assunto aparece no trabalho.</p></div>
          <div><MiniTerm /><span>3</span><b>Pratique no terminal</b><p>Um terminal que responde como um Linux de verdade, com pipes, Tab e histórico. As tarefas se marcam sozinhas quando você acerta.</p></div>
          <div><MiniTeste /><span>4</span><b>Fixe e revise</b><p>Um teste rápido no fim de cada aula, uma revisão por módulo e a cola de comandos para guardar. Sem nota, sem pressa.</p></div>
        </div>
      </section>

      <section className="apostila-chamada">
        <div className="ap-papel" aria-hidden>
          <span className="rotulo">apostila · módulo 02</span>
          <b>O terminal</b>
          <i /><i /><i className="curta" />
          <div className="ap-cola"><code>find /etc -mtime -1</code><code>tar -czf site.tar.gz site/</code></div>
          <i /><i className="curta" />
        </div>
        <div>
          <div className="rotulo">para estudar longe da tela</div>
          <h2>Cada módulo vira uma apostila em PDF</h2>
          <p>O texto das aulas, a tabela de Debian e Rocky, os casos de "como quebra" passo a passo, a cola de comandos e os exercícios com gabarito no fim. Para imprimir, ler no celular ou deixar do lado do teclado.</p>
          <a className="botao" href={link.apostila(MODULOS[1].id)}>Ver a apostila do módulo 2</a>
        </div>
      </section>

      <section className="secao-inicio">
        <div className="rotulo">perguntas</div>
        <h2>Antes de começar</h2>
        <div className="faq">
          {PERGUNTAS.map(([p, r]) => (
            <details key={p}>
              <summary>{p}</summary>
              <p>{r}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="rodape-inicio">
        <span>plantão.linux é um projeto aberto, licença MIT. Feito em português, para quem está começando e para quem já está de plantão.</span>
        <a href="https://github.com/pdanilodev/plantao-linux" target="_blank" rel="noreferrer">Código no GitHub</a>
      </footer>
    </main>
  )
}
