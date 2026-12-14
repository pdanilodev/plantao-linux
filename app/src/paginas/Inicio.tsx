import { conteudo } from '../dados/conteudo'
import { AULAS_PRONTAS, ITENS, MODULOS, proximaAula } from '../fundamentos/curriculo'
import type { Progresso } from '../progresso/progresso'
import { link } from '../rotas'
import { Diario, EscalaPlantao } from './Escala'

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
              <span>{nFeitas} de {AULAS_PRONTAS.length} {AULAS_PRONTAS.length === ITENS.length ? 'aulas concluídas' : 'aulas prontas concluídas'} · {resolvidos} {resolvidos === 1 ? 'chamado resolvido' : 'chamados resolvidos'}</span>
            </div>
          ) : (
            <p className="heroi-nota">Sem cadastro, sem instalar nada. Clique num chamado da escala para ver a aula que ensina a resolver.</p>
          )}
        </div>
        <EscalaPlantao />
      </section>

      <Diario />

      <section className="caminhos">
        <a className="caminho" href={link.aprender}>
          <div className="cm-topo"><span className="cm-etiqueta"><b>1</b> aprender</span><span className="cm-seta" aria-hidden>→</span></div>
          <h2>A trilha</h2>
          <p>{ITENS.length} aulas em {MODULOS.length} módulos, da instalação aos serviços de rede. Visuais que você mexe, um caso real para diagnosticar e um terminal em cada aula.</p>
          <div className="cm-previa cm-modulos" aria-hidden>
            {MODULOS.map((m) => {
              const prontas = m.itens.filter((i) => i.aula).length
              return (
                <div key={m.id} className="cm-mod" title={`Módulo ${m.numero}: ${m.titulo}`}>
                  <span className="cm-mod-barra" style={{ height: `${28 + m.itens.length * 5}px` }}><i style={{ height: `${(prontas / m.itens.length) * 100}%` }} /></span>
                  <span className="cm-mod-num">{m.numero}</span>
                </div>
              )
            })}
          </div>
          <div className="cm-pe"><span>{AULAS_PRONTAS.length === ITENS.length ? <><b>{ITENS.length}</b> aulas em {MODULOS.length} módulos</> : <><b>{AULAS_PRONTAS.length}</b> de {ITENS.length} aulas prontas</>}</span><span className="cm-acao">Ver a trilha</span></div>
        </a>
        <a className="caminho" href={link.plantao}>
          <div className="cm-topo"><span className="cm-etiqueta"><b>2</b> resolver</span><span className="cm-seta" aria-hidden>→</span></div>
          <h2>O plantão</h2>
          <p>Você é a pessoa de TI da Acme Cloud. Os chamados chegam no mapa da empresa, você entra no servidor, resolve no terminal e o sistema confere se ficou certo.</p>
          <div className="cm-previa cm-chamados" aria-hidden>
            {conteudo.chamados.filter((c) => !c.rascunho).slice(0, 2).map((c, k) => (
              <div key={c.id} className={`cm-chamado ${k ? 'atras' : ''}`}>
                <div><span className={`cm-prio p-${c.prioridade}`}>{c.prioridade}</span><span className="cm-id">#{String(c.id).padStart(4, '0')}</span></div>
                <b>{c.titulo}</b>
                <span className="cm-de">{c.usuario.nome} · {c.usuario.setor} · {c.servidor}</span>
              </div>
            ))}
          </div>
          <div className="cm-pe"><span><b>{chamados}</b> chamados em {conteudo.capitulos.length} capítulos</span><span className="cm-acao">Entrar no plantão</span></div>
        </a>
        <a className="caminho caminho-largo" href={link.servidor}>
          <div className="cm-largo-texto">
            <div className="cm-topo"><span className="cm-etiqueta"><b>3</b> construir</span><span className="cm-seta" aria-hidden>→</span></div>
            <h2>Meu servidor</h2>
            <p>Uma máquina on-premise só sua, com 8 GB e a distro que você escolher. Instale o Kubernetes, suba o banco, a API e o site de uma loja, entre nos pods pelo terminal e veja a loja funcionando no navegador.</p>
            <div className="cm-pe"><span><b>2</b> desafios · Debian ou Rocky</span><span className="cm-acao">Ligar o servidor</span></div>
          </div>
          <div className="cm-previa cm-cluster" aria-hidden>
            <div className="cm-cl-node"><span className="cm-cl-luz" />node acme-srv-01 · Ready</div>
            <div className="cm-cl-linha"><span className="cm-cl-tag">front</span><i className="ok" /><i className="ok" /></div>
            <div className="cm-cl-linha"><span className="cm-cl-tag">back</span><i className="ok" /><i className="erro" /></div>
            <div className="cm-cl-linha"><span className="cm-cl-tag">banco</span><i className="ok" /><em>pvc 5Gi</em></div>
            <div className="cm-cl-loja"><b>acme<span>shop</span></b><span /><span /><span /></div>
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
        <div className="legenda-pontos"><i className="feita" /> concluída <i className="pronta" /> {AULAS_PRONTAS.length === ITENS.length ? 'por fazer' : <>pronta para fazer <i /> em breve</>}</div>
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

      <footer className="rodape-projeto">
        <section className="rp-autor" aria-labelledby="quem-fez">
          <div className="ra-fundo" aria-hidden="true" />
          <div className="ra-retrato">
            <span className="ra-anel" aria-hidden="true" />
            <span className="rp-foto"><span>PD</span><img src="https://avatars.githubusercontent.com/pdanilodev?s=320" alt="Foto do Pablo Danilo" width="148" height="148" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none' }} /></span>
            <span className="ra-selo"><i /> de plantão</span>
          </div>
          <div className="ra-texto">
            <div className="rotulo">quem fez</div>
            <h2 id="quem-fez">Pablo <em>Danilo</em></h2>
            <div className="ra-cargo"><span>Engenheiro DevOps</span><span>@pdanilodev</span></div>
            <p className="ra-frase">Gosto de criar projetos que ajudem a comunidade. O plantão.linux é um deles: um jeito aberto, em português e com cara de trabalho de verdade de aprender Linux.</p>
            <dl className="ra-numeros">
              <div><dt>{ITENS.length}</dt><dd>aulas</dd></div>
              <div><dt>{MODULOS.length}</dt><dd>módulos</dd></div>
              <div><dt>{chamados}</dt><dd>chamados</dd></div>
              <div><dt>1</dt><dd>cluster k3s</dd></div>
            </dl>
            <div className="ra-acoes">
              <a className="botao principal" href="https://github.com/pdanilodev" target="_blank" rel="noreferrer"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.22 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z"/></svg>Seguir no GitHub</a>
              <a className="botao" href="https://github.com/pdanilodev/plantao-linux" target="_blank" rel="noreferrer">★ Dar uma estrela no projeto</a>
            </div>
          </div>
        </section>
        <div className="rp-colabore">
          <div className="rotulo">colabore</div>
          <h2>O projeto é aberto, e cresce com quem usa</h2>
          <ul>
            <li><a href="https://github.com/pdanilodev/plantao-linux/issues/new?template=erro-na-aula.yml" target="_blank" rel="noreferrer"><b>Achou um erro?</b><span>Abra uma issue com o nome da aula e o trecho. Correção de texto também vale.</span></a></li>
            <li><a href="https://github.com/pdanilodev/plantao-linux/issues/new?template=caso-real.yml" target="_blank" rel="noreferrer"><b>Viveu um problema real no trabalho?</b><span>Conte como foi: ele pode virar um caso de "como quebra" ou um chamado do plantão.</span></a></li>
            <li><a href="https://github.com/pdanilodev/plantao-linux/blob/main/CONTRIBUTING.md" target="_blank" rel="noreferrer"><b>Quer escrever código ou aulas?</b><span>O guia de contribuição explica como rodar o projeto e o padrão das aulas.</span></a></li>
            <li><a href="https://github.com/pdanilodev/plantao-linux" target="_blank" rel="noreferrer"><b>Gostou?</b><span>Uma estrela no GitHub ajuda o projeto a chegar em mais gente.</span></a></li>
          </ul>
        </div>
        <div className="rp-base">
          <span>plantão<b>.</b>linux · licença MIT · feito em português</span>
          <nav><a href={link.inicio}>Início</a><a href={link.aprender}>Aprender</a><a href={link.plantao}>Chamados</a><a href={link.servidor}>Meu servidor</a><a href="https://github.com/pdanilodev/plantao-linux" target="_blank" rel="noreferrer">GitHub</a></nav>
        </div>
      </footer>
    </main>
  )
}
