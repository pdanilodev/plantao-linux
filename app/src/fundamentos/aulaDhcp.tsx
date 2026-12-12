import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaRede } from './praticaShell'
import type { Aula } from './tipos'

// ---------- DORA ----------

const MSGS = [
  { nome: 'DISCOVER', de: 'cliente', de_ip: '0.0.0.0', para_ip: '255.255.255.255', texto: 'Alguém aí é servidor DHCP? Meu MAC é 08:00:27:5b:20:e1.', nota: 'A máquina ainda não tem IP, então manda para todo mundo (broadcast), usando o endereço de origem 0.0.0.0.' },
  { nome: 'OFFER', de: 'servidor', de_ip: '10.0.2.3', para_ip: '255.255.255.255', texto: 'Posso te dar o 10.0.2.120/24, gateway 10.0.2.2, DNS 10.0.2.3, por 24 horas.', nota: 'O servidor reserva um endereço livre do seu intervalo e oferece, junto com gateway, DNS e o tempo de empréstimo (lease).' },
  { nome: 'REQUEST', de: 'cliente', de_ip: '0.0.0.0', para_ip: '255.255.255.255', texto: 'Aceito o 10.0.2.120 do servidor 10.0.2.3.', nota: 'Ainda em broadcast: se houver dois servidores, o que não foi escolhido fica sabendo e libera a oferta.' },
  { nome: 'ACK', de: 'servidor', de_ip: '10.0.2.3', para_ip: '255.255.255.255', texto: 'Confirmado. O 10.0.2.120 é seu até amanhã às 9h20.', nota: 'Só agora a máquina configura o IP. As quatro letras, Discover, Offer, Request, Ack, formam o DORA.' },
]

function Dora() {
  const [i, setI] = useState(-1)
  return (
    <div className="vis dora">
      <div className="do-palco">
        <div className="do-ponta"><b>cliente</b><span>{i >= 3 ? '10.0.2.120' : 'sem IP'}</span></div>
        <div className="do-meio">
          {MSGS.map((m, k) => (
            <div key={m.nome} className={`do-msg ${m.de} ${k <= i ? 'vista' : ''} ${k === i ? 'atual' : ''}`}>
              <span className="do-seta" />
              <b>{m.nome}</b>
              <small>{m.de_ip} → {m.para_ip}</small>
            </div>
          ))}
        </div>
        <div className="do-ponta"><b>servidor DHCP</b><span>10.0.2.3</span></div>
      </div>
      {i >= 0 && <p className="lab-evento"><b>“{MSGS[i].texto}”</b> {MSGS[i].nota}</p>}
      <div className="lab-eventos"><button className="botao pequeno" onClick={() => setI(-1)}>Recomeçar</button><button className="botao pequeno principal" disabled={i === MSGS.length - 1} onClick={() => setI(i + 1)}>{i < 0 ? 'Ligar a máquina →' : 'Próxima mensagem →'}</button></div>
    </div>
  )
}

// ---------- a vida de um lease ----------

function Lease() {
  const [h, setH] = useState(6)
  const fase = h < 12 ? 'ok' : h < 21 ? 'renova' : h < 24 ? 'rebind' : 'expira'
  return (
    <div className="vis lease">
      <div className="le-barra">
        <span className="le-faixa ok" style={{ width: '50%' }}>em uso</span>
        <span className="le-faixa renova" style={{ width: '37.5%' }}>renovando (T1)</span>
        <span className="le-faixa rebind" style={{ width: '12.5%' }}>T2</span>
        <i className="le-agora" style={{ left: `${Math.min(h, 24) / 24 * 100}%` }} />
      </div>
      <input type="range" min={0} max={26} value={h} onChange={(e) => setH(Number(e.target.value))} aria-label="Horas desde que pegou o IP" />
      <p className={`lab-evento ${fase === 'expira' ? 'ruim' : ''}`}>
        <b>{h}h depois de pegar o IP (lease de 24h):</b>{' '}
        {fase === 'ok' ? 'tudo tranquilo, o IP é da máquina.'
          : fase === 'renova' ? 'passou da metade: a máquina pede ao mesmo servidor para renovar. Se ele responder, o relógio volta a zero, e o IP continua o mesmo.'
          : fase === 'rebind' ? 'o servidor original não respondeu: agora a máquina pede em broadcast, a qualquer servidor DHCP.'
          : 'ninguém respondeu e o lease expirou: a máquina perde o IP. Se o servidor DHCP cair, as máquinas vão caindo aos poucos, conforme os leases vencem.'}
      </p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaRede({
  abertura: 'Ligaram uma segunda placa (enp0s8) no servidor de monitoramento, na rede de gerência. Ela precisa pegar IP por DHCP.',
  host: 'monit-01',
  interfaces: [{ nome: 'enp0s3', ip: '10.0.2.15/24', mac: '08:00:27:4e:66:a1' }, { nome: 'enp0s8', mac: '08:00:27:5b:20:e1' }],
  dhcp: { servidor: '10.0.9.1', oferece: '10.0.9.120/24', gw: '10.0.2.2', dns: ['10.0.2.3'], lease: 86400 },
  mundo: { '10.0.9.1': { nome: 'dhcp-gerencia', ms: 0.4 }, '10.0.2.3': { nome: 'dns-interno', ms: 0.5, dns: true, portas: [53] } },
  tarefas: [
    { texto: 'Veja as interfaces: a enp0s8 está sem IP', comando: 'ip -br a', combina: /^ip\s+(-br\s+)?(a|addr)/ },
    { texto: 'Peça um IP por DHCP, vendo as mensagens', comando: 'sudo dhclient -v enp0s8', combina: /^sudo\s+dhclient\s+.*enp0s8/ },
    { texto: 'Confira o IP novo', comando: 'ip -br a', combina: /^ip\s+(-br\s+)?(a|addr)/ },
    { texto: 'Leia o lease que o servidor entregou', comando: 'cat /var/lib/dhcp/dhclient.enp0s8.leases', combina: /^(cat|less|head|tail)\s+\/var\/lib\/dhcp\// },
    { texto: 'Veja o DNS que veio junto', comando: 'cat /etc/resolv.conf', combina: /resolv\.conf/ },
  ],
})

export const aulaDhcp: Aula = {
  id: 'dhcp',
  numero: 4,
  titulo: 'DHCP',
  resumo: 'Como uma máquina ganha IP sozinha ao entrar na rede, e o que acontece quando o servidor some.',
  aprende: ['as quatro mensagens: DORA', 'lease, renovação e expiração', 'dhclient e o arquivo de lease', 'reserva de IP por MAC', '169.254: sem servidor DHCP'],
  minutos: 9,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="9" width="6" height="6" rx="1" /><rect x="15" y="9" width="6" height="6" rx="1" /><path d="M9 10.5h6M15 13.5H9" /><path d="m13 8.5 2 2-2 2M11 11.5l-2 2 2 2" /></svg>
  ),
  antes: ['configurar-rede'],
  secoes: [
    { id: 'dora', titulo: 'Quatro mensagens', conteudo: (<><p>Uma máquina sem IP precisa conversar para conseguir um IP. O DHCP resolve isso em quatro mensagens. Ligue a máquina:</p><Dora /></>) },
    { id: 'lease', titulo: 'O IP é emprestado', conteudo: (<><p>O endereço vem com prazo: o <b>lease</b>. Arraste o tempo e veja o que a máquina faz em cada fase:</p><Lease /></>) },
    {
      id: 'fixo', titulo: 'Dinâmico, reserva ou fixo?',
      conteudo: (
        <Classificar
          instrucao="Como esta máquina deve pegar o IP?"
          grupos={[
            { id: 'dinamico', nome: 'DHCP dinâmico', cor: '#5FC48A' },
            { id: 'reserva', nome: 'reserva no DHCP (por MAC)', cor: '#F2C14E' },
            { id: 'fixo', nome: 'IP fixo na máquina', cor: '#FF6B1A' },
          ]}
          itens={[
            { texto: 'Notebooks da equipe', grupo: 'dinamico', explica: 'Qualquer IP livre serve.' },
            { texto: 'A impressora do andar, que todo mundo acessa pelo IP', grupo: 'reserva', explica: 'Ela continua pegando por DHCP, mas sempre o mesmo IP, amarrado ao MAC dela no servidor.' },
            { texto: 'O próprio servidor DHCP', grupo: 'fixo', explica: 'Ele não pode depender de si mesmo para ter IP.' },
            { texto: 'O servidor de DNS e o gateway', grupo: 'fixo', explica: 'São a base da rede: configurados na mão.' },
            { texto: 'Câmeras de segurança gravando num servidor', grupo: 'reserva', explica: 'IP previsível, administrado num lugar só.' },
          ]}
        />
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Cliente DHCP', 'dhclient (ifupdown) ou systemd-networkd', 'o próprio NetworkManager'],
    ['Onde ficam os leases', '/var/lib/dhcp/', '/var/lib/NetworkManager/'],
    ['Servidor DHCP', 'isc-dhcp-server ou kea', 'kea (dhcp-server nas versões antigas)'],
    ['Renovar na mão', 'sudo dhclient -r && sudo dhclient', 'sudo nmcli con up nome'],
  ],
  investigacoes: [
    {
      titulo: 'Um IP estranho, 169.254',
      sintoma: 'O servidor novo da sala de reunião não acessa nada. O ip a mostra um endereço 169.254.20.81.',
      quem: 'Rafael, estagiário',
      etapas: [
        {
          pergunta: 'O que é um 169.254?',
          opcoes: [
            { cmd: 'ip -br a show enp0s3', saida: 'enp0s3   UP   169.254.20.81/16', nota: 'É o endereço que a máquina inventa para si (link-local) quando pede DHCP e ninguém responde. Não roteia para lugar nenhum.', certa: true },
          ],
        },
        {
          pergunta: 'Alguém respondeu ao DHCP?',
          opcoes: [
            { cmd: 'sudo dhclient -v enp0s3', saida: 'DHCPDISCOVER on enp0s3 to 255.255.255.255 port 67 interval 3\nDHCPDISCOVER on enp0s3 to 255.255.255.255 port 67 interval 8\nNo DHCPOFFERS received.', nota: 'Os DISCOVER saem, mas nenhum OFFER volta. O problema não está nesta máquina.', certa: true },
          ],
        },
        {
          pergunta: 'Onde olhar agora?',
          opcoes: [
            { cmd: 'sudo journalctl -u kea-dhcp4 -n 3   # no servidor DHCP', saida: 'kea-dhcp4: DHCP4_PACKET_DROP_0001 failed to parse packet from 0.0.0.0 to 255.255.255.255, received over interface ens19\nkea-dhcp4: WARN  DHCP4_ALLOC_FAIL no addresses available in subnet 10.0.4.0/24', nota: 'O servidor recebe, mas o intervalo da rede 10.0.4.0/24 está cheio: todos os IPs emprestados. Aumente o intervalo ou reduza o lease.', certa: true },
          ],
        },
      ],
      causa: 'O intervalo de IPs do servidor DHCP para aquela rede tinha esgotado. Sem oferta, a máquina se deu um IP link-local (169.254.x.x), que não serve para sair da rede.',
      solucao: ['aumentar o pool no servidor DHCP (kea-dhcp4.conf) ou baixar o tempo de lease', 'sudo dhclient -v enp0s3   # pedir de novo'],
    },
  ],
  cola: [
    ['sudo dhclient -v interface', 'pedir IP, mostrando o DORA'],
    ['sudo dhclient -r interface', 'devolver o IP'],
    ['cat /var/lib/dhcp/dhclient.*.leases', 'o que o servidor entregou'],
    ['sudo nmcli con up nome', 'renovar (NetworkManager)'],
    ['ip -br a', '169.254.x.x = DHCP não respondeu'],
  ],
  quiz: [
    { texto: 'Qual a ordem das mensagens do DHCP?', opcoes: ['Request, Offer, Discover, Ack', 'Discover, Offer, Request, Ack', 'Offer, Discover, Ack, Request', 'Discover, Request, Offer, Ack'], certa: 1, explica: 'DORA.' },
    { texto: 'Uma máquina com IP 169.254.x.x indica:', opcoes: ['IP fixo', 'Que nenhum servidor DHCP respondeu', 'Uma VPN', 'IPv6'], certa: 1, explica: 'É o endereço link-local, que a máquina se atribui sozinha.' },
    { texto: 'Com lease de 24h, quando a máquina tenta renovar pela primeira vez?', opcoes: ['Na hora 1', 'Na hora 12', 'Na hora 24', 'Só quando reiniciar'], certa: 1, explica: 'Na metade do tempo (T1).' },
    { texto: 'Para a impressora sempre pegar o mesmo IP, sem configurar nada nela:', opcoes: ['IP fixo na impressora', 'Uma reserva no servidor DHCP pelo MAC dela', 'Lease infinito', 'Entrada no /etc/hosts'], certa: 1, explica: 'A reserva amarra o MAC a um IP, administrado no servidor.' },
  ],
}
