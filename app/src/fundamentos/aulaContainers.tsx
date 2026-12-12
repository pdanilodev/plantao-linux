import { useState } from 'react'
import { praticaServicos } from './praticaShell'
import type { Aula } from './tipos'

// ---------- máquina virtual x container ----------

function Pilhas() {
  const [vm, setVm] = useState(false)
  const camadas = vm
    ? [['app A', 'app B', 'app C'], ['bibliotecas', 'bibliotecas', 'bibliotecas'], ['kernel Linux', 'kernel Linux', 'kernel Windows'], ['hipervisor (KVM, VMware)'], ['hardware']]
    : [['app A', 'app B', 'app C'], ['bibliotecas', 'bibliotecas', 'bibliotecas'], ['podman / docker (só gerenciam)'], ['um kernel Linux, compartilhado'], ['hardware']]
  return (
    <div className="vis pilhas">
      <div className="cam-exemplos">
        <button className={!vm ? 'ativo' : ''} onClick={() => setVm(false)}>containers</button>
        <button className={vm ? 'ativo' : ''} onClick={() => setVm(true)}>máquinas virtuais</button>
      </div>
      <div className="pl-pilha">{camadas.map((c, i) => <div key={i} className="pl-linha">{c.map((x, k) => <span key={k} className={`pl-caixa ${/kernel/.test(x) ? 'kernel' : ''} ${/app/.test(x) ? 'app' : ''}`}>{x}</span>)}</div>)}</div>
      <p className="lab-evento">{vm ? 'Cada VM tem o próprio kernel: isolamento forte, pode rodar outro sistema, mas cada uma gasta memória e leva um boot inteiro para subir.' : 'Containers são processos comuns do mesmo kernel, isolados por namespaces e limitados por cgroups. Sobem em milissegundos e ocupam só o que a aplicação usa. Em troca, todos dependem do mesmo kernel.'}</p>
    </div>
  )
}

// ---------- camadas e o que se perde ----------

function Camadas() {
  const [escreveu, setEscreveu] = useState(false)
  const [removido, setRemovido] = useState(false)
  const [volume, setVolume] = useState(false)
  const salvo = escreveu && (volume || !removido)
  return (
    <div className="vis camadas-ct">
      <div className="ct-pilha">
        <div className={`ct-cam gravavel ${removido ? 'some' : ''}`}><b>camada gravável do container</b>{escreveu && !volume && !removido && <code>/var/lib/app/pedidos.db</code>}</div>
        <div className="ct-cam"><b>imagem</b> · camada 3: app</div>
        <div className="ct-cam"><b>imagem</b> · camada 2: bibliotecas</div>
        <div className="ct-cam"><b>imagem</b> · camada 1: debian:12</div>
        {volume && <div className="ct-vol"><b>volume</b> /srv/app-dados → /var/lib/app{escreveu && <code>pedidos.db</code>}</div>}
      </div>
      <div className="lab-eventos">
        <label className="vh-api"><input type="checkbox" checked={volume} onChange={(e) => { setVolume(e.target.checked); setEscreveu(false); setRemovido(false) }} /> com volume em /var/lib/app</label>
        <button className="botao pequeno principal" disabled={escreveu || removido} onClick={() => setEscreveu(true)}>a aplicação grava os pedidos</button>
        <button className="botao pequeno" disabled={removido} onClick={() => setRemovido(true)}>podman rm (atualizar a imagem)</button>
        <button className="botao pequeno" onClick={() => { setEscreveu(false); setRemovido(false) }}>Recomeçar</button>
      </div>
      <p className={`lab-evento ${escreveu && removido && !volume ? 'ruim' : ''}`}>
        {!escreveu ? 'A imagem é só leitura, e várias containers podem usá-la. Cada container ganha uma camada gravável por cima.' : removido ? (salvo ? 'O container foi embora, mas os dados estavam no volume, fora dele. Um container novo monta o mesmo volume e continua de onde parou.' : 'O container foi removido, e a camada gravável junto. Os pedidos sumiram.') : 'Os dados estão gravados.'}
      </p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaServicos({
  abertura: 'O time quer publicar a página de status num container, no ct-01 (Rocky, com podman). Você está como usuário comum (rootless). A página está em /srv/site.',
  host: 'ct-01',
  familia: 'rocky',
  podman: true,
  arquivos: { '/srv/site/index.html': { c: '<h1>Status Acme Cloud</h1>\n<p>Todos os sistemas operando.</p>\n', dono: 'marina' } },
  tarefas: [
    { texto: 'Baixe a imagem do nginx', comando: 'podman pull docker.io/library/nginx:1.27', combina: /^podman\s+pull\s+\S*nginx/ },
    { texto: 'Veja as imagens locais', comando: 'podman images', combina: /^podman\s+(images|image\s+ls)/ },
    { texto: 'Tente publicar na porta 80', comando: 'podman run -d --name status -p 80:80 nginx:1.27', combina: /^podman\s+run\s+.*-p\s+80:80/ },
    { texto: 'Use uma porta alta (8080 → 80 do container)', comando: 'podman run -d --name status -p 8080:80 nginx:1.27', combina: /^podman\s+run\s+.*-p\s+8080:80\s+.*nginx/ },
    { texto: 'Veja os containers rodando', comando: 'podman ps', combina: /^podman\s+(ps|container\s+ls)/ },
    { texto: 'Acesse', comando: 'curl http://localhost:8080', combina: /^curl\s+.*localhost:8080/ },
    { texto: 'Veja os logs do container', comando: 'podman logs status', combina: /^podman\s+logs\s+status/ },
    { texto: 'Entre e leia um arquivo lá dentro', comando: 'podman exec status cat /etc/os-release', combina: /^podman\s+exec\s+status\s+/ },
    { texto: 'Remova o container (a página padrão não serve)', comando: 'podman rm -f status', combina: /^podman\s+rm\s+.*status/ },
    { texto: 'Rode de novo, montando /srv/site como volume', comando: 'podman run -d --name status -p 8080:80 -v /srv/site:/usr/share/nginx/html:Z nginx:1.27', combina: /^podman\s+run\s+.*-v\s+\/srv\/site:\/usr\/share\/nginx\/html/ },
    { texto: 'Acesse de novo', comando: 'curl http://localhost:8080', combina: /^curl\s+.*localhost:8080/ },
    { texto: 'Quanto disco isso ocupa?', comando: 'podman system df', combina: /^podman\s+system\s+df/ },
  ],
})

export const aulaContainers: Aula = {
  id: 'containers',
  numero: 9,
  titulo: 'Containers',
  resumo: 'Empacotar uma aplicação com tudo que ela precisa e rodar em qualquer Linux.',
  aprende: ['container x máquina virtual', 'imagens, camadas e containers', 'podman e docker na prática', 'volumes e portas', 'onde os containers enchem o disco'],
  minutos: 14,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9" /></svg>
  ),
  antes: ['processos', 'redes'],
  secoes: [
    { id: 'pilhas', titulo: 'Container não é máquina virtual', conteudo: (<><p>Compare as duas pilhas:</p><Pilhas /></>) },
    { id: 'camadas', titulo: 'Imagem, container e volume', conteudo: (<><p>Uma <b>imagem</b> é o pacote só de leitura; um <b>container</b> é uma imagem rodando. O que a aplicação grava fica numa camada que morre com o container, a não ser que esteja num <b>volume</b>:</p><Camadas /></>) },
    {
      id: 'comandos', titulo: 'podman e docker',
      conteudo: (
        <>
          <p>O <b>podman</b> é o padrão no Rocky e roda sem daemon e sem root (rootless). O <b>docker</b> é o mais conhecido. Os comandos são os mesmos:</p>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><code>run -d --name x -p 8080:80 imagem</code></td><td>rodar em segundo plano, com nome, publicando a porta</td></tr>
              <tr><td><code>-v /pasta:/no/container:Z</code></td><td>volume; o <code>:Z</code> ajusta o rótulo do SELinux</td></tr>
              <tr><td><code>ps</code> · <code>ps -a</code> · <code>logs x</code> · <code>exec x cmd</code></td><td>o que roda · inclusive os parados · saída · rodar algo lá dentro</td></tr>
              <tr><td><code>stop</code> · <code>rm</code> · <code>rmi</code></td><td>parar · apagar o container · apagar a imagem</td></tr>
              <tr><td><code>system df</code> · <code>image prune -a</code></td><td>quanto espaço tudo ocupa · apagar imagens sem uso</td></tr>
            </tbody>
          </table>
          <p className="vis-nota">Para manter um container de pé depois do reboot, o podman gera uma unit do systemd (Quadlet: um arquivo .container em ~/.config/containers/systemd/). No Docker, <code>--restart unless-stopped</code>.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Ferramenta', 'docker (docker.io ou docker-ce) ou podman', 'podman (docker vira um alias do podman)'],
    ['Daemon', 'dockerd, rodando como root', 'nenhum; cada container é um processo seu'],
    ['Onde ficam imagens e camadas', '/var/lib/docker', '~/.local/share/containers (rootless) ou /var/lib/containers'],
    ['Containers no boot', 'docker run --restart', 'Quadlet + systemctl --user'],
  ],
  investigacoes: [
    {
      titulo: 'O disco do servidor de build encheu',
      sintoma: 'O servidor que gera as imagens do CI está com 100% no / e os builds falham com "no space left on device".',
      quem: 'Alerta do monitoramento',
      etapas: [
        {
          pergunta: 'Onde está o espaço?',
          opcoes: [
            { cmd: 'sudo du -sh /var/lib/docker/* | sort -h | tail -3', saida: '1.2G\t/var/lib/docker/volumes\n9.8G\t/var/lib/docker/containers\n61G\t/var/lib/docker/overlay2', nota: 'Quase tudo em camadas de imagens (overlay2) e 9.8G em containers.', certa: true },
          ],
        },
        {
          pergunta: 'Quanto disso pode ser recuperado?',
          opcoes: [
            { cmd: 'docker system df', saida: 'TYPE            TOTAL     ACTIVE    SIZE      RECLAIMABLE\nImages          212       4         58.3GB    55.1GB (94%)\nContainers      38        4         9.7GB     9.5GB (97%)\nBuild Cache     611       0         4.1GB     4.1GB', nota: 'Centenas de imagens de builds antigos e 34 containers parados, um deles com um log JSON de 9 GB.', certa: true },
          ],
        },
      ],
      causa: 'Cada build deixava uma imagem nova e containers de teste parados, e nada era limpo. Um container de teste ainda acumulou log sem limite.',
      solucao: ['docker container prune && docker image prune -a --filter "until=168h"', 'docker builder prune', 'limitar logs em /etc/docker/daemon.json: "log-opts": {"max-size": "50m", "max-file": "3"}', 'agendar a limpeza num timer'],
    },
  ],
  cola: [
    ['podman run -d --name x -p 8080:80 imagem', 'rodar publicando uma porta'],
    ['podman run … -v /pasta:/destino:Z imagem', 'com volume (e SELinux)'],
    ['podman ps -a  ·  podman logs x', 'containers e saída'],
    ['podman exec -it x bash', 'entrar no container'],
    ['podman rm -f x  ·  podman rmi imagem', 'apagar'],
    ['podman system df  ·  podman image prune -a', 'espaço em disco e limpeza'],
  ],
  quiz: [
    { texto: 'Um container compartilha o quê com o host?', opcoes: ['Nada', 'O kernel', 'O disco inteiro', 'A memória de vídeo'], certa: 1, explica: 'É por isso que é leve, e por isso que não roda um kernel diferente.' },
    { texto: 'Você remove o container do banco e cria outro. Os dados:', opcoes: ['Continuam sempre', 'Somem, a não ser que estivessem num volume', 'Vão para a imagem', 'Vão para /tmp'], certa: 1, explica: 'A camada gravável morre com o container.' },
    { texto: 'Rootless, -p 80:80 falha. Por quê?', opcoes: ['A imagem está errada', 'Usuário comum não pode abrir portas abaixo de 1024', 'O SELinux bloqueia todo container', 'Falta o docker'], certa: 1, explica: 'Use uma porta alta, ou ajuste net.ipv4.ip_unprivileged_port_start.' },
    { texto: 'O que significa -p 8080:80?', opcoes: ['Porta 80 do host para 8080 do container', 'Porta 8080 do host para 80 do container', 'Duas portas abertas no container', 'Limite de 8080 conexões'], certa: 1, explica: 'host:container.' },
  ],
}
