import { conteudo } from '../dados/conteudo'
import { AULAS_PRONTAS, ITENS, MODULOS, proximaAula } from '../fundamentos/curriculo'
import type { Progresso } from '../progresso/progresso'
import { link } from '../rotas'

/** Página de entrada: o que é o projeto, os dois caminhos e o mapa da trilha. */
export function Inicio({ progresso }: { progresso: Progresso }) {
  const feitas = progresso.aulas ?? {}
  const nFeitas = AULAS_PRONTAS.filter((i) => feitas[i.id] !== undefined).length
  const proxima = proximaAula(feitas)
  const comecou = nFeitas > 0 || Object.keys(progresso.resolvidos).length > 0
  const chamados = conteudo.chamados.filter((c) => !c.rascunho).length

  return (
    <main className="inicio">
      <section className="heroi">
        <div className="heroi-texto">
          <div className="rotulo">aberto · gratuito · em português</div>
          <h1>Aprenda Linux do jeito que ele é usado: <em>de plantão.</em></h1>
          <p>Uma trilha do básico ao avançado com aulas visuais e um terminal para praticar em cada uma. Depois, um plantão de verdade: chamados chegando numa empresa fictícia, e você resolvendo no terminal.</p>
          <div className="heroi-acoes">
            {comecou && proxima ? (
              <a className="botao principal grande" href={link.aula(proxima.id)}>Continuar: {proxima.titulo} →</a>
            ) : (
              <a className="botao principal grande" href={proxima ? link.aula(proxima.id) : link.aprender}>Começar a trilha →</a>
            )}
            <a className="botao grande" href={link.plantao}>Ir para o plantão</a>
          </div>
          {comecou && <p className="heroi-progresso">{nFeitas} de {AULAS_PRONTAS.length} aulas prontas concluídas · {Object.keys(progresso.resolvidos).length} chamados resolvidos</p>}
        </div>
        <div className="heroi-visual" aria-hidden>
          <div className="janela">
            <div className="janela-barra"><i /><i /><i /><span>marina@db-02: ~</span></div>
            <pre>
              <span className="v">$</span> df -h /{'\n'}
              Filesystem            Size  Used Avail <span className="r">Use%</span>{'\n'}
              /dev/mapper/vg0-root   30G   29G  1.0G  <span className="r">97%</span>{'\n'}
              <span className="v">$</span> sudo lvextend -r -l +100%FREE vg0/root{'\n'}
              {'  '}Logical volume vg0/root successfully resized.{'\n'}
              <span className="v">$</span> df -h /{'\n'}
              /dev/mapper/vg0-root   50G   29G   21G  <span className="g">58%</span>{'\n'}
              <span className="v">$</span> <span className="cursor">▌</span>
            </pre>
          </div>
          <div className="cartao-flutua c1">
            <span className="rotulo">módulo 5 · aula 1</span>
            <b>O processo de boot</b>
            <div className="mini-etapas">{['firmware', 'GRUB', 'kernel', 'initramfs', 'systemd', 'login'].map((e, i) => <span key={e} className={i < 4 ? 'feita' : ''}>{e}</span>)}</div>
          </div>
          <div className="cartao-flutua c2">
            <span className="pilula-status">● resolvido</span>
            <b>#1042 · o disco cresceu e o df não mudou</b>
          </div>
        </div>
      </section>

      <section className="caminhos">
        <a className="caminho" href={link.aprender}>
          <span className="caminho-num">1</span>
          <div>
            <div className="rotulo">aprender</div>
            <h2>A trilha</h2>
            <p>{ITENS.length} aulas em {MODULOS.length} módulos, da instalação até os serviços de rede. Cada aula tem visuais que você mexe, um diagnóstico guiado de um problema real, um terminal de prática e um teste rápido.</p>
            <span className="caminho-link">{AULAS_PRONTAS.length} aulas prontas, as outras chegando →</span>
          </div>
        </a>
        <a className="caminho" href={link.plantao}>
          <span className="caminho-num">2</span>
          <div>
            <div className="rotulo">praticar</div>
            <h2>O plantão</h2>
            <p>Você é a pessoa de TI da Acme Cloud. Os chamados aparecem no mapa da empresa, você abre o servidor, resolve no terminal e o sistema confere se ficou certo.</p>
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
        <ol className="mapa-modulos">
          {MODULOS.map((m) => {
            const prontas = m.itens.filter((i) => i.aula).length
            const feitasM = m.itens.filter((i) => feitas[i.id] !== undefined).length
            return (
              <li key={m.id}>
                <a href={link.modulo(m.id)} className={feitasM && feitasM === prontas && prontas === m.itens.length ? 'completo' : ''}>
                  <span className="mod-num">{String(m.numero).padStart(2, '0')}</span>
                  <b>{m.titulo}</b>
                  <p>{m.resumo}</p>
                  <div className="mod-pe">
                    <span>{m.itens.length} aulas</span>
                    <div className="mod-pontos">{m.itens.map((i) => <i key={i.id} className={feitas[i.id] !== undefined ? 'feita' : i.aula ? 'pronta' : ''} />)}</div>
                  </div>
                </a>
              </li>
            )
          })}
        </ol>
        <div className="legenda-pontos"><i className="feita" /> concluída <i className="pronta" /> pronta para fazer <i /> em breve</div>
      </section>

      <section className="secao-inicio">
        <div className="rotulo">como é uma aula</div>
        <h2>Entender, diagnosticar, praticar, fixar</h2>
        <div className="passos-aula">
          <div><span>1</span><b>Entenda vendo</b><p>Cada conceito tem um visual que reage ao clique: o boot ligando etapa por etapa, o disco crescendo com e sem LVM, a conexão SSH acontecendo.</p></div>
          <div><span>2</span><b>Pratique no terminal</b><p>Um terminal responde aos comandos da aula, com tarefas guiadas que se marcam sozinhas quando você acerta.</p></div>
          <div><span>3</span><b>Veja como quebra</b><p>Um chamado de verdade em miniatura: você escolhe o próximo comando, vê a saída e chega à causa. É assim que o assunto aparece no trabalho.</p></div>
          <div><span>4</span><b>Fixe com um teste</b><p>Algumas perguntas no fim. Cada resposta mostra na hora se está certa e por quê. Sem nota, sem pressa.</p></div>
        </div>
      </section>

      <footer className="rodape-inicio">
        <span>plantão.linux é um projeto aberto, licença MIT. Feito em português, para quem está começando e para quem já está de plantão.</span>
        <a href="https://github.com/pdanilodev/plantao-linux" target="_blank" rel="noreferrer">Código no GitHub</a>
      </footer>
    </main>
  )
}
