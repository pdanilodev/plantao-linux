import { useState } from 'react'
import { Ordenar } from './Interativos'
import { praticaRede } from './praticaShell'
import { naRede } from './rede'
import type { Aula } from './tipos'

// ---------- um pacote passando pelas regras ----------

interface Regra { id: string; acao: 'ALLOW' | 'DENY'; portas: number[] | 'todas'; de: string; texto: string }

const REGRAS_BASE: Regra[] = [
  { id: 'ssh', acao: 'ALLOW', portas: [22], de: '10.0.2.0/24', texto: 'allow from 10.0.2.0/24 to any port 22' },
  { id: 'web', acao: 'ALLOW', portas: [80, 443], de: '0.0.0.0/0', texto: "allow 'Nginx Full'   (80, 443)" },
  { id: 'pg', acao: 'ALLOW', portas: [5432], de: '10.0.2.0/24', texto: 'allow from 10.0.2.0/24 to any port 5432' },
  { id: 'bloq', acao: 'DENY', portas: 'todas', de: '203.0.113.66/32', texto: 'deny from 203.0.113.66' },
]

const PACOTES = [
  { nome: 'SSH do escritório', src: '10.0.2.100', porta: 22 },
  { nome: 'Visitante abrindo o site', src: '198.51.100.7', porta: 443 },
  { nome: 'Internet tentando o banco', src: '198.51.100.7', porta: 5432 },
  { nome: 'Aplicação interna no banco', src: '10.0.2.40', porta: 5432 },
  { nome: 'IP bloqueado tentando o site', src: '203.0.113.66', porta: 80 },
  { nome: 'IP bloqueado tentando SSH', src: '203.0.113.66', porta: 22 },
]

function Pacote() {
  const [p, setP] = useState(PACOTES[4])
  const [padrao, setPadrao] = useState<'deny' | 'allow'>('deny')
  const [noTopo, setNoTopo] = useState(false)
  const regras = noTopo ? [REGRAS_BASE[3], ...REGRAS_BASE.slice(0, 3)] : REGRAS_BASE
  const casa = (r: Regra) => naRede(p.src, r.de) && (r.portas === 'todas' || r.portas.includes(p.porta))
  const idx = regras.findIndex(casa)
  const passa = idx >= 0 ? regras[idx].acao === 'ALLOW' : padrao === 'allow'
  return (
    <div className="vis pacote-fw">
      <div className="cam-exemplos">{PACOTES.map((x) => <button key={x.nome} className={p === x ? 'ativo' : ''} onClick={() => setP(x)}>{x.nome}</button>)}</div>
      <div className="fw-pacote"><span>pacote</span><code>{p.src} → porta {p.porta}</code></div>
      <ol className="fw-regras">
        {regras.map((r, k) => (
          <li key={r.id} className={k === idx ? (r.acao === 'ALLOW' ? 'casa ok' : 'casa nao') : idx < 0 || k < idx ? 'passou' : 'nem-olhou'}>
            <span className="fw-n">{k + 1}</span><code>{r.texto}</code>
            <em>{k === idx ? (r.acao === 'ALLOW' ? 'casou: deixa entrar' : 'casou: descarta') : idx < 0 || k < idx ? 'não casa, segue' : 'nem chega aqui'}</em>
          </li>
        ))}
        <li className={idx < 0 ? (padrao === 'allow' ? 'casa ok' : 'casa nao') : 'nem-olhou'}>
          <span className="fw-n">·</span><code>política padrão: {padrao}</code><em>{idx < 0 ? (padrao === 'allow' ? 'nenhuma regra casou: deixa entrar' : 'nenhuma regra casou: descarta') : ''}</em>
        </li>
      </ol>
      <div className="fw-controles">
        <label><input type="checkbox" checked={padrao === 'deny'} onChange={(e) => setPadrao(e.target.checked ? 'deny' : 'allow')} /> política padrão deny</label>
        <label><input type="checkbox" checked={noTopo} onChange={(e) => setNoTopo(e.target.checked)} /> bloqueio no topo (<code>ufw insert 1 deny from 203.0.113.66</code>)</label>
      </div>
      <p className={`lab-evento ${passa ? '' : 'ruim'}`}>
        <b>{passa ? 'Entra.' : 'Bloqueado.'}</b>{' '}
        {p.src === '203.0.113.66' && passa && !noTopo ? 'O bloqueio está lá, mas embaixo: a regra do site casou antes e o pacote entrou. A primeira regra que casa decide; o resto nem é olhado.' : idx < 0 ? (padrao === 'allow' ? 'Com política allow, tudo que você esqueceu de bloquear está aberto.' : 'Nenhuma regra pediu para deixar passar. É isso que a política deny garante: só entra o que foi liberado.') : regras[idx].acao === 'DENY' ? 'A regra de bloqueio casou primeiro.' : `Liberado pela regra ${idx + 1}.`}
      </p>
    </div>
  )
}

// ---------- mesmo pedido, três ferramentas ----------

const TRADUCOES = [
  { o: 'ver as regras', ufw: 'sudo ufw status verbose', fwd: 'sudo firewall-cmd --list-all', nft: 'sudo nft list ruleset' },
  { o: 'liberar o SSH', ufw: 'sudo ufw allow OpenSSH', fwd: 'sudo firewall-cmd --permanent --add-service=ssh', nft: 'nft add rule inet filter input tcp dport 22 accept' },
  { o: 'liberar 80 e 443', ufw: "sudo ufw allow 'Nginx Full'", fwd: 'sudo firewall-cmd --permanent --add-service={http,https}', nft: 'nft add rule inet filter input tcp dport { 80, 443 } accept' },
  { o: '5432 só da rede interna', ufw: 'sudo ufw allow from 10.0.2.0/24 to any port 5432 proto tcp', fwd: 'sudo firewall-cmd --permanent --add-rich-rule=\'rule family="ipv4" source address="10.0.2.0/24" port port="5432" protocol="tcp" accept\'', nft: 'nft add rule inet filter input ip saddr 10.0.2.0/24 tcp dport 5432 accept' },
  { o: 'aplicar / ligar', ufw: 'sudo ufw enable', fwd: 'sudo firewall-cmd --reload', nft: 'sudo systemctl enable --now nftables' },
]

function Tradutor() {
  const [i, setI] = useState(0)
  const t = TRADUCOES[i]
  return (
    <div className="vis tradutor">
      <div className="cam-exemplos">{TRADUCOES.map((x, k) => <button key={x.o} className={i === k ? 'ativo' : ''} onClick={() => setI(k)}>{x.o}</button>)}</div>
      <div className="tr-linhas">
        <div><small>ufw · Debian e Ubuntu</small><code>{t.ufw}</code></div>
        <div><small>firewalld · Rocky e família Red Hat</small><code>{t.fwd}</code></div>
        <div><small>nftables · o que roda por baixo dos dois</small><code>{t.nft}</code></div>
      </div>
      <p className="vis-nota">No firewalld, sem <code>--permanent</code> a regra vale só até o próximo reload ou reboot; com <code>--permanent</code>, só depois do reload. Por isso o par <i>--permanent + --reload</i>.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaRede({
  abertura: 'A auditoria achou o Postgres do web-02 aberto para a internet. Ligue o firewall: site e SSH continuam funcionando, o banco só para a rede interna 10.0.2.0/24. Você está conectado por SSH a partir de 10.0.2.100.',
  host: 'web-02',
  firewall: { tipo: 'ufw' },
  escutando: [
    { proto: 'tcp', addr: '0.0.0.0', porta: 22, processo: 'sshd' },
    { proto: 'tcp', addr: '0.0.0.0', porta: 80, processo: 'nginx' },
    { proto: 'tcp', addr: '0.0.0.0', porta: 443, processo: 'nginx' },
    { proto: 'tcp', addr: '0.0.0.0', porta: 5432, processo: 'postgres' },
  ],
  tarefas: [
    { texto: 'Veja o que está escutando, e para quem', comando: 'sudo ss -tlnp', combina: /^sudo\s+(ss|netstat)\s+-\w*l/ },
    { texto: 'Veja o estado do firewall', comando: 'sudo ufw status', combina: /^sudo\s+ufw\s+status/ },
    { texto: 'Libere o SSH antes de qualquer coisa', comando: 'sudo ufw allow OpenSSH', combina: /^sudo\s+ufw\s+(allow|limit)\s+.*(OpenSSH|ssh|22)/ },
    { texto: 'Libere o site (80 e 443)', comando: "sudo ufw allow 'Nginx Full'", combina: /^sudo\s+ufw\s+allow\s+.*(Nginx|80|443|http)/ },
    { texto: 'Libere o Postgres só para a rede interna', comando: 'sudo ufw allow from 10.0.2.0/24 to any port 5432 proto tcp', combina: /^sudo\s+ufw\s+allow\s+from\s+10\.0\.2\.0\/24\s+.*5432/ },
    { texto: 'Bloqueie por padrão o que entra', comando: 'sudo ufw default deny incoming', combina: /^sudo\s+ufw\s+default\s+deny/ },
    { texto: 'Ligue o firewall', comando: 'sudo ufw enable', combina: /^sudo\s+ufw\s+(--force\s+)?enable/ },
    { texto: 'Confira as regras numeradas', comando: 'sudo ufw status numbered', combina: /^sudo\s+ufw\s+status/ },
    { texto: 'Veja o que isso virou no nftables', comando: 'sudo nft list ruleset', combina: /^sudo\s+nft\s+list/ },
  ],
})

export const aulaFirewall: Aula = {
  id: 'firewall',
  numero: 7,
  titulo: 'Firewall',
  resumo: 'Decidir o que entra e o que sai, sem se trancar do lado de fora.',
  aprende: ['política padrão e regras', 'a primeira regra que casa decide', 'ufw no Debian', 'firewalld e zonas no Rocky', 'nftables por baixo', 'não perder o próprio SSH'],
  minutos: 12,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="M3 10h18M3 14.5h18M9 5v5M15 10v4.5M9 14.5V19" /></svg>
  ),
  antes: ['redes'],
  secoes: [
    { id: 'pacote', titulo: 'Um pacote, uma lista de regras', conteudo: (<><p>O firewall olha cada conexão que chega e percorre as regras de cima para baixo. Escolha um pacote e veja quem decide:</p><Pacote /></>) },
    {
      id: 'ordem', titulo: 'Ligar sem se trancar',
      conteudo: (
        <>
          <p>Num servidor remoto, você está do lado de fora, conectado pelo SSH. Ligar o firewall na ordem errada derruba a sua própria sessão. Monte a ordem segura:</p>
          <Ordenar
            instrucao="Clique nos passos na ordem certa."
            itens={[
              { id: 'ss', texto: 'Ver o que escuta (ss -tlnp)', explica: 'para não esquecer nenhum serviço que precisa continuar aberto' },
              { id: 'ssh', texto: 'Liberar o SSH', explica: 'antes de tudo: é por ele que você está aí' },
              { id: 'serv', texto: 'Liberar os serviços', explica: 'site, banco só da rede interna, etc.' },
              { id: 'padrao', texto: 'Política padrão: deny na entrada', explica: 'o que não foi liberado fica fechado' },
              { id: 'liga', texto: 'Ligar o firewall', explica: 'ufw enable ou firewall-cmd --reload' },
              { id: 'testa', texto: 'Testar um SSH novo em outro terminal', explica: 'só feche a sessão atual depois que a nova entrar' },
            ]}
          />
          <p className="vis-nota">Na nuvem, ainda existe o firewall do provedor (security group). Um pacote precisa passar pelos dois.</p>
        </>
      ),
    },
    { id: 'ferramentas', titulo: 'ufw, firewalld e nftables', conteudo: (<><p>Por baixo, o kernel usa o <b>nftables</b>. O ufw e o firewalld são jeitos mais fáceis de escrever as mesmas regras:</p><Tradutor /></>) },
  ],
  pratica,
  diferencas: [
    ['Ferramenta', 'ufw (instale com apt install ufw)', 'firewalld (já vem ligado)'],
    ['Estado inicial', 'desligado', 'ligado, zona public com ssh, cockpit e dhcpv6-client'],
    ['Liberar um serviço', 'ufw allow OpenSSH', 'firewall-cmd --permanent --add-service=ssh && firewall-cmd --reload'],
    ['Regra que some no reboot', 'não acontece: o ufw grava na hora', 'regra sem --permanent'],
    ['Por baixo', 'nftables (via iptables-nft)', 'nftables'],
  ],
  investigacoes: [
    {
      titulo: 'A regra sumiu depois do reboot',
      sintoma: 'Ontem liberei o Postgres no firewall do db-03 e a aplicação conectou. Hoje de manhã, depois da janela de patches com reboot, a aplicação não conecta mais. Ninguém mexeu no firewall.',
      quem: 'Carla, desenvolvimento',
      etapas: [
        {
          pergunta: 'O que o firewall libera agora?',
          opcoes: [
            { cmd: 'sudo firewall-cmd --list-services', saida: 'cockpit dhcpv6-client ssh', nota: 'O postgresql não está mais na lista.', certa: true },
            { cmd: 'sudo systemctl status postgresql', saida: '● postgresql.service - PostgreSQL database server\n     Active: active (running)', nota: 'O banco está no ar. O problema é o caminho até ele.' },
          ],
        },
        {
          pergunta: 'Como a regra foi criada ontem?',
          opcoes: [
            { cmd: 'sudo grep firewall-cmd /root/.bash_history', saida: 'firewall-cmd --add-service=postgresql', nota: 'Sem --permanent. A regra valeu na memória até o próximo reload ou reboot.', certa: true },
          ],
        },
        {
          pergunta: 'Qual a correção que sobrevive a reboots?',
          opcoes: [
            { cmd: 'sudo firewall-cmd --permanent --list-services', saida: 'cockpit dhcpv6-client ssh', nota: 'A configuração permanente nunca teve o postgresql. É aqui que ele precisa entrar.', certa: true },
          ],
        },
      ],
      causa: 'A regra foi criada só na configuração em execução (runtime). O reboot carregou a permanente, que não tinha o postgresql.',
      solucao: ['sudo firewall-cmd --permanent --add-service=postgresql', 'sudo firewall-cmd --reload', 'sudo firewall-cmd --list-services   # conferir'],
    },
  ],
  cola: [
    ['sudo ss -tlnp', 'o que está escutando'],
    ['sudo ufw status numbered', 'regras do ufw, numeradas'],
    ['sudo ufw allow OpenSSH  ·  sudo ufw enable', 'liberar o SSH e ligar'],
    ['sudo ufw allow from 10.0.2.0/24 to any port 5432 proto tcp', 'porta só para uma rede'],
    ['sudo ufw delete 3  ·  sudo ufw insert 1 deny from IP', 'remover / colocar no topo'],
    ['sudo firewall-cmd --list-all', 'zona e regras (firewalld)'],
    ['sudo firewall-cmd --permanent --add-service=http && sudo firewall-cmd --reload', 'liberar de forma permanente'],
    ['sudo nft list ruleset', 'as regras de verdade, no kernel'],
  ],
  quiz: [
    { texto: 'Regra 1: allow 80. Regra 2: deny from 203.0.113.66. Esse IP acessa a porta 80?', opcoes: ['Não, ele está bloqueado', 'Sim: a regra 1 casa primeiro', 'Depende da política padrão', 'Só por HTTPS'], certa: 1, explica: 'A primeira regra que casa decide. Coloque bloqueios no topo (ufw insert 1).' },
    { texto: 'Num servidor remoto, o primeiro passo antes de ufw enable é:', opcoes: ['ufw default deny', 'ufw allow OpenSSH', 'reiniciar o sshd', 'ufw reload'], certa: 1, explica: 'Sem liberar o SSH, a sua sessão cai.' },
    { texto: 'No Rocky, firewall-cmd --add-service=http sem --permanent:', opcoes: ['Não funciona', 'Vale até o próximo reload ou reboot', 'Vale para sempre', 'Precisa de reboot para valer'], certa: 1, explica: 'Runtime e permanente são separados. Use --permanent e depois --reload.' },
    { texto: 'Política padrão deny na entrada significa:', opcoes: ['Nada entra, nem o que foi liberado', 'Só entra o que alguma regra liberar', 'Bloqueia só a internet', 'Bloqueia a saída'], certa: 1, explica: 'É a base de todo firewall bem feito: fechado por padrão.' },
  ],
}
