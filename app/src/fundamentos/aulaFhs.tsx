import { useState } from 'react'
import { Classificar } from './Interativos'
import type { Aula } from './tipos'

// ---------- o mapa da árvore ----------

interface Dir {
  caminho: string
  nivel: number
  o: string
  exemplos: string[]
  quando: string
  tipo: 'disco' | 'virtual' | 'memória' | 'link'
  enche?: boolean
}

const DIRS: Dir[] = [
  { caminho: '/', nivel: 0, o: 'A raiz. Tudo no Linux fica embaixo dela, inclusive outros discos, que são "pendurados" em alguma pasta.', exemplos: [], quando: 'Sempre: todo caminho absoluto começa aqui.', tipo: 'disco' },
  { caminho: 'etc', nivel: 1, o: 'Configuração do sistema e dos serviços. Só texto, editável à mão.', exemplos: ['/etc/fstab', '/etc/ssh/sshd_config', '/etc/nginx/', '/etc/hostname', '/etc/passwd'], quando: 'Quase todo chamado de "mudar o comportamento de algo" passa por aqui.', tipo: 'disco' },
  { caminho: 'var', nivel: 1, o: 'Dados que mudam com o sistema rodando: logs, bancos, filas, cache.', exemplos: ['/var/log/', '/var/lib/mysql/', '/var/spool/', '/var/cache/'], quando: 'Investigar (logs) e quando o disco enche: é o suspeito número um.', tipo: 'disco', enche: true },
  { caminho: 'log', nivel: 2, o: 'Os logs do sistema e dos serviços.', exemplos: ['/var/log/syslog (Debian)', '/var/log/messages (Rocky)', '/var/log/nginx/', '/var/log/journal/'], quando: 'Para descobrir o que aconteceu.', tipo: 'disco', enche: true },
  { caminho: 'lib', nivel: 2, o: 'O estado dos programas: bancos de dados, pacotes instalados, containers.', exemplos: ['/var/lib/mysql/', '/var/lib/postgresql/', '/var/lib/docker/'], quando: 'Raramente se mexe à mão: aqui ficam dados que só o próprio programa deve alterar.', tipo: 'disco', enche: true },
  { caminho: 'home', nivel: 1, o: 'As pastas pessoais dos usuários comuns.', exemplos: ['/home/marina/', '/home/marina/.ssh/', '/home/marina/.bashrc'], quando: 'Arquivos de cada pessoa e as configurações pessoais (os arquivos com ponto).', tipo: 'disco', enche: true },
  { caminho: 'root', nivel: 1, o: 'A pasta pessoal do usuário root. Fica fora de /home de propósito: se o /home estiver num disco que não montou, o root ainda tem sua pasta.', exemplos: ['/root/.ssh/', '/root/.bash_history'], quando: 'Quando você trabalha como root.', tipo: 'disco' },
  { caminho: 'tmp', nivel: 1, o: 'Arquivos temporários de qualquer usuário. Pode ser apagado no reboot e, em muitas distros, fica na memória (tmpfs).', exemplos: ['/tmp/sessão-123', '/tmp/systemd-private-…'], quando: 'Nunca guarde nada importante aqui.', tipo: 'memória' },
  { caminho: 'usr', nivel: 1, o: 'Os programas e bibliotecas instalados pelo gerenciador de pacotes. Só muda quando você instala ou atualiza algo.', exemplos: ['/usr/bin/ls', '/usr/lib/', '/usr/share/doc/'], quando: 'Para achar um programa ou sua documentação.', tipo: 'disco' },
  { caminho: 'local', nivel: 2, o: 'O que o administrador instala à mão, fora do gerenciador de pacotes. Atualizações do sistema não mexem aqui.', exemplos: ['/usr/local/bin/meu-script'], quando: 'Para colocar scripts e programas próprios.', tipo: 'disco' },
  { caminho: 'bin e sbin', nivel: 1, o: 'Antigamente, os comandos essenciais. Nas distros atuais são só atalhos para /usr/bin e /usr/sbin (a "fusão do /usr").', exemplos: ['/bin → usr/bin', '/sbin → usr/sbin'], quando: 'Você vê nos scripts antigos, como #!/bin/bash. Funciona igual.', tipo: 'link' },
  { caminho: 'opt', nivel: 1, o: 'Programas de terceiros que vêm em um pacote fechado, cada um na sua pasta.', exemplos: ['/opt/google/', '/opt/sistema-da-empresa/'], quando: 'Softwares comerciais e instaladores de fabricantes.', tipo: 'disco' },
  { caminho: 'srv', nivel: 1, o: 'Dados servidos por este servidor: sites, arquivos de FTP. Na prática, muita gente usa /var/www.', exemplos: ['/srv/www/', '/srv/ftp/'], quando: 'Depende do costume da empresa.', tipo: 'disco' },
  { caminho: 'boot', nivel: 1, o: 'Kernel, initramfs e GRUB: tudo o que o boot precisa antes de a raiz montar.', exemplos: ['/boot/vmlinuz-6.1.0-28-amd64', '/boot/initrd.img-6.1.0-28-amd64', '/boot/grub/'], quando: 'Problemas de boot e de kernel. Costuma ser uma partição separada.', tipo: 'disco', enche: true },
  { caminho: 'mnt e media', nivel: 1, o: 'Pontos de montagem: /mnt para montagens temporárias do administrador, /media para pendrives e CDs montados sozinhos.', exemplos: ['/mnt/backup', '/media/marina/PENDRIVE'], quando: 'Para montar algo rapidamente.', tipo: 'disco' },
  { caminho: 'dev', nivel: 1, o: 'Os dispositivos como arquivos: discos, partições, terminais. Criados pelo kernel e pelo udev.', exemplos: ['/dev/sda', '/dev/sda1', '/dev/null', '/dev/mapper/vg0-root'], quando: 'Toda vez que um comando pede um disco: mkfs, mount, parted.', tipo: 'virtual' },
  { caminho: 'proc', nivel: 1, o: 'Uma janela para dentro do kernel: cada processo tem uma pasta, e há arquivos com memória, CPU e parâmetros.', exemplos: ['/proc/meminfo', '/proc/cpuinfo', '/proc/1234/', '/proc/sys/'], quando: 'Ferramentas como free, ps e top leem daqui.', tipo: 'virtual' },
  { caminho: 'sys', nivel: 1, o: 'O hardware visto pelo kernel, organizado por tipo. Alguns arquivos podem ser escritos para dar ordens ao kernel.', exemplos: ['/sys/class/net/', '/sys/class/block/sda/device/rescan'], quando: 'Rescan de disco, ajustes de hardware.', tipo: 'virtual' },
  { caminho: 'run', nivel: 1, o: 'Informações dos serviços que valem só até o reboot: PIDs, sockets. Fica na memória.', exemplos: ['/run/sshd.pid', '/run/systemd/'], quando: 'Raramente à mão.', tipo: 'memória' },
]

const TIPO = { disco: 'no disco', virtual: 'criado pelo kernel, não ocupa disco', memória: 'na memória (tmpfs)', link: 'atalho' }

function MapaFhs() {
  const [i, setI] = useState(1)
  const d = DIRS[i]
  const caminhoCompleto = d.nivel === 0 ? '/' : d.nivel === 2 ? `/${DIRS.slice(0, i).reverse().find((x) => x.nivel === 1)!.caminho}/${d.caminho}` : `/${d.caminho}`
  return (
    <div className="vis mapa-fhs">
      <div className="fhs-arvore">
        {DIRS.map((x, k) => (
          <button key={x.caminho + k} className={`fhs-item t-${x.tipo === 'memória' ? 'memoria' : x.tipo} ${k === i ? 'ativo' : ''}`} style={{ paddingLeft: 10 + x.nivel * 18 }} onClick={() => setI(k)} onMouseEnter={() => setI(k)}>
            <span>{x.nivel ? '└ ' : ''}{x.caminho}{x.nivel ? '/' : ''}</span>
            {x.enche && <em title="pode encher o disco">●</em>}
          </button>
        ))}
      </div>
      <div className="fhs-ficha">
        <code className="fhs-caminho">{caminhoCompleto}</code>
        <span className={`fhs-tipo t-${d.tipo === 'memória' ? 'memoria' : d.tipo}`}>{TIPO[d.tipo]}</span>
        <p>{d.o}</p>
        {d.exemplos.length > 0 && (
          <>
            <div className="rotulo">exemplos</div>
            <ul>{d.exemplos.map((e) => <li key={e}><code>{e}</code></li>)}</ul>
          </>
        )}
        <div className="rotulo">quando você vem aqui</div>
        <p>{d.quando}</p>
        {d.enche && <p className="vis-nota alerta">Cresce com o uso: é aqui que o disco costuma encher.</p>}
      </div>
    </div>
  )
}

// ---------- por dentro de /proc, /sys e /dev ----------

const OLHAR = [
  { cmd: 'cat /proc/loadavg', saida: '0.42 0.38 0.31 2/214 18842', nota: 'A carga do sistema no último minuto, 5 e 15 minutos. O uptime e o top leem exatamente este arquivo.' },
  { cmd: 'grep -E "MemTotal|MemAvailable" /proc/meminfo', saida: 'MemTotal:        8045528 kB\nMemAvailable:    5873204 kB', nota: 'De onde o free -h tira os números. Nenhum desses arquivos existe no disco: o kernel gera o conteúdo na hora em que você lê.' },
  { cmd: 'cat /proc/1/comm', saida: 'systemd', nota: 'Cada processo tem uma pasta com o número dele. O processo 1 é o systemd.' },
  { cmd: 'ls /sys/class/net', saida: 'ens18  lo', nota: 'As placas de rede que o kernel conhece. É assim que ferramentas descobrem o nome das interfaces.' },
  { cmd: 'cat /sys/class/block/sda/size', saida: '83886080', nota: 'O tamanho do disco, em setores de 512 bytes: 40G. É este número que muda quando você faz o rescan de um disco que cresceu.' },
  { cmd: 'ls -l /dev/sda /dev/null', saida: 'brw-rw---- 1 root disk 8, 0 Dec 11 09:11 /dev/sda\ncrw-rw-rw- 1 root root 1, 3 Dec 11 09:11 /dev/null', nota: 'O b no começo quer dizer dispositivo de bloco (disco); o c, de caractere. O /dev/null é o "ralo": tudo o que é escrito nele some.' },
  { cmd: 'du -sh /proc', saida: 'du: cannot access \'/proc/18901/task/18901/fd/3\': No such file or directory\n0\t/proc', nota: 'Zero: o /proc não ocupa nada no disco. (E arquivos aparecem e somem enquanto o du lê, porque processos nascem e morrem.)' },
]

function PorDentro() {
  const [i, setI] = useState(0)
  const o = OLHAR[i]
  return (
    <div className="vis por-dentro">
      <div className="pd-cmds">
        {OLHAR.map((x, k) => (
          <button key={x.cmd} className={`lx-acao ${k === i ? 'ativo' : ''}`} onClick={() => setI(k)}><span className="lx-prompt">$</span><code>{x.cmd}</code></button>
        ))}
      </div>
      <div className="lx-console">
        <div className="ultimo">
          <div className="inv-cmd"><span>$</span> {o.cmd}</div>
          <pre>{o.saida}</pre>
          <p>{o.nota}</p>
        </div>
      </div>
    </div>
  )
}

// ---------- terminal ----------

const pratica: Aula['pratica'] = {
  abertura: 'Explore a árvore do garagem-01.',
  prompt: 'marina@garagem-01:~$ ',
  tarefas: [
    { texto: 'Liste a raiz', comando: 'ls /', combina: /^ls\s+(-\w+\s+)?\/$/ },
    { texto: 'Veja o nome da máquina, guardado em /etc', comando: 'cat /etc/hostname', combina: /cat\s+\/etc\/hostname/ },
    { texto: 'Veja os logs disponíveis', comando: 'ls /var/log', combina: /ls\s+(-\w+\s+)?\/var\/log/ },
    { texto: 'Descubra para onde /bin aponta', comando: 'ls -ld /bin', combina: /(ls\s+-\w*l\w*\s+\/bin|readlink)/ },
    { texto: 'Leia a carga do sistema direto do kernel', comando: 'cat /proc/loadavg', combina: /\/proc\/loadavg/ },
    { texto: 'Veja quanto ocupam as pastas do /var', comando: 'sudo du -sh /var/*', combina: /du\s+.*\/var/ },
  ],
  executar(linha) {
    const l = linha.replace(/^sudo\s+/, '')
    if (/^ls\s+(-\w+\s+)?\/$/.test(l)) return { saida: 'bin   dev  home  lib64  media  opt   root  sbin  sys  usr\nboot  etc  lib   lost+found  mnt    proc  run   srv   tmp  var' }
    if (/cat\s+\/etc\/hostname/.test(l)) return { saida: 'garagem-01' }
    if (/ls\s+(-\w+\s+)?\/var\/log\/?$/.test(l)) return { saida: 'alternatives.log  apt  auth.log  btmp  dpkg.log  journal  lastlog  nginx  private  syslog  wtmp' }
    if (/ls\s+-\w*l\w*\s+\/bin/.test(l)) return { saida: 'lrwxrwxrwx 1 root root 7 Jun 10  2023 /bin -> usr/bin' }
    if (/readlink\s+(-f\s+)?\/bin/.test(l)) return { saida: '/usr/bin' }
    if (/\/proc\/loadavg/.test(l)) return { saida: '0.42 0.38 0.31 2/214 18842' }
    if (/\/proc\/meminfo/.test(l)) return { saida: 'MemTotal:        8045528 kB\nMemFree:         3421880 kB\nMemAvailable:    5873204 kB' }
    if (/du\s+.*\/var/.test(l)) return { saida: '4.0K\t/var/backups\n312M\t/var/cache\n1.9G\t/var/lib\n4.0K\t/var/local\n0\t/var/lock\n1.2G\t/var/log\n4.0K\t/var/mail\n4.0K\t/var/opt\n0\t/var/run\n36K\t/var/spool\n12K\t/var/tmp\n8.0K\t/var/www' }
    if (/^ls\s+(-\w+\s+)?\/etc\/?$/.test(l)) return { saida: '(mais de 150 itens: adduser.conf  apt  bash.bashrc  cron.d  default  fstab  group  hostname  hosts  network  nginx  passwd  shadow  ssh  sudoers  systemd …)' }
    if (/^ls\s+(-\w+\s+)?\/home\/?$/.test(l)) return { saida: 'marina  rafael' }
    if (/^ls\s+(-\w+\s+)?\/dev\/sd/.test(l)) return { saida: '/dev/sda  /dev/sda1  /dev/sda2  /dev/sda3' }
    if (/^df\s+-h\s+\/tmp/.test(l)) return { saida: 'Filesystem      Size  Used Avail Use% Mounted on\ntmpfs           3.9G  4.0K  3.9G   1% /tmp' }
    if (/^pwd$/.test(l)) return { saida: '/home/marina' }
    return { saida: `${linha.split(' ')[0]}: este terminal de prática só conhece os comandos da aula. Tente uma das tarefas ao lado.` }
  },
}

export const aulaFhs: Aula = {
  id: 'fhs',
  numero: 4,
  titulo: 'Estrutura de diretórios (FHS)',
  resumo: 'Por que tudo começa em "/", o que mora em cada pasta e quais delas nem existem no disco.',
  aprende: ['a árvore única', '/etc, /var, /home, /usr', '/dev, /proc e /sys', 'onde o disco costuma encher', 'a fusão do /usr'],
  minutos: 9,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M5 4v16M5 8h6M5 14h6M11 8h8M11 14h8M11 20h8M11 14v6" /></svg>
  ),
  antes: ['distros'],
  secoes: [
    { id: 'mapa', titulo: 'O mapa da árvore', conteudo: (<><p>No Windows cada disco tem uma letra. No Linux existe uma <b>árvore só</b>, que começa em <code>/</code>, e cada pasta tem uma função definida por um padrão chamado FHS. Saber o que mora onde é metade de qualquer investigação. Passe o mouse em cada pasta; o ponto vermelho marca as que costumam encher o disco.</p><MapaFhs /></>) },
    {
      id: 'onde', titulo: 'Onde fica?',
      conteudo: (
        <>
          <p>Um chamado raramente diz em que pasta procurar. Para cada coisa, diga onde ela mora:</p>
          <Classificar
            instrucao="Em que pasta você procuraria?"
            grupos={[
              { id: 'etc', nome: '/etc', cor: '#FF6B1A' },
              { id: 'var', nome: '/var', cor: '#F0453A' },
              { id: 'home', nome: '/home', cor: '#5FC48A' },
              { id: 'usr', nome: '/usr', cor: '#7DA3C8' },
              { id: 'dev', nome: '/dev', cor: '#F2C14E' },
              { id: 'proc', nome: '/proc', cor: '#E0457B' },
              { id: 'boot', nome: '/boot', cor: '#8A9097' },
            ]}
            itens={[
              { texto: 'a configuração do nginx', grupo: 'etc', explica: '/etc/nginx/nginx.conf. Configuração sempre em /etc.' },
              { texto: 'o log de acesso do nginx', grupo: 'var', explica: '/var/log/nginx/access.log. Logs mudam o tempo todo: /var.' },
              { texto: 'a chave SSH da marina', grupo: 'home', explica: '/home/marina/.ssh/. Tudo o que é pessoal fica na pasta do usuário.' },
              { texto: 'o programa ls', grupo: 'usr', explica: '/usr/bin/ls. Programas instalados ficam em /usr.' },
              { texto: 'o segundo disco da máquina', grupo: 'dev', explica: '/dev/sdb. Dispositivos aparecem como arquivos em /dev.' },
              { texto: 'a memória livre agora', grupo: 'proc', explica: '/proc/meminfo, gerado pelo kernel na hora em que é lido.' },
              { texto: 'o kernel que vai subir no próximo boot', grupo: 'boot', explica: '/boot/vmlinuz-… junto com o initramfs e o GRUB.' },
              { texto: 'os arquivos do banco MySQL', grupo: 'var', explica: '/var/lib/mysql. Estado de programas fica em /var/lib.' },
            ]}
          />
        </>
      ),
    },
    { id: 'virtual', titulo: '/proc, /sys e /dev', conteudo: (<><p>Três pastas da árvore não estão em disco nenhum: o kernel inventa o conteúdo na hora em que você lê. São a forma de os programas conversarem com o kernel usando só ler e escrever arquivos. Clique nos comandos:</p><PorDentro /></>) },
  ],
  pratica,
  diferencas: [
    ['Log principal do sistema', '/var/log/syslog', '/var/log/messages'],
    ['Log de login e sudo', '/var/log/auth.log', '/var/log/secure'],
    ['Configuração do Apache', '/etc/apache2/', '/etc/httpd/'],
    ['Site padrão do nginx', '/var/www/html', '/usr/share/nginx/html'],
    ['Configuração de rede', '/etc/network/interfaces ou /etc/netplan/', '/etc/NetworkManager/system-connections/'],
    ['/tmp na memória (tmpfs)', 'sim, a partir do Debian 13', 'não, fica no disco'],
  ],
  investigacoes: [
    {
      titulo: 'Onde está o log do sistema?',
      sintoma: 'A API da empresa parou de responder. Ela roda como serviço acme-api nesse servidor. Pode ver o log?',
      quem: 'time de desenvolvimento',
      etapas: [
        {
          pergunta: 'Onde você procura primeiro?',
          opcoes: [
            { cmd: 'ls /var/log', saida: 'apt  auth.log  dpkg.log  journal  nginx  syslog', nota: 'Não há pasta da acme-api. Muitos serviços modernos não escrevem arquivo de log: mandam tudo para o journal do systemd.', certa: true },
            { cmd: 'ls /etc/acme-api', saida: 'config.yaml', nota: 'Aqui fica a configuração, não o log. Pode ser útil depois.' },
            { cmd: 'ls /home', saida: 'marina  rafael', nota: 'Pastas pessoais. Um serviço não deveria escrever log aqui.' },
          ],
        },
        {
          pergunta: 'Sem arquivo em /var/log. Onde mais?',
          opcoes: [
            { cmd: 'journalctl -u acme-api -n 20', saida: 'Dec 11 09:40:12 api-01 acme-api[2210]: starting on :8080\nDec 11 09:40:12 api-01 acme-api[2210]: error: open /var/lib/acme/cache/index: permission denied\nDec 11 09:40:12 api-01 systemd[1]: acme-api.service: Main process exited, code=exited, status=1/FAILURE', nota: 'Achou: o serviço não consegue abrir um arquivo em /var/lib/acme. Problema de permissão no estado do programa.', certa: true },
            { cmd: 'cat /proc/loadavg', saida: '0.02 0.05 0.04 1/180 2290', nota: 'A máquina está tranquila. O problema não é carga.' },
          ],
        },
        {
          pergunta: 'O erro aponta para /var/lib/acme/cache. O que conferir?',
          opcoes: [
            { cmd: 'ls -ld /var/lib/acme/cache', saida: 'drwxr-x--- 2 root root 4096 Dec 11 09:31 /var/lib/acme/cache', nota: 'A pasta é do root, e o serviço roda com o usuário acme. Alguém recriou a pasta como root às 9h31.', certa: true },
            { cmd: 'sudo rm -rf /var/lib/acme', saida: '', nota: 'Apagaria todo o estado do programa. Nunca resolva um problema de permissão apagando dados.' },
          ],
        },
      ],
      causa: 'A pasta de cache da API, em /var/lib/acme, foi recriada pelo root e o serviço, que roda como acme, perdeu a permissão de escrita. O log não estava em /var/log, e sim no journal.',
      solucao: ['journalctl -u acme-api -n 50', 'ls -ld /var/lib/acme/cache', 'sudo chown -R acme:acme /var/lib/acme/cache', 'sudo systemctl restart acme-api'],
    },
  ],
  cola: [
    ['ls /', 'a raiz'],
    ['ls -ld /bin', 'ver para onde um atalho aponta'],
    ['ls /var/log', 'os logs em arquivo'],
    ['journalctl -u <serviço>', 'o log de um serviço no journal'],
    ['sudo du -sh /var/*', 'quanto cada pasta de /var ocupa'],
    ['cat /proc/meminfo · cat /proc/loadavg', 'memória e carga direto do kernel'],
    ['ls /sys/class/net', 'placas de rede'],
    ['man hier', 'o manual da hierarquia de diretórios'],
  ],
  quiz: [
    { texto: 'Você precisa mudar a porta do SSH. Em que pasta está o arquivo?', opcoes: ['/var', '/etc', '/usr', '/home'], certa: 1, explica: 'Configuração fica em /etc: /etc/ssh/sshd_config.' },
    { texto: 'O disco encheu. Qual pasta você olha primeiro?', opcoes: ['/etc', '/usr', '/var', '/boot'], certa: 2, explica: 'Logs, bancos e caches crescem em /var. As outras quase não mudam sozinhas.' },
    { texto: 'Por que o du diz que o /proc ocupa 0?', opcoes: ['Está vazio', 'É gerado pelo kernel na hora e não existe no disco', 'Ele está em outra partição', 'Faltou sudo'], certa: 1, explica: '/proc, /sys e /dev são criados pelo kernel. Ler um arquivo deles é fazer uma pergunta ao kernel.' },
    { texto: 'Onde colocar um script próprio para que as atualizações do sistema não mexam nele?', opcoes: ['/usr/bin', '/usr/local/bin', '/tmp', '/proc'], certa: 1, explica: '/usr/bin é do gerenciador de pacotes. /usr/local é do administrador.' },
  ],
}
