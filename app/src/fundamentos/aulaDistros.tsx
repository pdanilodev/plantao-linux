import { useState } from 'react'
import { infoDistro, SeloDistro } from '../componentes/Distro'
import type { Aula } from './tipos'

// ---------- camadas: o que é kernel e o que é distro ----------

const CAMADAS = [
  { id: 'apps', nome: 'Seus programas', exemplo: 'nginx · postgres · a API da empresa', texto: 'O que o servidor existe para rodar. Chegam pelo gerenciador de pacotes ou são instalados à mão.' },
  { id: 'pacotes', nome: 'Pacotes e repositórios', exemplo: 'apt · dnf · apk', texto: 'Cada distro mantém um repositório com milhares de programas já compilados e testados juntos. É aqui que as distros mais se diferenciam.' },
  { id: 'base', nome: 'Sistema base', exemplo: 'systemd · bash · ls, cp, grep · bibliotecas', texto: 'Ferramentas que todo Linux tem: o primeiro processo (systemd), o shell e os comandos do dia a dia. Quase iguais em todas as distros.' },
  { id: 'kernel', nome: 'Kernel Linux', exemplo: 'processos · memória · drivers · sistemas de arquivos', texto: 'O Linux em si. Fala com o hardware e divide CPU, memória e disco entre os programas. É o mesmo projeto em todas as distros, só muda a versão.' },
  { id: 'hw', nome: 'Hardware', exemplo: 'CPU · RAM · disco · placa de rede', texto: 'A máquina física ou virtual. Os programas nunca falam com ela direto: sempre pedem ao kernel.' },
]

function Camadas() {
  const [ativa, setAtiva] = useState('kernel')
  const c = CAMADAS.find((x) => x.id === ativa)!
  return (
    <div className="vis vis-camadas">
      <div className="camadas">
        {CAMADAS.map((x) => (
          <button key={x.id} className={`pilha-camada c-${x.id} ${ativa === x.id ? 'ativa' : ''}`} onClick={() => setAtiva(x.id)} onMouseEnter={() => setAtiva(x.id)}>
            <b>{x.nome}</b>
            <span>{x.exemplo}</span>
          </button>
        ))}
        <div className="chave-distro" aria-hidden>
          <span>distro</span>
        </div>
      </div>
      <div className="vis-detalhe">
        <div className="rotulo">{c.nome}</div>
        <p>{c.texto}</p>
        <p className="vis-nota">A <b>distro</b> é o kernel mais tudo o que vem por cima, escolhido, empacotado e mantido por um time. Por isso "Linux" no dia a dia quer dizer "alguma distro Linux".</p>
      </div>
    </div>
  )
}

// ---------- famílias ----------

interface Distro {
  nome: string
  chave: string
  familia: string
  pacote: string
  ciclo: string
  onde: string
  instalar: string
}

const FAMILIAS: { nome: string; cor: string; texto: string; distros: Distro[] }[] = [
  {
    nome: 'Debian', cor: '#E0457B', texto: 'Pacotes .deb, gerenciados pelo apt.',
    distros: [
      { nome: 'Debian 12', chave: 'debian', familia: 'Debian', pacote: 'apt · .deb', ciclo: 'Versão estável a cada dois anos, mais ou menos, com cerca de 5 anos de suporte.', onde: 'Servidores que precisam de estabilidade. É a garagem-01 e boa parte da Acme.', instalar: 'sudo apt install nginx' },
      { nome: 'Ubuntu 24.04', chave: 'ubuntu', familia: 'Debian', pacote: 'apt · .deb', ciclo: 'Versão LTS a cada dois anos, com 5 anos de suporte padrão. As versões intermediárias duram 9 meses.', onde: 'Nuvem, desktops e quem quer pacotes mais novos que o Debian.', instalar: 'sudo apt install nginx' },
    ],
  },
  {
    nome: 'Red Hat', cor: '#3FB97F', texto: 'Pacotes .rpm, gerenciados pelo dnf.',
    distros: [
      { nome: 'Rocky 9', chave: 'rocky', familia: 'Red Hat', pacote: 'dnf · .rpm', ciclo: 'Recompilação gratuita do RHEL, compatível com ele. Cada versão maior tem 10 anos de suporte.', onde: 'Empresas que seguem o padrão Red Hat sem pagar licença. É o web-02 e o db-02 da Acme.', instalar: 'sudo dnf install nginx' },
      { nome: 'Fedora', chave: 'fedora', familia: 'Red Hat', pacote: 'dnf · .rpm', ciclo: 'Nova versão a cada seis meses, com cerca de 13 meses de suporte. Testa o que depois entra no RHEL.', onde: 'Desktops e quem quer o mais novo.', instalar: 'sudo dnf install nginx' },
    ],
  },
  {
    nome: 'Alpine', cor: '#4FA3D9', texto: 'Pacotes .apk, minúscula, feita para containers.',
    distros: [
      { nome: 'Alpine 3.20', chave: 'alpine', familia: 'Alpine', pacote: 'apk · .apk', ciclo: 'Duas versões por ano, cada uma com cerca de 2 anos de suporte.', onde: 'Containers e máquinas pequenas: a imagem base tem poucos megabytes. É o lb-01 da Acme. Usa OpenRC em vez de systemd.', instalar: 'apk add nginx' },
    ],
  },
  {
    nome: 'Arch', cor: '#38A6DB', texto: 'Atualização contínua, gerenciada pelo pacman.',
    distros: [
      { nome: 'Arch', chave: 'arch', familia: 'Arch', pacote: 'pacman', ciclo: 'Não tem versões: atualiza o tempo todo (rolling release).', onde: 'Desktops de quem gosta de montar o sistema peça por peça. Raro em servidor.', instalar: 'sudo pacman -S nginx' },
    ],
  },
]

function Familias() {
  const [sel, setSel] = useState<Distro>(FAMILIAS[0].distros[0])
  return (
    <div className="vis vis-familias">
      <div className="fam-arvore">
        <div className="arvore-raiz"><span>kernel Linux</span></div>
        <div className="arvore-ramos">
          {FAMILIAS.map((f) => (
            <div key={f.nome} className="ramo" style={{ ['--cor' as string]: f.cor }}>
              <div className="ramo-nome">família {f.nome}</div>
              <div className="ramo-texto">{f.texto}</div>
              {f.distros.map((d) => (
                <button key={d.nome} className={`folha ${sel.nome === d.nome ? 'ativa' : ''}`} onClick={() => setSel(d)}>
                  <SeloDistro distro={d.nome} />
                  <span>{d.nome}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="vis-detalhe distro-ficha" style={{ ['--cor' as string]: infoDistro(sel.nome).cor }}>
        <div className="distro-ficha-cab">
          <SeloDistro distro={sel.nome} grande />
          <div>
            <b>{sel.nome}</b>
            <span>família {sel.familia} · {sel.pacote}</span>
          </div>
        </div>
        <dl>
          <dt>Ciclo de vida</dt><dd>{sel.ciclo}</dd>
          <dt>Onde aparece</dt><dd>{sel.onde}</dd>
          <dt>Instalar o nginx</dt><dd><code>{sel.instalar}</code></dd>
        </dl>
      </div>
    </div>
  )
}

// ---------- mesma tarefa, comandos diferentes ----------

const TAREFAS: [string, string, string, string][] = [
  ['Atualizar a lista de pacotes', 'sudo apt update', 'sudo dnf check-update', 'apk update'],
  ['Atualizar o sistema', 'sudo apt upgrade', 'sudo dnf upgrade', 'apk upgrade'],
  ['Instalar um pacote', 'sudo apt install htop', 'sudo dnf install htop', 'apk add htop'],
  ['Remover um pacote', 'sudo apt remove htop', 'sudo dnf remove htop', 'apk del htop'],
  ['Procurar um pacote', 'apt search htop', 'dnf search htop', 'apk search htop'],
  ['Reiniciar um serviço', 'sudo systemctl restart nginx', 'sudo systemctl restart nginx', 'rc-service nginx restart'],
  ['Liberar uma porta no firewall', 'sudo ufw allow 80 (Ubuntu)', 'sudo firewall-cmd --add-service=http', 'depende do que foi instalado'],
]

function Comparar() {
  const [col, setCol] = useState(0)
  const nomes = ['Debian / Ubuntu', 'Rocky / RHEL', 'Alpine']
  return (
    <div className="vis vis-comparar">
      <div className="abas-mini" role="tablist">
        {nomes.map((n, i) => (
          <button key={n} role="tab" aria-selected={col === i} className={col === i ? 'ativa' : ''} onClick={() => setCol(i)}>{n}</button>
        ))}
      </div>
      <table className="tabela-cmd">
        <tbody>
          {TAREFAS.map((t) => (
            <tr key={t[0]}>
              <td>{t[0]}</td>
              <td><code>{t[col + 1]}</code></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="vis-nota">O que muda é quase sempre o gerenciador de pacotes. Comandos como <code>ls</code>, <code>grep</code>, <code>df</code> e <code>systemctl</code> são iguais nas três famílias (o Alpine é a exceção no <code>systemctl</code>).</p>
    </div>
  )
}

// ---------- terminal ----------

const OS_RELEASE = `PRETTY_NAME="Debian GNU/Linux 12 (bookworm)"
NAME="Debian GNU/Linux"
VERSION_ID="12"
VERSION="12 (bookworm)"
VERSION_CODENAME=bookworm
ID=debian
HOME_URL="https://www.debian.org/"`

const pratica: Aula['pratica'] = {
  abertura: 'Você está no garagem-01. Descubra que sistema é esse.',
  prompt: 'marina@garagem-01:~$ ',
  tarefas: [
    { texto: 'Veja qual distro e versão é esta máquina', comando: 'cat /etc/os-release', combina: /^cat\s+\/etc\/os-release/ },
    { texto: 'Veja a versão do kernel', comando: 'uname -r', combina: /^uname\s+-(r|a)/ },
    { texto: 'Veja o resumo da máquina', comando: 'hostnamectl', combina: /^hostnamectl/ },
    { texto: 'Descubra qual gerenciador de pacotes existe aqui', comando: 'which apt dnf apk', combina: /^which\b.*(apt|dnf|apk)/ },
  ],
  executar(linha) {
    if (/^cat\s+\/etc\/os-release$/.test(linha)) return { saida: OS_RELEASE }
    if (linha === 'uname -r') return { saida: '6.1.0-28-amd64' }
    if (linha === 'uname -a') return { saida: 'Linux garagem-01 6.1.0-28-amd64 #1 SMP PREEMPT_DYNAMIC Debian 6.1.119-1 x86_64 GNU/Linux' }
    if (linha === 'uname') return { saida: 'Linux' }
    if (linha === 'hostnamectl')
      return {
        saida: ` Static hostname: garagem-01
       Icon name: computer-vm
         Chassis: vm
Operating System: Debian GNU/Linux 12 (bookworm)
          Kernel: Linux 6.1.0-28-amd64
    Architecture: x86-64`,
      }
    if (/^which\b/.test(linha)) {
      const pedidos = linha.split(/\s+/).slice(1)
      return { saida: pedidos.filter((p) => p === 'apt' || p === 'apt-get' || p === 'dpkg').map((p) => `/usr/bin/${p}`).join('\n') }
    }
    if (/^(sudo\s+)?dnf\b/.test(linha)) return { saida: '-bash: dnf: command not found\n(esta é uma Debian: aqui o gerenciador é o apt)' }
    if (/^(sudo\s+)?(apk|pacman)\b/.test(linha)) return { saida: `-bash: ${linha.replace(/^sudo\s+/, '').split(' ')[0]}: command not found\n(esta é uma Debian: aqui o gerenciador é o apt)` }
    if (/^apt\s+search\s+htop/.test(linha)) return { saida: 'htop/stable 3.2.2-2 amd64\n  interactive processes viewer' }
    if (/^apt\s+(install|update|upgrade)/.test(linha)) return { saida: 'E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)\nE: Unable to acquire the dpkg frontend lock, are you root?\n(instalar exige sudo; aqui é só prática, não precisa instalar nada)' }
    if (/^sudo\s+apt\s+(install|update|upgrade)/.test(linha)) return { saida: '(no terminal de prática não instalamos nada; no capítulo 1 você usa uma máquina de verdade do cenário)' }
    if (/^cat\s+\/etc\/debian_version/.test(linha)) return { saida: '12.8' }
    if (linha === 'whoami') return { saida: 'marina' }
    if (linha === 'hostname') return { saida: 'garagem-01' }
    return { saida: `${linha.split(' ')[0]}: este terminal de prática só conhece os comandos da aula. Tente uma das tarefas ao lado.` }
  },
}

export const aulaDistros: Aula = {
  id: 'distros',
  numero: 1,
  titulo: 'Linux e as distros',
  resumo: 'O que é o kernel, o que é uma distro e por que o mesmo comando muda de uma família para outra.',
  aprende: ['kernel x distro', 'famílias Debian, Red Hat e Alpine', 'apt, dnf e apk', 'descobrir em que sistema você está'],
  minutos: 6,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="4" y="3" width="16" height="4" rx="1.2" /><rect x="4" y="10" width="16" height="4" rx="1.2" /><rect x="4" y="17" width="16" height="4" rx="1.2" /></svg>
  ),
  secoes: [
    {
      id: 'camadas',
      titulo: 'Linux é o kernel',
      conteudo: (
        <>
          <p>Quando alguém diz "o servidor roda Linux", está falando de uma pilha de camadas. Só a do meio é o Linux de verdade: o <b>kernel</b>. Passe o mouse em cada camada.</p>
          <Camadas />
        </>
      ),
    },
    {
      id: 'familias',
      titulo: 'As famílias de distros',
      conteudo: (
        <>
          <p>Existem centenas de distros, mas quase todas descendem de poucas famílias. Saber a família já diz qual gerenciador de pacotes usar e onde ficam as configurações. Clique numa distro.</p>
          <Familias />
        </>
      ),
    },
    {
      id: 'comandos',
      titulo: 'Mesma tarefa, comandos diferentes',
      conteudo: (
        <>
          <p>Na Acme você vai encontrar as três famílias. Troque a aba e veja o que muda.</p>
          <Comparar />
        </>
      ),
    },
    {
      id: 'pratica',
      titulo: 'Experimente no terminal',
      conteudo: null,
    },
  ],
  pratica,
  quiz: [
    { texto: 'O que é, a rigor, o "Linux"?', opcoes: ['O kernel, que fala com o hardware', 'O Ubuntu', 'O terminal preto', 'O conjunto de comandos ls, cp e grep'], certa: 0, explica: 'Linux é o kernel. Ubuntu, Debian e Rocky são distros: o kernel mais tudo o que vem por cima.' },
    { texto: 'Você entrou num Rocky 9 e precisa instalar o nginx. Qual comando?', opcoes: ['sudo apt install nginx', 'sudo dnf install nginx', 'apk add nginx', 'sudo pacman -S nginx'], certa: 1, explica: 'Rocky é da família Red Hat, que usa o dnf.' },
    { texto: 'Qual arquivo diz qual distro e versão a máquina roda?', opcoes: ['/etc/hostname', '/proc/cpuinfo', '/etc/os-release', '/boot/grub/grub.cfg'], certa: 2, explica: 'O /etc/os-release existe em praticamente todas as distros modernas e traz nome, versão e ID.' },
  ],
}
