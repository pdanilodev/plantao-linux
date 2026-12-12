import { useState } from 'react'
import { praticaServicos } from './praticaShell'
import { seletorCasa } from './servicos'
import type { Aula } from './tipos'

// ---------- seletor facility.severidade ----------

const MENSAGENS = [
  { fac: 'auth', sev: 'notice', txt: 'sshd: Accepted publickey for marina from 10.0.2.100' },
  { fac: 'authpriv', sev: 'warning', txt: 'sudo: diego : 3 incorrect password attempts' },
  { fac: 'kern', sev: 'err', txt: 'kernel: EXT4-fs error (device sda1): ext4_find_entry' },
  { fac: 'mail', sev: 'info', txt: 'postfix/smtp: 4B2F81E0A3: status=sent' },
  { fac: 'cron', sev: 'info', txt: 'CRON: (root) CMD (/usr/local/bin/backup.sh)' },
  { fac: 'daemon', sev: 'crit', txt: 'nginx: worker process exited on signal 9' },
  { fac: 'local0', sev: 'debug', txt: 'app: cache hit para /produtos' },
  { fac: 'user', sev: 'err', txt: 'marina: teste do plantão' },
]
const SELETORES = ['*.*', '*.err', 'auth,authpriv.*', '*.info;mail.none;cron.none', 'kern.crit', 'local0.*', '*.=info']

function Seletor() {
  const [s, setS] = useState('*.err')
  return (
    <div className="vis seletor-syslog">
      <div className="cam-exemplos">{SELETORES.map((x) => <button key={x} className={s === x ? 'ativo' : ''} onClick={() => setS(x)}><code>{x}</code></button>)}</div>
      <input className="ec-entrada fl-entrada" value={s} onChange={(e) => setS(e.target.value)} spellCheck={false} aria-label="Seletor do rsyslog" />
      <ul className="sl-msgs">
        {MENSAGENS.map((m) => {
          const c = seletorCasa(s, m.fac, m.sev)
          return <li key={m.txt} className={c ? 'casa' : ''}><code>{m.fac}.{m.sev}</code><span>{m.txt}</span><em>{c ? 'vai' : 'fica'}</em></li>
        })}
      </ul>
      <p className="vis-nota">A severidade num seletor quer dizer "esta <b>ou mais grave</b>": <code>*.err</code> pega err, crit, alert e emerg. <code>=info</code> é só info. <code>none</code> exclui uma facility. Da mais grave para a menos: emerg, alert, crit, err, warning, notice, info, debug.</p>
    </div>
  )
}

// ---------- UDP, TCP e fila ----------

function Transporte() {
  const [modo, setModo] = useState<'udp' | 'tcp' | 'fila'>('udp')
  const [caiu, setCaiu] = useState(false)
  const perdidas = caiu && modo !== 'fila'
  return (
    <div className="vis transporte">
      <div className="cam-exemplos">
        <button className={modo === 'udp' ? 'ativo' : ''} onClick={() => setModo('udp')}><code>*.* @logs:514</code> UDP</button>
        <button className={modo === 'tcp' ? 'ativo' : ''} onClick={() => setModo('tcp')}><code>*.* @@logs:514</code> TCP</button>
        <button className={modo === 'fila' ? 'ativo' : ''} onClick={() => setModo('fila')}>TCP + fila em disco</button>
      </div>
      <div className="qd-cadeia">
        <span className="ro-no">app-04<small>rsyslog</small></span>
        <span className={`qd-fio ${caiu ? 'cortado' : ''}`}>{modo === 'udp' ? 'UDP' : 'TCP'}</span>
        <span className={`ro-no ${caiu ? 'off' : 'destino'}`}>logs-01<small>{caiu ? 'reiniciando' : 'recebendo'}</small></span>
      </div>
      <div className="lab-eventos"><button className="botao pequeno principal" onClick={() => setCaiu(!caiu)}>{caiu ? 'O servidor voltou' : 'O servidor de logs reinicia por 10 min'}</button></div>
      <p className={`lab-evento ${perdidas ? 'ruim' : ''}`}>
        {!caiu ? (modo === 'udp' ? 'UDP não confirma nada: cada linha é jogada na rede e pronto. Leve e simples.' : modo === 'tcp' ? 'TCP confirma a entrega e avisa quando a conexão cai.' : 'Com uma fila em disco (action.queue), o rsyslog guarda o que não conseguiu enviar e manda depois.')
          : modo === 'udp' ? 'Dez minutos de logs perdidos, sem nenhum aviso. Se for o horário de um ataque, a evidência sumiu.'
          : modo === 'tcp' ? 'O rsyslog segura um pouco na memória, mas a fila padrão é pequena: num período longo fora, começa a descartar.'
          : 'Tudo vai para a fila em disco e é entregue quando o servidor voltar. Nada se perde.'}
      </p>
      {modo === 'fila' && <pre className="tela-mini">{`*.* action(type="omfwd" target="logs.acme.cloud" port="514" protocol="tcp"\n         queue.type="LinkedList" queue.filename="central"\n         queue.saveOnShutdown="on" action.resumeRetryCount="-1")`}</pre>}
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaServicos({
  abertura: 'A auditoria pediu: os logs de todos os servidores precisam ir para o logs-01 (logs.acme.cloud), onde ninguém além da segurança tem acesso. Comece pelo app-04 (Debian).',
  host: 'app-04',
  rsyslog: true,
  resolv: ['nameserver 10.0.2.3'],
  sshPronto: ['admin@10.0.2.70'],
  mundo: { '10.0.2.3': { nome: 'dns-interno', dns: true, ms: 0.5, portas: [53] }, '10.0.2.70': { nome: 'logs-01', ms: 0.6, portas: [22, 514], ssh: { usuarios: ['admin'] } } },
  zonas: { 'logs.acme.cloud': { A: ['10.0.2.70'] } },
  tarefas: [
    { texto: 'Veja como o rsyslog está configurado hoje', comando: 'cat /etc/rsyslog.conf', combina: /^(cat|less|grep\s+.*)\s*\/etc\/rsyslog\.conf/ },
    { texto: 'O servidor central aceita conexões na 514?', comando: 'nc -zv logs.acme.cloud 514', combina: /^nc\s+.*logs\.acme\.cloud\s+514/ },
    { texto: 'Mande tudo para o central, por TCP', comando: "echo '*.* @@logs.acme.cloud:514' | sudo tee /etc/rsyslog.d/90-central.conf", combina: /^echo\s+['"]\S+\s+@@logs\.acme\.cloud(:514)?['"]\s*\|\s*sudo\s+tee\s+\/etc\/rsyslog\.d\/\S+\.conf/ },
    { texto: 'Valide a configuração', comando: 'sudo rsyslogd -N1', combina: /^sudo\s+rsyslogd\s+-N\s?1/ },
    { texto: 'Reinicie o rsyslog', comando: 'sudo systemctl restart rsyslog', combina: /^sudo\s+systemctl\s+restart\s+rsyslog/ },
    { texto: 'Gere uma mensagem de teste', comando: "logger -p user.err 'teste do plantao a partir do app-04'", combina: /^logger\s+/ },
    { texto: 'Confira se ela chegou lá', comando: 'ssh admin@logs.acme.cloud tail -n 2 /var/log/remoto/app-04.log', combina: /^ssh\s+admin@(logs\.acme\.cloud|10\.0\.2\.70)\s+(tail|cat|grep)/ },
  ],
})

export const aulaLogsCentral: Aula = {
  id: 'logs-central',
  numero: 6,
  titulo: 'Logs centralizados',
  resumo: 'Os logs de todas as máquinas num lugar só, longe de quem invadir uma delas.',
  aprende: ['por que centralizar', 'facility e severidade', 'rsyslog cliente e servidor', 'UDP, TCP e fila', 'TLS no transporte'],
  minutos: 10,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="9" y="15" width="6" height="5" rx="1" /><path d="M5 4h4M5 7h3M15 4h4M16 7h3M7 9v2l5 4M17 9v2l-5 4" /></svg>
  ),
  antes: ['logs', 'redes'],
  secoes: [
    {
      id: 'porque', titulo: 'Por que centralizar',
      conteudo: (
        <p>Quem invade um servidor apaga os rastros no <code>/var/log</code> dele. Se cada linha também foi mandada, na hora, para outra máquina, a evidência fica. Além disso, procurar um erro em 40 servidores é muito mais fácil num lugar só. Por baixo de ferramentas como Graylog, Loki ou Elastic, quase sempre há um <b>rsyslog</b> ou parecido encaminhando as linhas.</p>
      ),
    },
    { id: 'seletor', titulo: 'facility.severidade', conteudo: (<><p>Cada mensagem tem uma origem (facility) e uma gravidade (severidade). As regras do rsyslog escolhem mensagens por isso. Teste um seletor:</p><Seletor /></>) },
    { id: 'transporte', titulo: 'UDP, TCP e o que acontece quando o central cai', conteudo: (<><p>Uma arroba é UDP, duas são TCP. Simule uma queda:</p><Transporte /></>) },
    {
      id: 'servidor', titulo: 'O lado do servidor',
      conteudo: (
        <>
          <pre className="tela-mini">{`# /etc/rsyslog.d/10-receber.conf no logs-01\nmodule(load="imtcp")\ninput(type="imtcp" port="514")\n\ntemplate(name="PorHost" type="string" string="/var/log/remoto/%HOSTNAME%.log")\nif $fromhost-ip != "127.0.0.1" then { action(type="omfile" dynaFile="PorHost") stop }`}</pre>
          <p className="vis-nota">Para os logs não trafegarem em texto puro, use TLS (módulo gtls, porta 6514). E libere a porta no firewall do servidor só para a rede dos servidores.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Instalado por padrão', 'não no Debian 12 (só o journal): apt install rsyslog', 'sim'],
    ['Log geral', '/var/log/syslog', '/var/log/messages'],
    ['Autenticação', '/var/log/auth.log', '/var/log/secure'],
    ['Receber no servidor (SELinux)', 'não se aplica', 'porta 514 já é syslogd_port_t; outra porta pede semanage'],
  ],
  investigacoes: [
    {
      titulo: 'Logs do incidente sumiram no central',
      sintoma: 'Na investigação do acesso indevido de terça, o servidor central não tem nada do web-07 entre 02:10 e 02:40. O web-07 teve os logs locais apagados.',
      quem: 'Segurança',
      etapas: [
        {
          pergunta: 'Como o web-07 manda os logs?',
          opcoes: [
            { cmd: 'cat /etc/rsyslog.d/90-central.conf', saida: '*.* @logs.acme.cloud:514', nota: 'Uma arroba: UDP. Sem confirmação de entrega.', certa: true },
          ],
        },
        {
          pergunta: 'O que aconteceu com o central nessa janela?',
          opcoes: [
            { cmd: 'journalctl -u rsyslog --since "02:00" --until "03:00"   # no logs-01', saida: 'Dec 08 02:09:58 logs-01 systemd[1]: Stopping rsyslog.service...\nDec 08 02:41:12 logs-01 systemd[1]: Started rsyslog.service.', nota: 'O central ficou 31 minutos parado (atualização). Por UDP, tudo que foi enviado nesse tempo se perdeu.', certa: true },
          ],
        },
      ],
      causa: 'Encaminhamento por UDP, sem fila. Durante a manutenção do servidor central, todas as mensagens enviadas foram descartadas, e o atacante apagou as cópias locais.',
      solucao: ['encaminhar por TCP (@@) com fila em disco (queue.type="LinkedList", queue.filename)', 'idealmente com TLS', 'monitorar se cada servidor continua mandando logs'],
    },
  ],
  cola: [
    ["echo '*.* @@central:514' | sudo tee /etc/rsyslog.d/90-central.conf", 'encaminhar tudo por TCP'],
    ['sudo rsyslogd -N1', 'validar a configuração'],
    ['sudo systemctl restart rsyslog', 'aplicar'],
    ["logger -p auth.warning 'teste'", 'gerar uma mensagem com facility e severidade'],
    ['@ = UDP · @@ = TCP', 'no seletor de destino'],
    ['emerg alert crit err warning notice info debug', 'severidades, da mais grave para a menos'],
  ],
  quiz: [
    { texto: 'O seletor *.err pega mensagens crit?', opcoes: ['Não, só err', 'Sim: err ou mais grave', 'Só do kernel', 'Só com =err'], certa: 1, explica: 'Para só err, seria *.=err.' },
    { texto: 'Qual a diferença entre @ e @@ no rsyslog?', opcoes: ['Nenhuma', '@ é UDP, @@ é TCP', '@ é local, @@ é remoto', '@@ é criptografado'], certa: 1, explica: 'TCP confirma a entrega; criptografia é com TLS.' },
    { texto: 'Por que mandar logs para outro servidor ajuda numa invasão?', opcoes: ['Deixa o servidor mais rápido', 'O invasor apaga os logs locais, mas não os que já saíram', 'Bloqueia o atacante', 'Criptografa o disco'], certa: 1, explica: 'É o principal motivo para centralizar.' },
    { texto: 'Que comando gera uma linha de teste no syslog?', opcoes: ['echo', 'logger', 'journalctl', 'tee'], certa: 1, explica: 'logger -p facility.severidade "mensagem".' },
  ],
}
