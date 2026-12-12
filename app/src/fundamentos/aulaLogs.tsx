import { useMemo, useState } from 'react'
import { Classificar, Ordenar } from './Interativos'
import { praticaSistema } from './praticaShell'
import { ShellSistema, type Entrada } from './sistema'
import type { Aula } from './tipos'

const JOURNAL: Entrada[] = [
  { t: 'Dec 11 23:58:02', unit: 'cron', prio: 6, msg: '(root) CMD (/usr/local/bin/backup.sh)', boot: -1 },
  { t: 'Dec 12 03:14:09', unit: 'systemd', prio: 6, msg: 'Reached target reboot.target - System Reboot.', boot: -1 },
  { t: 'Dec 12 03:15:40', unit: 'kernel', prio: 6, kernel: true, msg: 'Linux version 6.1.0-28-amd64 (debian-kernel@lists.debian.org)' },
  { t: 'Dec 12 03:15:41', unit: 'kernel', prio: 4, kernel: true, msg: 'ACPI Warning: SystemIO range 0x0000000000000B00 conflicts with OpRegion' },
  { t: 'Dec 12 03:15:44', unit: 'ssh', prio: 6, msg: 'Server listening on 0.0.0.0 port 22.' },
  { t: 'Dec 12 03:15:45', unit: 'nginx', prio: 6, msg: 'Started nginx.service - A high performance web server and a reverse proxy server.' },
  { t: 'Dec 12 07:02:13', unit: 'ssh', prio: 6, msg: 'Failed password for invalid user admin from 91.200.81.4 port 40112 ssh2' },
  { t: 'Dec 12 07:02:19', unit: 'ssh', prio: 6, msg: 'Failed password for root from 91.200.81.4 port 40144 ssh2' },
  { t: 'Dec 12 08:00:01', unit: 'cron', prio: 6, msg: '(app) CMD (/opt/app/limpa-cache.sh)' },
  { t: 'Dec 12 08:41:30', unit: 'ssh', prio: 6, msg: 'Accepted publickey for marina from 10.0.1.21 port 52200 ssh2' },
  { t: 'Dec 12 09:02:11', unit: 'nginx', prio: 3, msg: '*4521 connect() failed (111: Connection refused) while connecting to upstream, upstream: "http://127.0.0.1:8080/"' },
  { t: 'Dec 12 09:02:12', unit: 'api', prio: 2, msg: 'FATAL: could not connect to database at db-01:5432 (timeout)' },
  { t: 'Dec 12 09:02:12', unit: 'api', prio: 3, msg: "api.service: Main process exited, code=exited, status=1/FAILURE" },
  { t: 'Dec 12 09:02:17', unit: 'api', prio: 6, msg: 'api.service: Scheduled restart job, restart counter is at 1.' },
  { t: 'Dec 12 09:02:18', unit: 'api', prio: 6, msg: 'Started api.service - API da loja.' },
]

const FILTROS = [
  { id: 'u-api', rotulo: '-u api', args: ['-u', 'api'], grupo: 'u' },
  { id: 'u-ssh', rotulo: '-u ssh', args: ['-u', 'ssh'], grupo: 'u' },
  { id: 'u-nginx', rotulo: '-u nginx', args: ['-u', 'nginx'], grupo: 'u' },
  { id: 'p', rotulo: '-p err', args: ['-p', 'err'], grupo: 'p' },
  { id: 'b', rotulo: '-b', args: ['-b'], grupo: 'b' },
  { id: 'b1', rotulo: '-b -1', args: ['-b', '-1'], grupo: 'b' },
  { id: 'since', rotulo: '--since "09:00"', args: ['--since', '09:00'], grupo: 's' },
  { id: 'k', rotulo: '-k', args: ['-k'], grupo: 'k' },
  { id: 'g', rotulo: '-g "failed"', args: ['-g', 'failed'], grupo: 'g' },
]
const EXPLICA: Record<string, string> = {
  u: '-u filtra por serviço (unit). É o filtro que você mais vai usar.',
  p: '-p err mostra só err e o que é mais grave (crit, alert, emerg).',
  b: '-b é o boot atual; -b -1, o anterior. Ótimo para "o que aconteceu antes de reiniciar?".',
  s: '--since aceita horários e expressões como "1 hour ago" ou "yesterday".',
  k: '-k são só as mensagens do kernel: o mesmo que o dmesg, com data e hora.',
  g: '-g procura um texto (expressão regular) dentro das mensagens.',
}

function Filtros() {
  const [ativos, setAtivos] = useState<string[]>(['p', 'b'])
  const sh = useMemo(() => new ShellSistema({ host: 'loja-01', journal: JOURNAL }), [])
  const usados = FILTROS.filter((f) => ativos.includes(f.id))
  const args = usados.flatMap((f) => f.args)
  const saida = sh.rodar(`sudo journalctl ${args.map((x) => (x.includes(' ') || x.includes(':') ? `"${x}"` : x)).join(' ')}`).trimEnd()
  const trocar = (f: (typeof FILTROS)[number]) => {
    if (ativos.includes(f.id)) setAtivos(ativos.filter((x) => x !== f.id))
    else setAtivos([...ativos.filter((x) => FILTROS.find((y) => y.id === x)?.grupo !== f.grupo), f.id])
  }
  const ultimo = usados[usados.length - 1]
  return (
    <div className="vis filtros-journal">
      <div className="mf-linha">
        <span className="mf-cmd">journalctl</span>
        {FILTROS.map((f) => <button key={f.id} className={`mf-filtro ${ativos.includes(f.id) ? 'ativo' : ''}`} onClick={() => trocar(f)}>{f.rotulo}</button>)}
      </div>
      <pre className="tela-mini fj-saida">{saida.split('\n').map((l, i) => <span key={i} className={/FATAL|failed|FAILURE|refused/i.test(l) ? 'ruim' : /Failed password/.test(l) ? 'aviso' : ''}>{l}{'\n'}</span>)}</pre>
      <p className="lab-evento">{ultimo ? EXPLICA[ultimo.grupo] : 'Sem filtro, o journalctl mostra tudo desde o começo: milhares de linhas. Combine os filtros.'}</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaSistema({
  abertura: 'Às 9h02 a loja ficou fora do ar por alguns segundos. Use os logs para contar o que aconteceu.',
  host: 'loja-01',
  journal: JOURNAL,
  servicos: { api: { descricao: 'API da loja', ativo: true, habilitado: true, processos: [{ user: 'app', cmd: '/opt/api/bin/api --port 8080', cpu: 1, mem: 6, rss: 230 }] } },
  arquivos: {
    '/var/log/auth.log': 'Dec 12 07:02:13 loja-01 sshd[2211]: Failed password for invalid user admin from 91.200.81.4 port 40112 ssh2\nDec 12 07:02:19 loja-01 sshd[2215]: Failed password for root from 91.200.81.4 port 40144 ssh2\nDec 12 08:41:30 loja-01 sshd[3011]: Accepted publickey for marina from 10.0.1.21 port 52200 ssh2\n',
    '/var/log/nginx/error.log': '2026/12/12 09:02:11 [error] 811#811: *4521 connect() failed (111: Connection refused) while connecting to upstream, client: 177.12.4.9, server: loja.acme.cloud, request: "GET /api/carrinho HTTP/1.1", upstream: "http://127.0.0.1:8080/api/carrinho"\n',
    '/var/log/syslog': 'Dec 12 09:02:12 loja-01 api[2290]: FATAL: could not connect to database at db-01:5432 (timeout)\n',
  },
  tarefas: [
    { texto: 'Veja só os erros do boot atual', comando: 'journalctl -p err -b', combina: /journalctl\s+.*-p\s+(err|3)/ },
    { texto: 'Leia o log da API', comando: 'journalctl -u api', combina: /journalctl\s+.*-u\s+api/ },
    { texto: 'Veja o que aconteceu a partir das 9h', comando: 'journalctl --since "09:00"', combina: /journalctl\s+.*--since/ },
    { texto: 'Confira o log de erro do nginx', comando: 'sudo tail /var/log/nginx/error.log', combina: /(tail|cat|less|grep).*\/var\/log\/nginx\/error\.log/ },
    { texto: 'Procure tentativas de login falhas', comando: 'sudo grep "Failed password" /var/log/auth.log', combina: /grep\s+.*Failed.*\/var\/log\/auth\.log|journalctl\s+.*-u\s+ssh/ },
    { texto: 'Veja quanto espaço o journal ocupa', comando: 'journalctl --disk-usage', combina: /journalctl\s+--disk-usage/ },
  ],
})

export const aulaLogs: Aula = {
  id: 'logs',
  numero: 5,
  titulo: 'Logs',
  resumo: 'Onde o sistema conta o que aconteceu, e como achar a linha que importa no meio de milhares.',
  aprende: ['journalctl e seus filtros', 'níveis de severidade', '/var/log e os arquivos de texto', 'logs que enchem o disco', 'logrotate'],
  minutos: 10,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M5 4h14v16H5z" /><path d="M8 8h8M8 12h8M8 16h5" /><circle cx="17" cy="17" r="3.2" fill="var(--fundo, #121315)" /><path d="m19.3 19.3 2 2" /></svg>
  ),
  antes: ['systemd', 'texto'],
  secoes: [
    { id: 'filtros', titulo: 'journalctl: filtrar é tudo', conteudo: (<><p>O systemd junta os logs de todos os serviços e do kernel num lugar só, o <b>journal</b>. O segredo é filtrar. Combine os filtros e conte a história das 9h02:</p><Filtros /></>) },
    {
      id: 'severidade', titulo: 'Os níveis de severidade',
      conteudo: (
        <>
          <p>Toda mensagem tem uma severidade. Coloque da mais grave para a menos grave:</p>
          <Ordenar
            instrucao="Da mais grave para a menos grave."
            itens={[
              { id: 'emerg', texto: 'emerg (0)', explica: 'o sistema está inutilizável' },
              { id: 'alert', texto: 'alert (1)', explica: 'precisa de ação imediata' },
              { id: 'crit', texto: 'crit (2)', explica: 'condição crítica, como um disco falhando' },
              { id: 'err', texto: 'err (3)', explica: 'erro: algo não funcionou' },
              { id: 'warning', texto: 'warning (4)', explica: 'aviso: ainda funciona, mas atenção' },
              { id: 'notice', texto: 'notice (5)', explica: 'normal, mas digno de nota' },
              { id: 'info', texto: 'info (6)', explica: 'informação do dia a dia' },
              { id: 'debug', texto: 'debug (7)', explica: 'detalhes para quem está desenvolvendo' },
            ]}
          />
          <p className="vis-nota">O <code>-p</code> mostra o nível escolhido <b>e todos os mais graves</b>: <code>-p warning</code> traz warning, err, crit, alert e emerg.</p>
        </>
      ),
    },
    {
      id: 'onde', titulo: 'Onde olhar',
      conteudo: (
        <>
          <p>Nem tudo vai para o journal: muitos programas ainda escrevem seus próprios arquivos em <code>/var/log</code>. Para cada pergunta, onde você olha primeiro?</p>
          <Classificar
            instrucao="Escolha o lugar."
            grupos={[
              { id: 'auth', nome: 'auth.log / secure', cor: '#F0453A' },
              { id: 'nginx', nome: '/var/log/nginx/', cor: '#5FC48A' },
              { id: 'ju', nome: 'journalctl -u serviço', cor: '#FF6B1A' },
              { id: 'k', nome: 'journalctl -k (kernel)', cor: '#7DA3C8' },
            ]}
            itens={[
              { texto: 'Quem entrou no servidor por SSH ontem?', grupo: 'auth', explica: 'Logins, sudo e falhas de senha ficam no log de autenticação.' },
              { texto: 'Por que o site responde 502 para alguns clientes?', grupo: 'nginx', explica: 'O error.log do nginx diz que o upstream (a aplicação) recusou a conexão.' },
              { texto: 'Por que o serviço da API não sobe?', grupo: 'ju', explica: 'A saída do programa e as mensagens do systemd sobre ele.' },
              { texto: 'O disco deu erro de leitura? Algum processo foi morto por falta de memória?', grupo: 'k', explica: 'Erros de hardware, de disco e o OOM killer são mensagens do kernel.' },
            ]}
          />
        </>
      ),
    },
    {
      id: 'espaco', titulo: 'Logs também enchem o disco',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>sudo du -sh /var/log/* | sort -h</code></td><td>o que está grande em /var/log</td></tr>
            <tr><td><code>journalctl --disk-usage</code></td><td>quanto o journal ocupa</td></tr>
            <tr><td><code>sudo journalctl --vacuum-size=500M</code></td><td>apaga o journal antigo até sobrar 500 MB</td></tr>
            <tr><td><code>SystemMaxUse=1G</code> em /etc/systemd/journald.conf</td><td>limite permanente</td></tr>
            <tr><td><code>/etc/logrotate.d/</code></td><td>o logrotate gira os arquivos de texto: renomeia (error.log.1), comprime (.gz) e apaga os velhos</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Log geral do sistema em texto', '/var/log/syslog', '/var/log/messages'],
    ['Log de autenticação', '/var/log/auth.log', '/var/log/secure'],
    ['Journal salvo no disco?', 'sim, em /var/log/journal (Debian 12+)', 'sim, em /var/log/journal'],
    ['Quem pode ler todo o journal', 'grupos adm e systemd-journal', 'grupos wheel, adm e systemd-journal'],
  ],
  investigacoes: [
    {
      titulo: 'O disco encheu de log',
      sintoma: 'Alerta de disco: / está em 97%. Ninguém subiu nada novo no servidor.',
      quem: 'Monitoramento',
      etapas: [
        {
          pergunta: 'Onde está o volume?',
          opcoes: [
            { cmd: 'sudo du -xh --max-depth=1 / | sort -h | tail -3', saida: '1.9G\t/usr\n4.2G\t/var\n7.1G\t/', nota: '/var é o maior. Num servidor, /var costuma ser log, banco ou cache.', certa: true },
          ],
        },
        {
          pergunta: 'Dentro de /var:',
          opcoes: [
            { cmd: 'sudo du -sh /var/log/* | sort -h | tail -3', saida: '52M\t/var/log/nginx\n210M\t/var/log/syslog.1\n3.8G\t/var/log/journal', nota: 'O journal tem 3,8 GB. Um serviço em laço de erro pode escrever milhares de linhas por minuto.', certa: true },
          ],
        },
        {
          pergunta: 'Quem está escrevendo tanto?',
          opcoes: [
            { cmd: 'journalctl --since "1 hour ago" | awk \'{print $5}\' | sort | uniq -c | sort -rn | head -3', saida: '  48210 api[2290]:\n    120 nginx[811]:\n     14 sshd[688]:', nota: 'A API escreveu 48 mil linhas na última hora: ela está reiniciando em laço (Restart=always) sem conseguir falar com o banco.', certa: true },
          ],
        },
        {
          pergunta: 'Como liberar espaço agora?',
          opcoes: [
            { cmd: 'sudo journalctl --vacuum-size=500M', saida: 'Vacuuming done, freed 3.3G of archived journals from /var/log/journal/9fe7….', nota: 'O jeito certo de limpar o journal. Nunca apague arquivos de /var/log/journal com rm.', certa: true },
            { cmd: 'sudo rm -rf /var/log/*', saida: '', nota: 'Apaga também os logs que você precisa para investigar, e pode quebrar serviços que esperam encontrar suas pastas ali.' },
          ],
        },
      ],
      causa: 'A API estava caindo e reiniciando em laço, e cada tentativa enchia o journal. O disco foi junto.',
      solucao: ['sudo journalctl --vacuum-size=500M', 'SystemMaxUse=1G em /etc/systemd/journald.conf', 'corrigir a causa: a API sem acesso ao banco (e RestartSec= maior na unit)'],
    },
  ],
  cola: [
    ['journalctl -u nome', 'o log de um serviço'],
    ['journalctl -p err -b', 'só erros, deste boot'],
    ['journalctl -b -1', 'o boot anterior (antes de reiniciar)'],
    ['journalctl --since "1 hour ago"', 'por período'],
    ['journalctl -f  ·  -u nome -f', 'acompanhar ao vivo'],
    ['journalctl -k', 'mensagens do kernel'],
    ['sudo tail -f /var/log/nginx/error.log', 'log em arquivo, ao vivo'],
    ['sudo journalctl --vacuum-size=500M', 'limpar o journal'],
  ],
  quiz: [
    { texto: 'O servidor reiniciou sozinho de madrugada. Onde ver o que aconteceu antes?', opcoes: ['journalctl -b', 'journalctl -b -1', 'dmesg', '/var/log/boot.log'], certa: 1, explica: '-b -1 é o boot anterior: as últimas linhas mostram o que veio antes da queda.' },
    { texto: '"journalctl -p warning" mostra:', opcoes: ['Só warnings', 'warning e tudo que é mais grave', 'Tudo menos warnings', 'warning e tudo que é menos grave'], certa: 1, explica: 'O filtro inclui o nível escolhido e os mais graves.' },
    { texto: 'Qual o jeito certo de liberar espaço do journal?', opcoes: ['rm -rf /var/log/journal', 'journalctl --vacuum-size=500M', 'reiniciar o journald', 'apagar o /var/log/syslog'], certa: 1, explica: 'O vacuum apaga os arquivos antigos de forma segura.' },
    { texto: 'No Rocky, qual o equivalente do /var/log/auth.log?', opcoes: ['/var/log/messages', '/var/log/secure', '/var/log/audit', '/var/log/login'], certa: 1, explica: 'O log de autenticação do Rocky é o secure.' },
  ],
}
