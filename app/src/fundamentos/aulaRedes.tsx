import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaRede } from './praticaShell'
import type { Aula } from './tipos'

// ---------- calculadora de CIDR ----------

const n2ip = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.')
const ip2n = (ip: string) => ip.split('.').reduce((s, o) => s * 256 + (Number(o) & 255), 0) >>> 0

function Cidr() {
  const [ip, setIp] = useState('10.0.2.15')
  const [p, setP] = useState(24)
  const valido = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(ip) && ip.split('.').every((o) => Number(o) <= 255)
  const n = valido ? ip2n(ip) : 0
  const mask = p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0
  const rede = (n & mask) >>> 0
  const bc = (rede | (~mask >>> 0)) >>> 0
  const hosts = p >= 31 ? (p === 32 ? 1 : 2) : 2 ** (32 - p) - 2
  const bits = n.toString(2).padStart(32, '0')
  return (
    <div className="vis cidr">
      <div className="ci-entrada">
        <input value={ip} onChange={(e) => setIp(e.target.value)} spellCheck={false} aria-label="Endereço IP" className={valido ? '' : 'erro'} />
        <span>/</span>
        <b>{p}</b>
        <input type="range" min={8} max={32} value={p} onChange={(e) => setP(Number(e.target.value))} aria-label="Prefixo" />
      </div>
      <div className="ci-bits" aria-hidden>
        {[0, 1, 2, 3].map((o) => (
          <span key={o} className="ci-octeto">
            {bits.slice(o * 8, o * 8 + 8).split('').map((b, i) => <i key={i} className={o * 8 + i < p ? 'rede' : 'host'}>{b}</i>)}
            <em>{valido ? ip.split('.')[o] : '?'}</em>
          </span>
        ))}
      </div>
      <div className="ci-legenda"><span className="rede">parte da rede ({p} bits)</span><span className="host">parte da máquina ({32 - p} bits)</span></div>
      <table className="tabela-cmd ci-tabela">
        <tbody>
          <tr><td>Máscara</td><td><code>{n2ip(mask)}</code></td></tr>
          <tr><td>Rede</td><td><code>{n2ip(rede)}/{p}</code></td></tr>
          <tr><td>Primeiro e último endereço útil</td><td><code>{p >= 31 ? n2ip(rede) : n2ip(rede + 1)}</code> até <code>{p >= 31 ? n2ip(bc) : n2ip(bc - 1)}</code></td></tr>
          <tr><td>Broadcast</td><td><code>{n2ip(bc)}</code></td></tr>
          <tr><td>Máquinas possíveis</td><td><b>{hosts.toLocaleString('pt-BR')}</b></td></tr>
        </tbody>
      </table>
      <p className="vis-nota">Duas máquinas conversam direto se estão na mesma rede, ou seja, se os bits da parte da rede são iguais. Para qualquer outro endereço, o pacote vai para o gateway.</p>
    </div>
  )
}

// ---------- para onde vai o pacote ----------

const DESTINOS = [
  { ip: '10.0.2.40', o: 'outro servidor da mesma rede', linha: 1, nota: 'Está dentro de 10.0.2.0/24: vai direto pela enp0s3, sem passar pelo gateway. Os dois se encontram pelo endereço físico (MAC), descoberto com ARP.' },
  { ip: '8.8.8.8', o: 'um DNS na internet', linha: 0, nota: 'Nenhuma rota específica serve, então vale a rota default: o pacote é entregue ao gateway 10.0.2.2, que repassa adiante.' },
  { ip: '127.0.0.1', o: 'a própria máquina', linha: -1, nota: 'O 127.0.0.1 (localhost) nunca sai da máquina: vai pela interface lo. Por isso um serviço escutando só em 127.0.0.1 não é visto de fora.' },
  { ip: '172.16.5.9', o: 'a rede do escritório, pela VPN', linha: 2, nota: 'Existe uma rota mais específica para 172.16.0.0/16 pela interface wg0 (a VPN). A rota mais específica sempre vence a default.' },
]
const ROTAS = ['default via 10.0.2.2 dev enp0s3', '10.0.2.0/24 dev enp0s3 proto kernel scope link src 10.0.2.15', '172.16.0.0/16 dev wg0 scope link']

function Rota() {
  const [d, setD] = useState(DESTINOS[1])
  return (
    <div className="vis rota">
      <div className="cam-exemplos">{DESTINOS.map((x) => <button key={x.ip} className={d.ip === x.ip ? 'ativo' : ''} onClick={() => setD(x)}>{x.ip} · {x.o}</button>)}</div>
      <pre className="tela-mini ro-rotas">{'$ ip route\n'}{ROTAS.map((r, i) => <span key={r} className={i === d.linha ? 'casa' : ''}>{r}{'\n'}</span>)}</pre>
      <div className="ro-caminho">
        <span className="ro-no">este servidor<small>10.0.2.15</small></span>
        <span className={`ro-seta ${d.linha === -1 ? 'curta' : ''}`} />
        {d.linha === 0 && <><span className="ro-no gw">gateway<small>10.0.2.2</small></span><span className="ro-seta" /><span className="ro-no nuvem">internet</span><span className="ro-seta" /></>}
        {d.linha === 2 && <><span className="ro-no gw">túnel wg0<small>VPN</small></span><span className="ro-seta" /></>}
        <span className="ro-no destino">{d.linha === -1 ? 'ele mesmo' : 'destino'}<small>{d.ip}</small></span>
      </div>
      <p className="lab-evento">{d.nota}</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaRede({
  abertura: 'A API nova roda no app-03, mas o balanceador não consegue falar com ela. Investigue a rede do servidor.',
  host: 'app-03',
  interfaces: [{ nome: 'enp0s3', ip: '10.0.2.15/24', mac: '08:00:27:4e:66:a1' }],
  mundo: { '10.0.2.40': { nome: 'lb-01', ms: 0.6, portas: [80, 443] }, '203.0.113.10': { nome: 'loja.acme.cloud', ms: 18, portas: [80, 443], caminho: ['100.64.0.1', '187.16.216.1'] }, '100.64.0.1': { ms: 3 }, '187.16.216.1': { ms: 9 } },
  zonas: { 'loja.acme.cloud': { A: ['203.0.113.10'] } },
  escutando: [{ proto: 'tcp', addr: '0.0.0.0', porta: 22, processo: 'sshd' }, { proto: 'tcp', addr: '127.0.0.1', porta: 8080, processo: 'api' }, { proto: 'udp', addr: '127.0.0.54', porta: 53, processo: 'systemd-resolve' }],
  tarefas: [
    { texto: 'Veja os endereços das interfaces', comando: 'ip -br a', combina: /^ip\s+(-br\s+)?(a|addr|address)\b/ },
    { texto: 'Veja as rotas e o gateway', comando: 'ip route', combina: /^ip\s+(r|route)\b/ },
    { texto: 'Teste o gateway', comando: 'ping -c 2 10.0.2.2', combina: /^ping\s+.*10\.0\.2\.2/ },
    { texto: 'Teste a internet por nome', comando: 'ping -c 2 loja.acme.cloud', combina: /^ping\s+.*loja\.acme\.cloud/ },
    { texto: 'Veja que portas estão escutando, e em que endereço', comando: 'sudo ss -tulpn', combina: /^(sudo\s+)?ss\s+-\w*l/ },
    { texto: 'Tente acessar a API pelo IP do servidor, como o balanceador faria', comando: 'curl -I http://10.0.2.15:8080', combina: /^curl\s+.*10\.0\.2\.15:8080/ },
  ],
})

export const aulaRedes: Aula = {
  id: 'redes',
  numero: 1,
  titulo: 'Fundamentos de rede',
  resumo: 'IP, máscara, gateway e rotas, e as ferramentas para ver quem fala com quem.',
  aprende: ['IP, máscara e CIDR', 'gateway e rotas', 'ip addr e ip route', 'ping e traceroute', 'portas: quem está escutando (ss)'],
  minutos: 13,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="9" y="3" width="6" height="5" rx="1" /><rect x="3" y="16" width="6" height="5" rx="1" /><rect x="15" y="16" width="6" height="5" rx="1" /><path d="M12 8v4M6 16v-4h12v4" /></svg>
  ),
  antes: ['processos'],
  secoes: [
    { id: 'cidr', titulo: 'IP, máscara e CIDR', conteudo: (<><p>Um endereço IPv4 são 32 bits. O número depois da barra diz quantos deles identificam a <b>rede</b>; o resto identifica a <b>máquina</b> dentro dela. Mexa no prefixo:</p><Cidr /></>) },
    { id: 'rotas', titulo: 'Para onde vai o pacote', conteudo: (<><p>Para cada pacote, o kernel consulta a tabela de rotas e escolhe a mais específica que serve. Escolha um destino:</p><Rota /></>) },
    {
      id: 'ferramentas', titulo: 'As ferramentas do dia a dia',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>ip -br a</code></td><td>interfaces e endereços, um por linha (o antigo ifconfig)</td></tr>
            <tr><td><code>ip route</code></td><td>a tabela de rotas e o gateway (default)</td></tr>
            <tr><td><code>ping -c 4 destino</code></td><td>chega lá? quanto demora? (alguns servidores bloqueiam ping)</td></tr>
            <tr><td><code>traceroute destino</code></td><td>por quais roteadores o pacote passa, e onde ele para</td></tr>
            <tr><td><code>sudo ss -tulpn</code></td><td>portas escutando: tcp/udp, endereço, porta e processo</td></tr>
            <tr><td><code>curl -I http://host:porta</code> · <code>nc -zv host porta</code></td><td>a porta responde de fato?</td></tr>
          </tbody>
        </table>
      ),
    },
    {
      id: 'escuta', titulo: 'Escutando onde?',
      conteudo: (
        <>
          <p>No <code>ss -tulpn</code>, o endereço antes da porta diz <b>de onde</b> o serviço aceita conexões. Quem consegue acessar cada um?</p>
          <Classificar
            instrucao="Quem consegue conectar?"
            grupos={[
              { id: 'todos', nome: 'qualquer máquina', cor: '#5FC48A' },
              { id: 'local', nome: 'só a própria máquina', cor: '#F0453A' },
              { id: 'rede', nome: 'só por aquela interface', cor: '#F2C14E' },
            ]}
            itens={[
              { texto: '0.0.0.0:22 (sshd)', grupo: 'todos', explica: '0.0.0.0 quer dizer "todos os endereços IPv4 da máquina".' },
              { texto: '127.0.0.1:5432 (postgres)', grupo: 'local', explica: 'O padrão seguro do banco: só programas da mesma máquina falam com ele.' },
              { texto: '10.0.2.15:8080 (api)', grupo: 'rede', explica: 'Só quem chega pelo endereço 10.0.2.15. Por outra interface, não.' },
              { texto: '[::]:80 (nginx)', grupo: 'todos', explica: '[::] é o equivalente no IPv6, e normalmente aceita IPv4 também.' },
              { texto: '127.0.0.1:8080 (a api nova)', grupo: 'local', explica: 'Funciona no curl do próprio servidor e falha de qualquer outro lugar. Um clássico.' },
            ]}
          />
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Nome das interfaces', 'enp0s3, ens18… (nomes previsíveis)', 'enp0s3, ens18… (os mesmos)'],
    ['ifconfig e netstat', 'pacote net-tools, não vem instalado', 'net-tools, não vem instalado'],
    ['traceroute', 'sudo apt install traceroute (ou tracepath, que já vem)', 'sudo dnf install traceroute'],
    ['ip e ss', 'pacote iproute2, já vem', 'pacote iproute, já vem'],
  ],
  investigacoes: [
    {
      titulo: 'A API responde só para ela mesma',
      sintoma: 'Subimos a API nova no app-03. Lá dentro, curl localhost:8080 funciona, mas o balanceador diz que a porta está fechada.',
      quem: 'Bruno, desenvolvimento',
      etapas: [
        {
          pergunta: 'A rede entre os dois funciona?',
          opcoes: [
            { cmd: 'ping -c 2 10.0.2.40', saida: '64 bytes from 10.0.2.40: icmp_seq=1 ttl=64 time=0.612 ms\n64 bytes from 10.0.2.40: icmp_seq=2 ttl=64 time=0.745 ms', nota: 'O balanceador responde: a rede está ok. O problema está na porta.', certa: true },
          ],
        },
        {
          pergunta: 'Em que endereço a API está escutando?',
          opcoes: [
            { cmd: 'sudo ss -tulpn | grep 8080', saida: 'tcp   LISTEN 0  4096   127.0.0.1:8080   0.0.0.0:*   users:(("api",pid=980,fd=6))', nota: 'Escutando só em 127.0.0.1: aceita conexões apenas da própria máquina.', certa: true },
            { cmd: 'sudo systemctl status api', saida: '● api.service - API de relatórios\n     Active: active (running)', nota: 'Está rodando, mas isso não diz em que endereço.' },
          ],
        },
        {
          pergunta: 'Como corrigir?',
          opcoes: [
            { cmd: 'grep -i listen /etc/api/config.yaml', saida: 'listen: 127.0.0.1:8080', nota: 'Trocando para 0.0.0.0:8080 (ou o IP da rede interna) e reiniciando, a API aceita conexões de fora. Confira o firewall também.', certa: true },
          ],
        },
      ],
      causa: 'A aplicação estava configurada para escutar em 127.0.0.1, o endereço local. Ela funcionava para curls feitos no próprio servidor, mas ninguém de fora conseguia conectar.',
      solucao: ['listen: 0.0.0.0:8080 em /etc/api/config.yaml (ou o IP interno 10.0.2.15)', 'sudo systemctl restart api', 'sudo ss -tulpn | grep 8080   # agora 0.0.0.0:8080'],
    },
  ],
  cola: [
    ['ip -br a', 'interfaces e IPs'],
    ['ip route  ·  ip route get IP', 'rotas · por onde vai para um IP'],
    ['ping -c 4 host', 'conectividade e latência'],
    ['traceroute host', 'o caminho até lá'],
    ['sudo ss -tulpn', 'quem escuta em que porta'],
    ['curl -I http://host:porta', 'a porta responde?'],
    ['nc -zv host porta', 'testar uma porta TCP qualquer'],
  ],
  quiz: [
    { texto: 'Quantas máquinas cabem numa rede /24?', opcoes: ['24', '254', '256', '65.534'], certa: 1, explica: '8 bits de máquina = 256 endereços, menos o da rede e o de broadcast.' },
    { texto: 'Para que serve o gateway (rota default)?', opcoes: ['Resolver nomes', 'Receber os pacotes para redes que não têm rota própria', 'Dar IP às máquinas', 'Bloquear portas'], certa: 1, explica: 'Tudo que não é da rede local nem tem rota específica vai para ele.' },
    { texto: 'Um serviço aparece no ss como 127.0.0.1:8080. Quem consegue acessá-lo?', opcoes: ['Qualquer máquina', 'Só a própria máquina', 'Só a rede local', 'Ninguém'], certa: 1, explica: '127.0.0.1 é o endereço local; para aceitar de fora, 0.0.0.0 ou o IP da interface.' },
    { texto: 'O ping para 8.8.8.8 funciona, mas para google.com não. O mais provável:', opcoes: ['A rede caiu', 'Problema de DNS', 'Firewall', 'O gateway está errado'], certa: 1, explica: 'Se o IP chega e o nome não, quem falha é a resolução de nomes.' },
  ],
}
