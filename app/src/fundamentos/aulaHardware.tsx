import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaSistema } from './praticaShell'
import type { Aula } from './tipos'

// ---------- a máquina por dentro ----------

const PECAS = [
  { id: 'cpu', nome: 'CPU', x: 12, y: 14, w: 30, h: 26, cmd: 'lscpu', saida: 'Architecture:            x86_64\nCPU(s):                  4\nModel name:              Intel(R) Xeon(R) Gold 6248R CPU @ 3.00GHz\nThread(s) per core:      1\nCore(s) per socket:      4\nVirtualization:          VT-x\nHypervisor vendor:       VMware', nota: 'Quantos núcleos, que modelo e se é uma máquina virtual (Hypervisor vendor). nproc mostra só o número.' },
  { id: 'ram', nome: 'RAM', x: 48, y: 14, w: 40, h: 12, cmd: 'lsmem', saida: 'RANGE                                  SIZE  STATE REMOVABLE BLOCK\n0x0000000000000000-0x00000000bfffffff    3G online       yes  0-23\n0x0000000100000000-0x000000013fffffff    1G online       yes 32-39\n\nTotal online memory:       4G', nota: 'Os pentes de memória como o kernel vê. Para o uso, free -h; para modelo e slots físicos, sudo dmidecode -t memory.' },
  { id: 'disco', nome: 'discos', x: 48, y: 32, w: 40, h: 14, cmd: 'lsblk', saida: 'NAME   MAJ:MIN RM  SIZE RO TYPE MOUNTPOINTS\nsda      8:0    0   40G  0 disk\n├─sda1   8:1    0  953M  0 part /boot\n├─sda2   8:2    0   38G  0 part /\n└─sda3   8:3    0  976M  0 part [SWAP]', nota: 'Discos e partições em árvore. O módulo de armazenamento inteiro parte daqui.' },
  { id: 'pci', nome: 'placas PCI', x: 12, y: 48, w: 46, h: 14, cmd: 'lspci -k', saida: '00:03.0 Ethernet controller: Intel Corporation 82540EM Gigabit Ethernet\n\tKernel driver in use: e1000\n\tKernel modules: e1000\n00:0d.0 SATA controller: Intel Corporation 82801HM/HEM SATA Controller [AHCI mode]\n\tKernel driver in use: ahci', nota: 'Rede, controladora de disco, vídeo. O -k mostra qual driver (módulo do kernel) está cuidando de cada placa: é a primeira coisa a olhar quando um hardware "não funciona".' },
  { id: 'usb', nome: 'USB', x: 64, y: 52, w: 24, h: 10, cmd: 'lsusb', saida: 'Bus 001 Device 001: ID 1d6b:0002 Linux Foundation 2.0 root hub\nBus 001 Device 003: ID 0781:5583 SanDisk Corp. Ultra Fit', nota: 'O que está espetado nas portas USB, com o código do fabricante e do produto.' },
]

function Maquina() {
  const [sel, setSel] = useState(PECAS[3])
  return (
    <div className="vis maquina">
      <div className="mq-grade">
        <svg viewBox="0 0 100 72" className="mq-placa" role="img" aria-label="Placa-mãe com as peças clicáveis">
          <rect x="2" y="4" width="96" height="64" rx="3" className="mq-fundo" />
          {[18, 30, 42, 54].map((y) => <path key={y} d={`M4 ${y}h92`} className="mq-trilha" />)}
          {PECAS.map((p) => (
            <g key={p.id} className={`mq-peca ${sel.id === p.id ? 'ativa' : ''}`} onClick={() => setSel(p)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSel(p)}>
              <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="1.6" />
              <text x={p.x + p.w / 2} y={p.y + p.h / 2 + 1.4} textAnchor="middle">{p.nome}</text>
            </g>
          ))}
        </svg>
        <div>
          <pre className="tela-mini">{`$ ${sel.cmd}\n${sel.saida}`}</pre>
          <p className="lab-evento">{sel.nota}</p>
        </div>
      </div>
    </div>
  )
}

// ---------- o hardware chegando ----------

const EVENTOS = [
  {
    id: 'pendrive', nome: 'Espetar um pendrive',
    dmesg: ['usb 1-1: new high-speed USB device number 3 using ehci-pci', 'usb 1-1: New USB device found, idVendor=0781, idProduct=5583', 'usb-storage 1-1:1.0: USB Mass Storage device detected', 'scsi 2:0:0:0: Direct-Access     SanDisk  Ultra Fit        1.00 PQ: 0 ANSI: 6', 'sd 2:0:0:0: [sdb] 60088320 512-byte logical blocks: (30.8 GB/28.7 GiB)', ' sdb: sdb1'],
    udev: 'O udev viu o evento e criou /dev/sdb e /dev/sdb1, e os links em /dev/disk/by-id/ e by-uuid/.',
  },
  {
    id: 'disco', nome: 'Adicionar um disco na VM',
    dmesg: ['scsi 0:0:1:0: Direct-Access     VMware   Virtual disk     2.0  PQ: 0 ANSI: 6', 'sd 0:0:1:0: [sdb] 209715200 512-byte logical blocks: (107 GB/100 GiB)', 'sd 0:0:1:0: [sdb] Attached SCSI disk'],
    udev: 'Disco novo, sem partições: aparece como /dev/sdb no lsblk, pronto para particionar.',
  },
  {
    id: 'cabo', nome: 'Ligar o cabo de rede',
    dmesg: ['e1000: enp0s8 NIC Link is Up 1000 Mbps Full Duplex, Flow Control: RX', 'IPv6: ADDRCONF(NETDEV_CHANGE): enp0s8: link becomes ready'],
    udev: 'Nada de dispositivo novo: a placa já existia, só mudou o estado do link. O NetworkManager (ou o networkd) percebe e pede um IP.',
  },
  {
    id: 'erro', nome: 'Um disco começando a falhar',
    dmesg: ['ata3.00: exception Emask 0x0 SAct 0x40000 SErr 0x0 action 0x0', 'ata3.00: failed command: READ FPDMA QUEUED', 'blk_update_request: I/O error, dev sdc, sector 18874368 op 0x0:(READ)', 'Buffer I/O error on dev sdc1, logical block 2359040, async page read'],
    udev: 'Erros de I/O repetidos são o disco pedindo para ser trocado. Confira com sudo smartctl -a /dev/sdc e prepare a troca antes que ele pare.',
  },
]

function Chegando() {
  const [ev, setEv] = useState<string>()
  const e = EVENTOS.find((x) => x.id === ev)
  return (
    <div className="vis chegando">
      <div className="cam-exemplos">{EVENTOS.map((x) => <button key={x.id} className={ev === x.id ? 'ativo' : ''} onClick={() => setEv(x.id)}>{x.nome}</button>)}</div>
      <pre className="tela-mini ch-dmesg">{`$ sudo dmesg -w\n${e ? e.dmesg.map((l, i) => `[${(48211.3 + i * 0.12).toFixed(6)}] ${l}`).join('\n') : '(esperando algo acontecer…)'}`}</pre>
      {e && <p className={`lab-evento ${e.id === 'erro' ? 'ruim' : ''}`}>{e.udev}</p>}
      <p className="vis-nota">O kernel avisa tudo o que acontece com o hardware no seu registro, que você lê com <code>dmesg</code> (ou <code>journalctl -k</code>). O <code>-w</code> fica esperando as mensagens novas, como um <code>tail -f</code>.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaSistema({
  abertura: 'Chegou uma placa de rede de 10 Gb no servidor de backup, mas ela não aparece no sistema.',
  host: 'backup-01',
  cpus: 4,
  pci: [
    { slot: '00:00.0', classe: 'Host bridge', nome: 'Intel Corporation 440FX - 82441FX PMC [Natoma] (rev 02)' },
    { slot: '00:03.0', classe: 'Ethernet controller', nome: 'Intel Corporation 82540EM Gigabit Ethernet Controller (rev 02)', driver: 'e1000', modulos: 'e1000' },
    { slot: '00:05.0', classe: 'Ethernet controller', nome: 'Intel Corporation 82599ES 10-Gigabit SFI/SFP+ Network Connection (rev 01)', modulos: 'ixgbe' },
    { slot: '00:0d.0', classe: 'SATA controller', nome: 'Intel Corporation 82801HM/HEM (ICH8M/ICH8M-E) SATA Controller [AHCI mode] (rev 02)', driver: 'ahci', modulos: 'ahci' },
  ],
  disponiveis: { ixgbe: { desc: 'Intel(R) 10 Gigabit PCI Express Network Driver', ao_carregar: { pci: '00:05.0', iface: 'ens5', dmesg: ['ixgbe: Intel(R) 10 Gigabit PCI Express Network Driver', 'ixgbe 0000:00:05.0: Intel(R) 10 Gigabit Network Connection', 'ixgbe 0000:00:05.0 ens5: renamed from eth1'] } } },
  arquivos: { '/etc/modprobe.d/blacklist-rede.conf': { c: '# desativado na migração de 2023\nblacklist ixgbe\n', dono: 'root' } },
  tarefas: [
    { texto: 'Veja as interfaces de rede que o sistema conhece', comando: 'ip link', combina: /^ip\s+(link|l|a|addr|-br)/ },
    { texto: 'Liste as placas PCI com o driver de cada uma', comando: 'lspci -k', combina: /^lspci\s+.*-\w*k/ },
    { texto: 'Confira se o módulo ixgbe está carregado', comando: 'lsmod | grep ixgbe', combina: /^lsmod\b/ },
    { texto: 'Procure quem bloqueou o módulo', comando: 'grep -r ixgbe /etc/modprobe.d', combina: /grep\s+.*ixgbe.*\/etc\/modprobe\.d|cat\s+\/etc\/modprobe\.d/ },
    { texto: 'Carregue o módulo na mão', comando: 'sudo modprobe ixgbe', combina: /^sudo\s+modprobe\s+ixgbe/ },
    { texto: 'Veja a placa nova no log do kernel e nas interfaces', comando: 'sudo dmesg | tail -3; ip link', combina: /dmesg|journalctl\s+-k|ip\s+(link|a)/ },
  ],
})

export const aulaHardware: Aula = {
  id: 'hardware',
  numero: 2,
  titulo: 'Hardware e módulos do kernel',
  resumo: 'Descobrir o que tem na máquina e como o kernel fala com cada peça.',
  aprende: ['lscpu, lsmem, lsblk, lspci e lsusb', 'dmesg: o hardware chegando', 'módulos: lsmod, modprobe, modinfo', 'blacklist e /etc/modprobe.d', 'udev e /dev'],
  minutos: 10,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="6" y="6" width="12" height="12" rx="1.5" /><rect x="9.5" y="9.5" width="5" height="5" rx="0.6" /><path d="M9 3v3M12 3v3M15 3v3M9 18v3M12 18v3M15 18v3M3 9h3M3 12h3M3 15h3M18 9h3M18 12h3M18 15h3" /></svg>
  ),
  antes: ['boot', 'processos'],
  secoes: [
    { id: 'pecas', titulo: 'O que tem nesta máquina', conteudo: (<><p>Antes de mexer num servidor, vale saber com o que você está lidando. Cada peça tem um comando que a descreve. Clique nas peças:</p><Maquina /></>) },
    { id: 'dmesg', titulo: 'O hardware chegando', conteudo: (<><p>Quando algo é conectado, o kernel detecta, carrega o driver e avisa. Em seguida, o <b>udev</b> cria os arquivos em <code>/dev</code>. Provoque alguns eventos:</p><Chegando /></>) },
    {
      id: 'modulos', titulo: 'Módulos: os drivers do Linux',
      conteudo: (
        <>
          <p>Os drivers do Linux são <b>módulos</b>: pedaços do kernel que entram e saem com ele rodando. Normalmente tudo é automático, mas às vezes você precisa intervir. Para cada situação:</p>
          <Classificar
            instrucao="Escolha o comando."
            grupos={[
              { id: 'lsmod', nome: 'lsmod', cor: '#7DA3C8' },
              { id: 'modprobe', nome: 'modprobe', cor: '#FF6B1A' },
              { id: 'modinfo', nome: 'modinfo', cor: '#5FC48A' },
              { id: 'blacklist', nome: 'blacklist em /etc/modprobe.d', cor: '#F0453A' },
            ]}
            itens={[
              { texto: 'O driver da placa de rede está carregado?', grupo: 'lsmod', explica: 'lsmod lista os módulos carregados; com grep, você confere um só.' },
              { texto: 'Carregar agora o driver de uma placa que não subiu', grupo: 'modprobe', explica: 'O modprobe também carrega as dependências do módulo. modprobe -r remove.' },
              { texto: 'Que versão e que parâmetros aceita este driver?', grupo: 'modinfo', explica: 'Mostra o arquivo .ko, a descrição, a licença e os parâmetros.' },
              { texto: 'Impedir que um driver problemático carregue sozinho no boot', grupo: 'blacklist', explica: 'Uma linha "blacklist nome" num arquivo de /etc/modprobe.d. Esquecida lá, ela vira mistério anos depois.' },
            ]}
          />
          <p className="vis-nota">Para um módulo carregar em todo boot: uma linha com o nome dele em <code>/etc/modules-load.d/nome.conf</code>.</p>
        </>
      ),
    },
    {
      id: 'sys', titulo: '/proc, /sys e /dev',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>/proc</code></td><td>o kernel mostrando processos e números internos como arquivos: <code>/proc/cpuinfo</code>, <code>/proc/meminfo</code>, <code>/proc/PID/</code></td></tr>
            <tr><td><code>/sys</code></td><td>a árvore de dispositivos e drivers. Dá para ler e, às vezes, mudar: <code>/sys/block/sda/queue/scheduler</code></td></tr>
            <tr><td><code>/dev</code></td><td>os dispositivos em si (<code>sda</code>, <code>ttyS0</code>, <code>null</code>), criados pelo udev</td></tr>
            <tr><td><code>/dev/disk/by-uuid/</code></td><td>nomes que não mudam: sda pode virar sdb no próximo boot, o UUID não</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Driver extra que não vem no kernel', 'pacotes firmware-* (repositório non-free-firmware)', 'pacotes kmod-* (repositório ELRepo)'],
    ['dmesg para usuário comum', 'bloqueado: use sudo', 'liberado'],
    ['Módulos do kernel atual', '/lib/modules/$(uname -r)/', '/lib/modules/$(uname -r)/'],
    ['Ferramenta de hardware detalhada', 'lshw (sudo apt install lshw)', 'lshw (sudo dnf install lshw)'],
  ],
  investigacoes: [
    {
      titulo: 'A placa nova não aparece',
      sintoma: 'Instalaram uma placa de rede de 10 Gb no servidor de backup, mas o ip link só mostra a placa antiga. O fornecedor jura que a placa é compatível.',
      quem: 'Bruno, infraestrutura',
      etapas: [
        {
          pergunta: 'O sistema enxerga a placa?',
          opcoes: [
            { cmd: 'lspci -k | grep -A3 10-Gigabit', saida: '00:05.0 Ethernet controller: Intel Corporation 82599ES 10-Gigabit SFI/SFP+ Network Connection\n\tSubsystem: Intel Corporation\n\tKernel modules: ixgbe', nota: 'A placa está no barramento, e o kernel sabe que o driver dela é o ixgbe. Mas falta a linha "Kernel driver in use": nenhum driver assumiu a placa.', certa: true },
            { cmd: 'ip link', saida: '1: lo: <LOOPBACK,UP,LOWER_UP> …\n2: enp0s3: <BROADCAST,MULTICAST,UP,LOWER_UP> …', nota: 'A interface só existe depois que o driver carrega. Precisamos olhar um nível abaixo.' },
          ],
        },
        {
          pergunta: 'Por que o ixgbe não carregou sozinho?',
          opcoes: [
            { cmd: 'grep -r ixgbe /etc/modprobe.d/', saida: '/etc/modprobe.d/blacklist-rede.conf:blacklist ixgbe', nota: 'Alguém bloqueou esse driver numa migração antiga. Com o blacklist, o kernel não carrega o módulo automaticamente.', certa: true },
          ],
        },
        {
          pergunta: 'Como resolver?',
          opcoes: [
            { cmd: 'sudo sed -i "s/^blacklist ixgbe/# blacklist ixgbe/" /etc/modprobe.d/blacklist-rede.conf && sudo modprobe ixgbe', saida: '', nota: 'Tira o bloqueio (para os próximos boots) e carrega agora. A interface ens5 aparece no ip link.', certa: true },
            { cmd: 'sudo modprobe ixgbe', saida: '', nota: 'Resolve agora, mas no próximo boot o blacklist vale de novo e a placa some.' },
          ],
        },
      ],
      causa: 'Um arquivo esquecido em /etc/modprobe.d impedia o driver ixgbe de carregar no boot. A placa estava instalada, mas sem driver.',
      solucao: ['comentar a linha blacklist ixgbe em /etc/modprobe.d/blacklist-rede.conf', 'sudo modprobe ixgbe', 'ip link   # a ens5 aparece'],
    },
  ],
  cola: [
    ['lscpu  ·  nproc', 'processador'],
    ['lsmem  ·  free -h', 'memória'],
    ['lsblk', 'discos e partições'],
    ['lspci -k', 'placas e o driver de cada uma'],
    ['lsusb', 'dispositivos USB'],
    ['sudo dmesg -w  ·  journalctl -k', 'mensagens do kernel'],
    ['lsmod  ·  modinfo nome', 'módulos carregados · detalhes'],
    ['sudo modprobe nome  ·  -r nome', 'carregar · remover módulo'],
  ],
  quiz: [
    { texto: 'Uma placa aparece no lspci, mas sem "Kernel driver in use". O que isso indica?', opcoes: ['A placa está queimada', 'Nenhum driver assumiu a placa', 'Falta reiniciar', 'É uma placa USB'], certa: 1, explica: 'O hardware é visto, mas nenhum módulo o controla. Veja lsmod, modprobe e blacklists.' },
    { texto: 'Onde ver as mensagens do kernel quando um disco é conectado?', opcoes: ['/var/log/auth.log', 'dmesg', 'lsmod', 'top'], certa: 1, explica: 'O kernel registra detecção de hardware, drivers e erros de I/O no dmesg.' },
    { texto: 'O que faz "blacklist ixgbe" num arquivo de /etc/modprobe.d?', opcoes: ['Remove o driver do disco', 'Impede o carregamento automático do módulo', 'Bloqueia a placa na BIOS', 'Desliga a rede'], certa: 1, explica: 'O módulo continua no disco e pode ser carregado na mão, mas não sobe sozinho.' },
    { texto: 'Por que preferir /dev/disk/by-uuid/ a /dev/sdb no fstab?', opcoes: ['É mais rápido', 'O nome sdb pode mudar entre boots; o UUID não', 'sdb não existe', 'Por segurança'], certa: 1, explica: 'A ordem de detecção dos discos pode mudar, trocando sda por sdb.' },
  ],
}
