import { useState } from 'react'
import { praticaRede } from './praticaShell'
import type { Aula } from './tipos'

// ---------- o mesmo IP fixo em três formatos ----------

const FORMATOS = [
  {
    id: 'nmcli', nome: 'NetworkManager (Rocky, Ubuntu desktop)',
    linhas: [
      { l: 'sudo nmcli con mod enp0s3 \\', t: 'Modifica o perfil de conexão "enp0s3". No NetworkManager, a configuração mora em perfis, não nas interfaces.' },
      { l: '  ipv4.method manual \\', t: 'manual = IP fixo. auto = pegar por DHCP.' },
      { l: '  ipv4.addresses 10.0.10.20/24 \\', t: 'O IP e o prefixo, juntos.' },
      { l: '  ipv4.gateway 10.0.10.1 \\', t: 'O gateway precisa estar dentro da rede do IP, senão a rota default não tem por onde sair.' },
      { l: '  ipv4.dns "10.0.10.2 1.1.1.1"', t: 'Os servidores de DNS. O NetworkManager escreve o /etc/resolv.conf por você.' },
      { l: 'sudo nmcli con up enp0s3', t: 'Aplica: reativa a conexão com os dados novos. Feito por SSH, a sessão pode cair se algo estiver errado.' },
    ],
  },
  {
    id: 'netplan', nome: 'netplan (Ubuntu servidor)',
    linhas: [
      { l: '# /etc/netplan/50-cloud-init.yaml', t: 'Um arquivo YAML: a indentação (com espaços, nunca tab) faz parte da sintaxe.' },
      { l: 'network:', t: '' },
      { l: '  ethernets:', t: '' },
      { l: '    enp0s3:', t: 'O nome da interface.' },
      { l: '      dhcp4: false', t: 'Sem DHCP.' },
      { l: '      addresses: [10.0.10.20/24]', t: 'O IP e o prefixo.' },
      { l: '      routes: [{to: default, via: 10.0.10.1}]', t: 'O gateway, como rota default.' },
      { l: '      nameservers: {addresses: [10.0.10.2, 1.1.1.1]}', t: 'DNS.' },
      { l: 'sudo netplan try', t: 'Aplica e espera você confirmar com Enter. Se não confirmar em 120 segundos (porque perdeu o acesso), desfaz sozinho.' },
    ],
  },
  {
    id: 'interfaces', nome: 'ifupdown (Debian servidor)',
    linhas: [
      { l: '# /etc/network/interfaces', t: 'O formato clássico do Debian.' },
      { l: 'auto enp0s3', t: 'Sobe a interface no boot.' },
      { l: 'iface enp0s3 inet static', t: 'static = IP fixo; dhcp = automático.' },
      { l: '    address 10.0.10.20/24', t: '' },
      { l: '    gateway 10.0.10.1', t: '' },
      { l: '    dns-nameservers 10.0.10.2 1.1.1.1', t: 'Só funciona com o pacote resolvconf; sem ele, edite o /etc/resolv.conf.' },
      { l: 'sudo ifdown enp0s3 && sudo ifup enp0s3', t: 'Aplica. Rodar isso por SSH na própria interface do SSH derruba a sessão no meio: use a console ou um único comando encadeado.' },
    ],
  },
]

function Formatos() {
  const [f, setF] = useState(FORMATOS[0])
  const [i, setI] = useState(3)
  const linha = f.linhas[Math.min(i, f.linhas.length - 1)]
  return (
    <div className="vis formatos-rede">
      <div className="cam-exemplos">{FORMATOS.map((x) => <button key={x.id} className={f.id === x.id ? 'ativo' : ''} onClick={() => { setF(x); setI(2) }}>{x.nome}</button>)}</div>
      <div className="ua-grade">
        <pre className="ua-arquivo">{f.linhas.map((x, k) => <button key={k} className={k === Math.min(i, f.linhas.length - 1) ? 'ativa' : ''} onClick={() => setI(k)} onMouseEnter={() => setI(k)}>{x.l}</button>)}</pre>
        <div className="ua-lado"><code>{linha.l.trim()}</code><p>{linha.t || 'Estrutura do arquivo.'}</p></div>
      </div>
      <p className="vis-nota">Os três fazem a mesma coisa: IP 10.0.10.20/24, gateway 10.0.10.1, DNS 10.0.10.2. Cada distribuição tem seu jeito preferido; descubra qual com <code>systemctl is-active NetworkManager</code> e olhando se existe <code>/etc/netplan</code>.</p>
    </div>
  )
}

// ---------- não se trancar do lado de fora ----------

function Trancar() {
  const [gw, setGw] = useState('10.0.20.1')
  const [como, setComo] = useState<'apply' | 'try' | 'console'>('apply')
  const [res, setRes] = useState<{ ok: boolean; texto: string }>()
  const certo = gw === '10.0.10.1'
  const aplicar = () => {
    if (certo) setRes({ ok: true, texto: 'Tudo certo: o servidor ganhou o IP novo, a rota default funciona e você continua conectado (pelo IP novo).' })
    else if (como === 'try') setRes({ ok: true, texto: 'O gateway 10.0.20.1 não está na rede 10.0.10.0/24: a rota default sumiu. Você perdeu o acesso, não confirmou, e depois de 120 segundos o netplan try desfez tudo sozinho. Ufa.' })
    else if (como === 'console') setRes({ ok: true, texto: 'Pela console da VM (ou o iDRAC/iLO), perder a rede não importa: você continua lá, vê o erro e corrige o gateway.' })
    else setRes({ ok: false, texto: 'O gateway 10.0.20.1 não está na rede do IP. A rota default sumiu, a sessão SSH travou e o servidor ficou isolado. Agora só pela console, ou pedindo para alguém do datacenter.' })
  }
  return (
    <div className="vis trancar">
      <div className="tc-linha">
        <label>gateway <select value={gw} onChange={(e) => { setGw(e.target.value); setRes(undefined) }}><option>10.0.10.1</option><option>10.0.20.1</option></select></label>
        <div className="cam-exemplos">
          {[['apply', 'por SSH, aplicando direto'], ['try', 'por SSH, com netplan try'], ['console', 'pela console da VM']].map(([k, n]) => <button key={k} className={como === k ? 'ativo' : ''} onClick={() => { setComo(k as typeof como); setRes(undefined) }}>{n}</button>)}
        </div>
        <button className="botao principal pequeno" onClick={aplicar}>Aplicar IP 10.0.10.20/24</button>
      </div>
      {res && <p className={`lab-evento ${res.ok ? '' : 'ruim'}`}>{res.texto}</p>}
      <p className="vis-nota">Mudando a rede por SSH: tenha uma console aberta, use o <code>netplan try</code> quando existir, ou agende o desfazer antes: <code>sudo shutdown -r +5</code>, e cancele com <code>shutdown -c</code> se tudo der certo.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaRede({
  abertura: 'O servidor novo de banco (Rocky) veio com IP por DHCP. Ele precisa de IP fixo: 10.0.2.50/24, gateway 10.0.2.2, DNS 10.0.2.3.',
  host: 'db-03',
  familia: 'rocky',
  interfaces: [{ nome: 'enp0s3', ip: '10.0.2.117/24', mac: '08:00:27:9a:11:c0' }],
  gateway: '10.0.2.2',
  mundo: { '10.0.2.3': { nome: 'dns-interno', ms: 0.5, dns: true, portas: [53] } },
  zonas: { 'db-03.acme.local': { A: ['10.0.2.50'] } },
  tarefas: [
    { texto: 'Veja o estado das interfaces no NetworkManager', comando: 'nmcli device status', combina: /^nmcli\s+(d|dev|device)(\s+status)?$/ },
    { texto: 'Liste os perfis de conexão', comando: 'nmcli con show', combina: /^nmcli\s+(c|con|connection)(\s+show)?$/ },
    { texto: 'Configure o IP fixo no perfil enp0s3', comando: 'sudo nmcli con mod enp0s3 ipv4.method manual ipv4.addresses 10.0.2.50/24 ipv4.gateway 10.0.2.2 ipv4.dns 10.0.2.3', combina: /^sudo\s+nmcli\s+(c|con|connection)\s+(mod|modify)\s+enp0s3\s+.*ipv4\.addresses\s+10\.0\.2\.50\/24/ },
    { texto: 'Aplique a conexão', comando: 'sudo nmcli con up enp0s3', combina: /^sudo\s+nmcli\s+(c|con|connection)\s+up\s+enp0s3/ },
    { texto: 'Confira o IP e a rota', comando: 'ip -br a; ip route', combina: /^ip\s+/ },
    { texto: 'Teste o DNS novo', comando: 'cat /etc/resolv.conf; ping -c 2 10.0.2.3', combina: /resolv\.conf|ping\s+.*10\.0\.2\.3|dig\s+/ },
  ],
})

export const aulaConfigurarRede: Aula = {
  id: 'configurar-rede',
  numero: 2,
  titulo: 'Configurar a rede',
  resumo: 'Dar IP fixo, trocar DNS e gateway, e fazer isso sem perder o acesso no meio.',
  aprende: ['NetworkManager e nmcli', 'netplan no Ubuntu', '/etc/network/interfaces no Debian', 'IP fixo x DHCP', 'testar antes de aplicar'],
  minutos: 10,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 6h10M4 12h16M4 18h7" /><circle cx="17" cy="6" r="2.2" /><circle cx="14" cy="18" r="2.2" /></svg>
  ),
  antes: ['redes'],
  secoes: [
    { id: 'formatos', titulo: 'O mesmo IP, três jeitos', conteudo: (<><p>Cada família de distribuição guarda a configuração de rede num lugar diferente. A mesma configuração, nos três formatos que você mais vai encontrar:</p><Formatos /></>) },
    { id: 'trancar', titulo: 'Sem se trancar do lado de fora', conteudo: (<><p>Mudar a rede de um servidor remoto é mexer no galho em que você está sentado. Escolha o gateway e o jeito de aplicar:</p><Trancar /></>) },
    {
      id: 'fixo', titulo: 'IP fixo ou DHCP?',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><b>Servidores</b></td><td>IP fixo (ou reserva no DHCP): outras máquinas, DNS e firewall dependem dele</td></tr>
            <tr><td><b>Desktops e notebooks</b></td><td>DHCP: muda de rede, pega o que tiver</td></tr>
            <tr><td><b>Nuvem (AWS, GCP, Azure)</b></td><td>DHCP, sempre: o IP fixo é configurado no painel do provedor, não dentro da VM</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Quem cuida da rede no servidor', 'ifupdown (/etc/network/interfaces) ou systemd-networkd', 'NetworkManager (nmcli)'],
    ['Ubuntu servidor', 'netplan (/etc/netplan/*.yaml)', '—'],
    ['Arquivos de perfil', '—', '/etc/NetworkManager/system-connections/*.nmconnection'],
    ['Editor amigável no terminal', 'nmtui (se usar NetworkManager)', 'nmtui'],
  ],
  investigacoes: [
    {
      titulo: 'Depois do IP fixo, sem internet',
      sintoma: 'Coloquei IP fixo no servidor novo. Consigo acessar ele pela rede interna, mas ele não chega em nada fora: nem atualizar pacotes.',
      quem: 'Rafael, estagiário',
      etapas: [
        {
          pergunta: 'Para onde ele manda o que não é da rede local?',
          opcoes: [
            { cmd: 'ip route', saida: '10.0.10.0/24 dev enp0s3 proto kernel scope link src 10.0.10.20 metric 100', nota: 'Não há linha default: o servidor não sabe sair da própria rede.', certa: true },
            { cmd: 'ping -c 2 8.8.8.8', saida: 'ping: connect: Network is unreachable', nota: '"Network is unreachable" é exatamente isso: nenhuma rota serve para esse destino.' },
          ],
        },
        {
          pergunta: 'O que foi configurado de gateway?',
          opcoes: [
            { cmd: 'nmcli con show enp0s3 | grep ipv4', saida: 'ipv4.method:     manual\nipv4.addresses:  10.0.10.20/24\nipv4.gateway:    10.0.1.1', nota: 'O gateway 10.0.1.1 está fora da rede 10.0.10.0/24. O NetworkManager não consegue criar uma rota para um gateway inalcançável.', certa: true },
          ],
        },
        {
          pergunta: 'A correção:',
          opcoes: [
            { cmd: 'sudo nmcli con mod enp0s3 ipv4.gateway 10.0.10.1 && sudo nmcli con up enp0s3', saida: 'Connection successfully activated', nota: 'Com o gateway certo, a rota default volta e o servidor sai da rede.', certa: true },
          ],
        },
      ],
      causa: 'O gateway foi digitado errado (10.0.1.1 em vez de 10.0.10.1). Como ele não pertencia à rede do servidor, a rota default não foi criada.',
      solucao: ['sudo nmcli con mod enp0s3 ipv4.gateway 10.0.10.1', 'sudo nmcli con up enp0s3', 'ip route   # default via 10.0.10.1'],
    },
  ],
  cola: [
    ['nmcli device status', 'interfaces e perfis ativos'],
    ['nmcli con show nome', 'detalhes de um perfil'],
    ['sudo nmcli con mod nome ipv4.method manual ipv4.addresses IP/24 ipv4.gateway GW ipv4.dns DNS', 'IP fixo'],
    ['sudo nmcli con up nome', 'aplicar'],
    ['sudo netplan try', 'aplicar com volta automática (Ubuntu)'],
    ['sudo hostnamectl set-hostname nome', 'trocar o nome da máquina'],
  ],
  quiz: [
    { texto: 'Configurou IP fixo e o servidor não sai da rede local. O que olhar primeiro?', opcoes: ['O DNS', 'ip route: existe a rota default?', 'O firewall', 'O hostname'], certa: 1, explica: 'Sem rota default (gateway), nada fora da rede local é alcançável.' },
    { texto: 'Por que o netplan try é mais seguro que o netplan apply?', opcoes: ['É mais rápido', 'Desfaz sozinho se você não confirmar', 'Não precisa de sudo', 'Testa o DNS'], certa: 1, explica: 'Se a configuração nova derrubar o seu acesso, ela é revertida em 120 segundos.' },
    { texto: 'No Rocky, qual ferramenta configura a rede por padrão?', opcoes: ['netplan', 'ifupdown', 'NetworkManager (nmcli)', 'dhclient'], certa: 2, explica: 'O Rocky (e o RHEL) usa o NetworkManager também em servidores.' },
    { texto: 'Numa VM da AWS, como dar um IP fixo?', opcoes: ['nmcli com ipv4.method manual', 'No painel do provedor; dentro da VM continua DHCP', 'Editando o resolv.conf', 'Não é possível'], certa: 1, explica: 'Na nuvem, a rede é controlada pelo provedor. Mexer dentro da VM costuma derrubar o acesso.' },
  ],
}
