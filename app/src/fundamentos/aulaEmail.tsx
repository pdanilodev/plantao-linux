import { useState } from 'react'
import { praticaServicos } from './praticaShell'
import type { Aula } from './tipos'

// ---------- a viagem de um e-mail ----------

const ETAPAS = [
  { no: 'Thunderbird da Ana', prot: 'SMTP 587 + senha', txt: 'O programa de e-mail entrega a mensagem ao servidor da empresa pela porta 587 (submission), autenticado e com TLS.' },
  { no: 'Postfix (mail.acme.cloud)', prot: 'fila', txt: 'O Postfix coloca a mensagem na fila. Se o destino for de fora, ele precisa descobrir quem recebe e-mail por aquele domínio.' },
  { no: 'DNS', prot: 'MX de gmail.com', txt: 'Pergunta o registro MX do domínio do destinatário: gmail-smtp-in.l.google.com, prioridade 5.' },
  { no: 'MX do Google', prot: 'SMTP 25', txt: 'Conecta na porta 25 do MX e entrega. O servidor de lá confere SPF, DKIM e DMARC antes de aceitar.' },
  { no: 'Caixa do destinatário', prot: 'IMAP 993', txt: 'Do outro lado, o Dovecot (ou o Gmail) guarda a mensagem, e o leitor busca por IMAP. O POP3, mais antigo, baixa e apaga do servidor.' },
]

function Viagem() {
  const [i, setI] = useState(0)
  return (
    <div className="vis viagem-email">
      <div className="ve-trilha">
        {ETAPAS.map((e, k) => (
          <button key={e.no} className={`ve-no ${k === i ? 'ativo' : ''} ${k < i ? 'feito' : ''}`} onClick={() => setI(k)}>
            <b>{e.no}</b><small>{e.prot}</small>
          </button>
        ))}
      </div>
      <p className="lab-evento">{ETAPAS[i].txt}</p>
      <div className="lab-eventos"><button className="botao pequeno" disabled={i === 0} onClick={() => setI(i - 1)}>←</button><button className="botao pequeno principal" disabled={i === ETAPAS.length - 1} onClick={() => setI(i + 1)}>Próximo →</button></div>
    </div>
  )
}

// ---------- SPF, DKIM e DMARC ----------

const REMETENTES = [
  { nome: 'o relay oficial (smtp.relay.acme.cloud)', spf: true, dkim: true },
  { nome: 'um servidor novo, esquecido no SPF', spf: false, dkim: true },
  { nome: 'o sistema de boletos, sem DKIM configurado', spf: true, dkim: false },
  { nome: 'um golpista se passando por @acme.cloud', spf: false, dkim: false },
]

function Autenticacao() {
  const [r, setR] = useState(REMETENTES[0])
  const [politica, setPolitica] = useState<'none' | 'quarantine' | 'reject'>('reject')
  const passa = r.spf || r.dkim
  const destino = passa ? 'caixa de entrada' : politica === 'none' ? 'caixa de entrada (mas o relatório DMARC avisa você)' : politica === 'quarantine' ? 'spam' : 'recusado'
  return (
    <div className="vis autentica">
      <div className="cam-exemplos">{REMETENTES.map((x) => <button key={x.nome} className={r === x ? 'ativo' : ''} onClick={() => setR(x)}>{x.nome}</button>)}</div>
      <div className="au-checks">
        <div className={r.spf ? 'ok' : 'nao'}><b>SPF</b><span>{r.spf ? 'o IP está autorizado no TXT do domínio' : 'o IP não está no v=spf1 do domínio'}</span></div>
        <div className={r.dkim ? 'ok' : 'nao'}><b>DKIM</b><span>{r.dkim ? 'a assinatura confere com a chave publicada no DNS' : 'sem assinatura válida'}</span></div>
        <div className={passa ? 'ok' : 'nao'}><b>DMARC</b><span>{passa ? 'passou (basta SPF ou DKIM alinhado)' : `falhou: a política p=${politica} decide`}</span></div>
      </div>
      <div className="fw-controles"><span>_dmarc.acme.cloud:</span>{(['none', 'quarantine', 'reject'] as const).map((p) => <label key={p}><input type="radio" name="dmarc" checked={politica === p} onChange={() => setPolitica(p)} /> p={p}</label>)}</div>
      <p className={`lab-evento ${passa ? '' : 'ruim'}`}><b>Destino: {destino}.</b></p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaServicos({
  abertura: 'Desde a migração para a nuvem nova, os e-mails de "pedido confirmado" da loja não chegam aos clientes. O servidor de envio é o mail-01 (Debian, Postfix). A empresa tem um relay: smtp.relay.acme.cloud, porta 587.',
  host: 'mail-01',
  postfix: {
    fila: [
      { id: '4B2F81E0A3*', tam: 1820, de: 'pedidos@acme.cloud', para: 'cliente.ana@gmail.com', dominio: 'gmail.com', mx: 'gmail-smtp-in.l.google.com[142.250.0.27]' },
      { id: '7C91A2E0B1*', tam: 1794, de: 'pedidos@acme.cloud', para: 'joao.p@gmail.com', dominio: 'gmail.com', mx: 'gmail-smtp-in.l.google.com[142.250.0.27]' },
      { id: '9D04C3E0F7*', tam: 1811, de: 'pedidos@acme.cloud', para: 'compras@empresa-x.com.br', dominio: 'empresa-x.com.br', mx: 'mx.empresa-x.com.br[200.160.7.10]' },
    ],
  },
  resolv: ['nameserver 10.0.2.3'],
  mundo: {
    '10.0.2.3': { nome: 'dns-interno', dns: true, ms: 0.5, portas: [53] },
    '10.0.2.25': { nome: 'smtp.relay.acme.cloud', ms: 0.8, portas: [587] },
    '142.250.0.27': { nome: 'gmail-smtp-in.l.google.com', ms: 14, portas: [25], filtradas: [25] },
  },
  zonas: {
    'gmail.com': { MX: ['5 gmail-smtp-in.l.google.com', '10 alt1.gmail-smtp-in.l.google.com'] },
    'gmail-smtp-in.l.google.com': { A: ['142.250.0.27'] },
    'smtp.relay.acme.cloud': { A: ['10.0.2.25'] },
    'acme.cloud': { MX: ['10 mail.acme.cloud'], TXT: ['v=spf1 include:relay.acme.cloud -all'] },
    '_dmarc.acme.cloud': { TXT: ['v=DMARC1; p=quarantine; rua=mailto:dmarc@acme.cloud'] },
  },
  arquivos: {
    '/var/log/mail.log': { c: 'Dec 12 08:41:07 mail-01 postfix/pickup[4410]: 4B2F81E0A3: uid=33 from=<pedidos@acme.cloud>\nDec 12 08:41:37 mail-01 postfix/smtp[4415]: 4B2F81E0A3: to=<cliente.ana@gmail.com>, relay=none, delay=30, delays=0.01/0.01/30/0, dsn=4.4.1, status=deferred (connect to gmail-smtp-in.l.google.com[142.250.0.27]:25: Connection timed out)\nDec 12 09:02:11 mail-01 postfix/smtp[4581]: 7C91A2E0B1: to=<joao.p@gmail.com>, relay=none, delay=30, delays=0.01/0.01/30/0, dsn=4.4.1, status=deferred (connect to gmail-smtp-in.l.google.com[142.250.0.27]:25: Connection timed out)\nDec 12 09:14:52 mail-01 postfix/smtp[4702]: 9D04C3E0F7: to=<compras@empresa-x.com.br>, relay=none, delay=30, delays=0.01/0.01/30/0, dsn=4.4.1, status=deferred (connect to mx.empresa-x.com.br[200.160.7.10]:25: Connection timed out)\n', dono: 'root', perm: '-rw-r-----', grupo: 'adm' },
  },
  tarefas: [
    { texto: 'Veja a fila de saída', comando: 'mailq', combina: /^(mailq|postqueue\s+-p)/ },
    { texto: 'Procure os adiamentos no log', comando: 'sudo grep deferred /var/log/mail.log', combina: /^sudo\s+(grep|tail|less).*\/var\/log\/mail\.log/ },
    { texto: 'Quem recebe e-mail do gmail.com?', comando: 'dig +short MX gmail.com', combina: /^(dig|host)\s+.*MX\s+gmail\.com|^(dig|host)\s+.*gmail\.com.*MX/i },
    { texto: 'Teste a porta 25 do MX', comando: 'nc -zv gmail-smtp-in.l.google.com 25', combina: /^nc\s+.*gmail-smtp-in\S*\s+25/ },
    { texto: 'Teste a porta 587 do relay da empresa', comando: 'nc -zv smtp.relay.acme.cloud 587', combina: /^nc\s+.*smtp\.relay\.acme\.cloud\s+587/ },
    { texto: 'Veja se o Postfix usa algum relay', comando: 'postconf relayhost', combina: /^postconf\s+(-n|relayhost)/ },
    { texto: 'Mande tudo pelo relay', comando: "sudo postconf -e 'relayhost = [smtp.relay.acme.cloud]:587'", combina: /^sudo\s+postconf\s+-e\s+['"]?relayhost\s*=\s*\[?smtp\.relay\.acme\.cloud\]?:587/ },
    { texto: 'Aplique', comando: 'sudo systemctl reload postfix', combina: /^sudo\s+(systemctl\s+(reload|restart)\s+postfix|postfix\s+reload)/ },
    { texto: 'Peça para tentar a fila agora', comando: 'sudo postqueue -f', combina: /^sudo\s+postqueue\s+-f/ },
    { texto: 'Confira a fila', comando: 'mailq', combina: /^(mailq|postqueue\s+-p)/ },
    { texto: 'Veja o SPF do domínio', comando: 'dig +short TXT acme.cloud', combina: /^(dig|host)\s+.*TXT\s+acme\.cloud|^(dig|host)\s+.*acme\.cloud.*TXT/i },
  ],
})

export const aulaEmail: Aula = {
  id: 'email',
  numero: 4,
  titulo: 'E-mail: SMTP e IMAP',
  resumo: 'Por onde um e-mail passa, por que ele fica na fila, e por que cai no spam.',
  aprende: ['SMTP, IMAP e POP', 'Postfix: fila e relayhost', 'Dovecot', 'MX, SPF, DKIM e DMARC', 'ler o mail.log'],
  minutos: 13,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="m3.5 6 8.5 7 8.5-7" /></svg>
  ),
  antes: ['dns', 'logs'],
  secoes: [
    { id: 'viagem', titulo: 'A viagem de um e-mail', conteudo: (<><p>Um e-mail passa por vários servidores, cada trecho com um protocolo. Siga um:</p><Viagem /></>) },
    {
      id: 'postfix', titulo: 'Postfix e Dovecot',
      conteudo: (
        <>
          <p>O <b>Postfix</b> é o MTA: recebe, enfileira e entrega mensagens por SMTP. O <b>Dovecot</b> guarda as caixas e as entrega aos leitores por IMAP. Num servidor que só envia (notificações de um sistema), basta o Postfix, de preferência mandando tudo para um relay.</p>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><code>mailq</code></td><td>a fila, com o motivo de cada adiamento</td></tr>
              <tr><td><code>postconf -n</code> · <code>postconf -e 'x = y'</code></td><td>ver o que foi mudado do padrão · mudar o main.cf</td></tr>
              <tr><td><code>relayhost = [smtp.relay]:587</code></td><td>entregar tudo a outro servidor em vez de procurar o MX</td></tr>
              <tr><td><code>postqueue -f</code> · <code>postsuper -d ID</code></td><td>tentar de novo agora · apagar uma mensagem da fila</td></tr>
              <tr><td><code>/var/log/mail.log</code></td><td><code>status=sent</code>, <code>deferred</code> (vai tentar de novo) ou <code>bounced</code> (desistiu)</td></tr>
            </tbody>
          </table>
          <p className="vis-nota">Muitos provedores de nuvem bloqueiam a saída pela porta 25 para evitar spam. Um servidor que manda direto para o MX fica com a fila crescendo em silêncio.</p>
        </>
      ),
    },
    { id: 'spam', titulo: 'Por que cai no spam', conteudo: (<><p>Quem recebe confere se o servidor podia mesmo mandar em nome do seu domínio. Escolha quem enviou:</p><Autenticacao /></>) },
  ],
  pratica,
  diferencas: [
    ['MTA padrão', 'nenhum instalado (exim4 em algumas instalações)', 'postfix'],
    ['Log', '/var/log/mail.log', 'journalctl -u postfix (ou /var/log/maillog)'],
    ['Configurar', 'dpkg-reconfigure postfix, depois main.cf', 'direto no /etc/postfix/main.cf'],
    ['SELinux', 'não se aplica', 'mudar portas pede semanage port'],
  ],
  investigacoes: [
    {
      titulo: 'Os e-mails da empresa caem no spam do Gmail',
      sintoma: 'Desde ontem, as notas fiscais enviadas pelo sistema novo caem no spam de todos os clientes que usam Gmail.',
      quem: 'Financeiro',
      etapas: [
        {
          pergunta: 'O que o Gmail diz da mensagem? (cabeçalho "Mostrar original")',
          opcoes: [
            { cmd: '# Authentication-Results do cabeçalho', saida: 'spf=fail (google.com: domain of nf@acme.cloud does not designate 198.51.100.40 as permitted sender)\ndkim=none\ndmarc=fail (p=QUARANTINE)', nota: 'O IP 198.51.100.40 (o servidor do sistema novo) não está autorizado, e a mensagem não tem assinatura DKIM.', certa: true },
          ],
        },
        {
          pergunta: 'O que diz o SPF do domínio?',
          opcoes: [
            { cmd: 'dig +short TXT acme.cloud', saida: '"v=spf1 include:relay.acme.cloud -all"', nota: 'Só o relay pode mandar. O sistema novo manda direto, por fora dele.', certa: true },
          ],
        },
      ],
      causa: 'O sistema novo envia direto, de um IP que não está no SPF, e sem DKIM. Com DMARC em quarantine, o Gmail manda para o spam.',
      solucao: ['configurar o sistema novo para usar o relay oficial (relayhost)', 'ou incluir o IP no SPF e assinar com DKIM (opendkim)', 'acompanhar os relatórios DMARC (rua=)'],
    },
  ],
  cola: [
    ['mailq', 'a fila de saída'],
    ['sudo grep -E "deferred|bounced" /var/log/mail.log', 'o que não foi entregue'],
    ['postconf -n', 'configuração alterada'],
    ["sudo postconf -e 'relayhost = [host]:587'", 'mandar por um relay'],
    ['sudo postqueue -f', 'tentar a fila agora'],
    ['dig +short MX dominio · dig +short TXT dominio', 'MX e SPF'],
    ["echo teste | mail -s 'assunto' alguem@dominio", 'mandar um e-mail de teste'],
  ],
  quiz: [
    { texto: 'Qual registro DNS diz quem recebe e-mail de um domínio?', opcoes: ['A', 'MX', 'SPF', 'PTR'], certa: 1, explica: 'MX, com prioridade (menor primeiro).' },
    { texto: 'status=deferred no mail.log significa:', opcoes: ['Entregue', 'O Postfix vai tentar de novo mais tarde', 'Recusado para sempre', 'Spam'], certa: 1, explica: 'Bounced é que desistiu.' },
    { texto: 'Qual porta um leitor usa para buscar mensagens com segurança?', opcoes: ['25', '587', '993', '110'], certa: 2, explica: 'IMAP sobre TLS. 25 e 587 são de envio; 110 é POP3 sem TLS.' },
    { texto: 'O SPF autoriza o quê?', opcoes: ['Quem pode ler a caixa', 'Quais servidores podem enviar em nome do domínio', 'A senha do usuário', 'O tamanho máximo'], certa: 1, explica: 'É um TXT que lista os IPs ou servidores permitidos.' },
  ],
}
