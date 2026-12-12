import { useState } from 'react'
import { praticaServicos } from './praticaShell'
import type { Aula } from './tipos'

// ---------- http_access em ordem ----------

const PEDIDOS = [
  { nome: 'Estagiário abrindo o TikTok', src: '10.0.5.23', dom: 'www.tiktok.com' },
  { nome: 'Financeiro abrindo o banco', src: '10.0.2.41', dom: 'www.bb.com.br' },
  { nome: 'Financeiro abrindo o Instagram', src: '10.0.2.41', dom: 'www.instagram.com' },
  { nome: 'Alguém de fora usando o proxy', src: '198.51.100.7', dom: 'www.acme.cloud' },
]

interface Regra { txt: string; allow: boolean; casa: (src: string, dom: string) => boolean }
const interna = (s: string) => s.startsWith('10.0.')
const estag = (s: string) => s.startsWith('10.0.5.')
const social = (d: string) => /(tiktok|instagram)\.com$/.test(d)

function Acls() {
  const [p, setP] = useState(PEDIDOS[0])
  const [certo, setCerto] = useState(false)
  const bloqueio: Regra = { txt: 'http_access deny estagiarios redes_sociais', allow: false, casa: (s, d) => estag(s) && social(d) }
  const base: Regra[] = [
    { txt: 'http_access allow localhost', allow: true, casa: (s) => s === '127.0.0.1' },
    { txt: 'http_access allow rede_interna', allow: true, casa: (s) => interna(s) },
    { txt: 'http_access deny all', allow: false, casa: () => true },
  ]
  const regras = certo ? [base[0], bloqueio, base[1], base[2]] : [...base, bloqueio]
  const idx = regras.findIndex((r) => r.casa(p.src, p.dom))
  const passa = regras[idx]?.allow
  return (
    <div className="vis acls pacote-fw">
      <pre className="tela-mini">{'acl rede_interna src 10.0.0.0/16\nacl estagiarios  src 10.0.5.0/24\nacl redes_sociais dstdomain .tiktok.com .instagram.com'}</pre>
      <div className="cam-exemplos">{PEDIDOS.map((x) => <button key={x.nome} className={p === x ? 'ativo' : ''} onClick={() => setP(x)}>{x.nome}</button>)}</div>
      <div className="fw-pacote"><span>pedido</span><code>{p.src} → {p.dom}</code></div>
      <ol className="fw-regras">
        {regras.map((r, k) => (
          <li key={r.txt} className={k === idx ? (r.allow ? 'casa ok' : 'casa nao') : k < idx ? 'passou' : 'nem-olhou'}>
            <span className="fw-n">{k + 1}</span><code>{r.txt}</code><em>{k === idx ? (r.allow ? 'casou: permite' : 'casou: nega') : k < idx ? 'não casa, segue' : 'nem chega aqui'}</em>
          </li>
        ))}
      </ol>
      <div className="fw-controles"><label><input type="checkbox" checked={certo} onChange={(e) => setCerto(e.target.checked)} /> regra de bloqueio antes do <code>allow rede_interna</code></label></div>
      <p className={`lab-evento ${passa ? '' : 'ruim'}`}><b>{passa ? 'Liberado' : 'Negado'}</b> {!certo && p.src.startsWith('10.0.5.') && social(p.dom) ? '— a regra de bloqueio existe, mas está depois do allow rede_interna. No Squid, como no firewall, a primeira regra que casa decide.' : ''}</p>
      <p className="vis-nota">Dentro de uma linha, as ACLs são E: <code>deny estagiarios redes_sociais</code> nega só quando as duas casam.</p>
    </div>
  )
}

// ---------- terminal ----------

const SQUID_CONF = `# /etc/squid/squid.conf (proxy-01)
acl rede_interna src 10.0.2.0/24
acl Safe_ports port 80 443
acl redes_sociais dstdomain .tiktok.com .instagram.com

http_access deny !Safe_ports
http_access allow localhost
http_access allow rede_interna
http_access deny all
http_access deny redes_sociais

http_port 3128
coredump_dir /var/spool/squid
refresh_pattern . 0 20% 4320
`

const pratica = praticaServicos({
  abertura: 'A diretoria pediu para bloquear TikTok e Instagram no proxy da empresa (proxy-01, Rocky, 10.0.2.8). Quem configurou ontem diz que "colocou a regra", mas todo mundo continua acessando.',
  host: 'proxy-01',
  familia: 'rocky',
  interfaces: [{ nome: 'enp0s3', ip: '10.0.2.8/24', mac: '08:00:27:aa:10:08' }],
  squid: true,
  arquivos: { '/etc/squid/squid.conf': SQUID_CONF },
  tarefas: [
    { texto: 'Reproduza: acesse o TikTok pelo proxy', comando: 'curl -I -x http://10.0.2.8:3128 http://www.tiktok.com/', combina: /^curl\s+.*-x\s+\S+:3128\s+.*tiktok/ },
    { texto: 'Veja as regras de acesso, com o número da linha', comando: 'grep -n http_access /etc/squid/squid.conf', combina: /^grep\s+.*http_access\s+\/etc\/squid\/squid\.conf/ },
    { texto: 'Apague a regra que está no lugar errado', comando: "sudo sed -i '/^http_access deny redes_sociais/d' /etc/squid/squid.conf", combina: /^sudo\s+sed\s+-i\s+.*redes_sociais.*\/d.*squid\.conf/ },
    { texto: 'Coloque-a antes do allow da rede interna', comando: "sudo sed -i '/^http_access allow rede_interna/i http_access deny redes_sociais' /etc/squid/squid.conf", combina: /^sudo\s+sed\s+-i\s+.*\/i\s+http_access deny redes_sociais.*squid\.conf/ },
    { texto: 'Valide a configuração', comando: 'sudo squid -k parse', combina: /^sudo\s+squid\s+-k\s+parse/ },
    { texto: 'Aplique sem derrubar ninguém', comando: 'sudo squid -k reconfigure', combina: /^sudo\s+(squid\s+-k\s+reconfigure|systemctl\s+reload\s+squid)/ },
    { texto: 'Teste o TikTok de novo', comando: 'curl -I -x http://10.0.2.8:3128 http://www.tiktok.com/', combina: /^curl\s+.*-x\s+\S+:3128\s+.*tiktok/ },
    { texto: 'Um site liberado continua funcionando?', comando: 'curl -I -x http://10.0.2.8:3128 http://www.acme.cloud/', combina: /^curl\s+.*-x\s+\S+:3128\s+.*acme\.cloud/ },
    { texto: 'Peça o mesmo site de novo (repare no X-Cache)', comando: 'curl -I -x http://10.0.2.8:3128 http://www.acme.cloud/', combina: /^curl\s+.*-x\s+\S+:3128\s+.*acme\.cloud/ },
    { texto: 'Leia o log de acesso', comando: 'sudo tail -n 4 /var/log/squid/access.log', combina: /^sudo\s+(tail|cat|grep|less).*\/var\/log\/squid\/access\.log/ },
  ],
})

export const aulaSquid: Aula = {
  id: 'squid',
  numero: 7,
  titulo: 'Proxy com Squid',
  resumo: 'Um intermediário para a navegação da empresa: controla quem acessa o quê e guarda cópias.',
  aprende: ['proxy e proxy reverso', 'ACLs e http_access em ordem', 'cache: HIT e MISS', 'ler o access.log'],
  minutos: 10,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="5" cy="12" r="2" /><circle cx="19" cy="6" r="2" /><circle cx="19" cy="18" r="2" /><rect x="10" y="9" width="4" height="6" rx="1" /><path d="M7 12h3M14 11l3.3-3.6M14 13l3.3 3.6" /></svg>
  ),
  antes: ['web', 'firewall'],
  secoes: [
    {
      id: 'proxy', titulo: 'Proxy e proxy reverso',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><b>proxy</b> (Squid)</td><td>fica do lado de quem navega: os computadores da empresa pedem a ele, e ele busca na internet. Serve para controlar, registrar e guardar em cache.</td></tr>
            <tr><td><b>proxy reverso</b> (nginx)</td><td>fica do lado do site: recebe os pedidos da internet e repassa para as aplicações de dentro.</td></tr>
            <tr><td><code>http_port 3128</code></td><td>a porta onde os clientes se conectam (configurada no navegador, por PAC ou de forma transparente)</td></tr>
            <tr><td><code>acl nome tipo valores</code></td><td>dá nome a um conjunto: src (IP do cliente), dstdomain (site), port, time</td></tr>
            <tr><td><code>http_access allow|deny acl…</code></td><td>as regras, lidas de cima para baixo</td></tr>
          </tbody>
        </table>
      ),
    },
    { id: 'acls', titulo: 'A ordem das regras', conteudo: (<><p>Escolha um pedido e veja qual linha decide:</p><Acls /></>) },
    {
      id: 'log', titulo: 'O access.log',
      conteudo: (
        <>
          <pre className="tela-mini">{'1797118841.512    184 10.0.2.41 TCP_MISS/200 18321 GET http://www.acme.cloud/ - HIER_DIRECT/www.acme.cloud text/html\n1797118843.020      0 10.0.2.41 TCP_MEM_HIT/200 18321 GET http://www.acme.cloud/ - HIER_NONE/- text/html\n1797118850.733      0 10.0.5.23 TCP_DENIED/403 3919 CONNECT www.tiktok.com:443 - HIER_NONE/- text/html'}</pre>
          <p className="vis-nota">Hora (em segundos desde 1970), tempo em ms, cliente, resultado/código, tamanho, método, URL. <b>MISS</b> foi buscar na internet; <b>HIT</b> veio do cache; <b>DENIED</b> foi barrado por uma regra. Sites HTTPS aparecem como CONNECT: o Squid vê o domínio, mas não o conteúdo.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Pacote e serviço', 'squid', 'squid'],
    ['Configuração', '/etc/squid/squid.conf (e conf.d/)', '/etc/squid/squid.conf'],
    ['Usuário do processo', 'proxy', 'squid'],
    ['Firewall', 'ufw allow from 10.0.0.0/16 to any port 3128', 'firewall-cmd --permanent --add-service=squid'],
  ],
  investigacoes: [
    {
      titulo: 'O proxy virou proxy aberto',
      sintoma: 'O provedor avisou que o IP do nosso proxy aparece em listas de abuso. O tráfego de saída triplicou.',
      quem: 'Segurança',
      etapas: [
        {
          pergunta: 'Quem está usando o proxy?',
          opcoes: [
            { cmd: "sudo awk '{print $3}' /var/log/squid/access.log | sort | uniq -c | sort -rn | head -3", saida: '  48211 185.220.101.4\n  31877 45.155.205.12\n   2210 10.0.2.41', nota: 'Os maiores clientes nem são da empresa.', certa: true },
          ],
        },
        {
          pergunta: 'O que a configuração permite?',
          opcoes: [
            { cmd: 'grep -n http_access /etc/squid/squid.conf', saida: '41:http_access allow localhost\n42:http_access allow all', nota: 'Alguém trocou o "deny all" final por "allow all" para "resolver um problema". E a 3128 estava aberta no firewall para a internet.', certa: true },
          ],
        },
      ],
      causa: 'A última regra virou "allow all", e a porta 3128 estava exposta. Qualquer pessoa na internet passou a usar o proxy para esconder a própria origem.',
      solucao: ['http_access allow rede_interna', 'http_access deny all   # sempre a última', 'firewall: 3128 só para as redes internas', 'sudo squid -k parse && sudo squid -k reconfigure'],
    },
  ],
  cola: [
    ['sudo squid -k parse', 'validar a configuração'],
    ['sudo squid -k reconfigure', 'aplicar sem reiniciar'],
    ['curl -I -x http://proxy:3128 http://site/', 'testar um site pelo proxy'],
    ['grep -n http_access /etc/squid/squid.conf', 'ver a ordem das regras'],
    ['sudo tail -f /var/log/squid/access.log', 'acompanhar os acessos'],
    ['grep TCP_DENIED /var/log/squid/access.log', 'o que foi bloqueado'],
  ],
  quiz: [
    { texto: 'A regra "deny redes_sociais" está depois de "allow rede_interna". Funciona?', opcoes: ['Sim', 'Não: a primeira regra que casa decide', 'Só depois do restart', 'Só para HTTPS'], certa: 1, explica: 'Coloque os bloqueios antes dos allows.' },
    { texto: 'TCP_MEM_HIT no access.log significa:', opcoes: ['Bloqueado', 'Veio do cache, sem ir à internet', 'Erro de memória', 'Site fora do ar'], certa: 1, explica: 'MISS é quando foi buscar.' },
    { texto: 'Qual deve ser a última regra http_access?', opcoes: ['allow all', 'deny all', 'allow localhost', 'Nenhuma'], certa: 1, explica: 'O que não foi liberado explicitamente fica bloqueado.' },
    { texto: 'Num site HTTPS, o Squid (sem interceptação) enxerga:', opcoes: ['A página inteira', 'Só o domínio (CONNECT)', 'A senha', 'Nada'], certa: 1, explica: 'O conteúdo vai criptografado pelo túnel.' },
  ],
}
