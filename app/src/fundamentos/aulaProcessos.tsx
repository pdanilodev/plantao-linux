import { useState, type ReactElement } from 'react'
import { Classificar } from './Interativos'
import { praticaSistema } from './praticaShell'
import type { Aula } from './tipos'

// ---------- árvore de processos ----------

interface No { pid: number; nome: string; user: string; sobre: string; filhos?: No[] }
const ARVORE: No = {
  pid: 1, nome: 'systemd', user: 'root', sobre: 'O primeiro processo, criado pelo kernel no boot. Todo o resto descende dele, e é ele quem sobe e vigia os serviços.',
  filhos: [
    { pid: 688, nome: 'sshd', user: 'root', sobre: 'O servidor SSH, esperando conexões. Para cada pessoa que entra, ele cria um filho.', filhos: [
      { pid: 3011, nome: 'sshd: marina', user: 'root', sobre: 'A conexão da marina. Se este processo morrer, a sessão cai e tudo que ela rodava no terminal junto.', filhos: [
        { pid: 3040, nome: 'bash', user: 'marina', sobre: 'O shell da marina. Cada comando que ela digita vira um processo filho dele.', filhos: [
          { pid: 5120, nome: 'python3 relatorio.py', user: 'marina', sobre: 'Um script que ela rodou. O PPID dele é 3040, o bash: é assim que se descobre quem iniciou um processo.' },
        ] },
      ] },
    ] },
    { pid: 910, nome: 'nginx: master', user: 'root', sobre: 'O processo principal do nginx roda como root só para abrir a porta 80. O trabalho de verdade fica com os filhos.', filhos: [
      { pid: 911, nome: 'nginx: worker', user: 'www-data', sobre: 'Atende as requisições como www-data, um usuário sem poder. Se for invadido, o estrago é menor.' },
      { pid: 912, nome: 'nginx: worker', user: 'www-data', sobre: 'Um worker por núcleo de CPU, normalmente.' },
    ] },
    { pid: 640, nome: 'cron', user: 'root', sobre: 'Roda as tarefas agendadas. Às 3h ele criou o backup.', filhos: [
      { pid: 5300, nome: 'backup.sh', user: 'root', sobre: 'Um script de shell, filho do cron.', filhos: [
        { pid: 5301, nome: 'tar -czf …', user: 'root', sobre: 'O tar, filho do script. Matar o script nem sempre mata o tar: um filho pode ficar órfão e ser adotado pelo systemd (PID 1).' },
      ] },
    ] },
  ],
}

function Arvore() {
  const [sel, setSel] = useState<No>(ARVORE.filhos![0].filhos![0].filhos![0].filhos![0])
  const caminho = (n: No, alvo: No, acc: No[] = []): No[] | undefined => {
    if (n === alvo) return [...acc, n]
    for (const f of n.filhos ?? []) { const r = caminho(f, alvo, [...acc, n]); if (r) return r }
  }
  const cam = caminho(ARVORE, sel) ?? []
  const pai = cam[cam.length - 2]
  const desenha = (n: No, nivel: number): ReactElement => (
    <div key={n.pid} className="pa-ramo" style={{ ['--nivel' as string]: nivel }}>
      <button className={`pa-no ${sel === n ? 'ativo' : ''} ${cam.includes(n) ? 'caminho' : ''} ${n.user === 'root' ? 'root' : ''}`} onClick={() => setSel(n)}>
        <span className="pa-pid">{n.pid}</span><b>{n.nome}</b><em>{n.user}</em>
      </button>
      {n.filhos?.map((f) => desenha(f, nivel + 1))}
    </div>
  )
  return (
    <div className="vis proc-arvore">
      <div className="pa-grade">
        <div className="pa-arvore">{desenha(ARVORE, 0)}</div>
        <div className="pa-lado">
          <div className="rotulo">PID {sel.pid}</div>
          <h4>{sel.nome}</h4>
          <dl>
            <dt>PID</dt><dd>{sel.pid}</dd>
            <dt>PPID (pai)</dt><dd>{pai ? `${pai.pid} · ${pai.nome}` : '0 · o kernel'}</dd>
            <dt>usuário</dt><dd>{sel.user}</dd>
          </dl>
          <p>{sel.sobre}</p>
          <code className="pa-cmd">ps -o pid,ppid,user,cmd -p {sel.pid}</code>
        </div>
      </div>
      <p className="vis-nota">No terminal, <code>ps -ef --forest</code> ou <code>pstree -p</code> desenham essa mesma árvore.</p>
    </div>
  )
}

// ---------- sinais ----------

const SINAIS = [
  { id: 'TERM', num: 15, cmd: 'kill 5300', o: 'pede para terminar' },
  { id: 'INT', num: 2, cmd: 'Ctrl+C', o: 'interrompe (o Ctrl+C)' },
  { id: 'KILL', num: 9, cmd: 'kill -9 5300', o: 'mata na hora' },
  { id: 'HUP', num: 1, cmd: 'kill -HUP 5300', o: 'releia a configuração' },
  { id: 'STOP', num: 19, cmd: 'kill -STOP 5300', o: 'congela' },
  { id: 'CONT', num: 18, cmd: 'kill -CONT 5300', o: 'descongela' },
]

function Sinais() {
  const [estado, setEstado] = useState<'rodando' | 'parado' | 'fim-limpo' | 'fim-sujo'>('rodando')
  const [log, setLog] = useState<string[]>(['backup.sh: copiando /srv/dados (42%)…'])
  const enviar = (s: (typeof SINAIS)[number]) => {
    if (estado.startsWith('fim')) return
    if (s.id === 'TERM' || s.id === 'INT') { setEstado('fim-limpo'); setLog((l) => [...l, `→ SIG${s.id}`, 'backup.sh: recebi o sinal, terminando com calma', 'backup.sh: apagando /tmp/backup.lock', 'backup.sh: fechando o arquivo parcial', '[processo terminou, código 143]']) }
    if (s.id === 'KILL') { setEstado('fim-sujo'); setLog((l) => [...l, '→ SIGKILL', '[processo morto pelo kernel, sem chance de reagir]', '/tmp/backup.lock ficou para trás: o próximo backup vai achar que este ainda está rodando']) }
    if (s.id === 'HUP') setLog((l) => [...l, '→ SIGHUP', 'backup.sh: relendo /etc/backup.conf (destino mudou para /mnt/nas)', 'backup.sh: continuando…'])
    if (s.id === 'STOP' && estado === 'rodando') { setEstado('parado'); setLog((l) => [...l, '→ SIGSTOP', '[congelado: não usa CPU, mas continua na memória. STAT = T]']) }
    if (s.id === 'CONT' && estado === 'parado') { setEstado('rodando'); setLog((l) => [...l, '→ SIGCONT', 'backup.sh: copiando /srv/dados (43%)…']) }
  }
  return (
    <div className="vis sinais">
      <div className="si-grade">
        <div className="si-botoes">
          {SINAIS.map((s) => (
            <button key={s.id} className="lx-acao" disabled={estado.startsWith('fim')} onClick={() => enviar(s)}>
              <b>SIG{s.id}</b><span>{s.num}</span><em>{s.o}</em>
            </button>
          ))}
        </div>
        <div>
          <div className={`si-proc ${estado}`}>
            <span className="si-luz" />
            <b>backup.sh</b><span>PID 5300</span>
            <em>{estado === 'rodando' ? 'rodando (S)' : estado === 'parado' ? 'congelado (T)' : estado === 'fim-limpo' ? 'terminou limpo' : 'morto à força'}</em>
          </div>
          <pre className="tela-mini si-log">{log.join('\n')}</pre>
          {estado.startsWith('fim') && <button className="botao pequeno" onClick={() => { setEstado('rodando'); setLog(['backup.sh: copiando /srv/dados (42%)…']) }}>Rodar de novo</button>}
        </div>
      </div>
      <p className="vis-nota">Regra de ouro: primeiro <code>kill</code> (TERM), espere alguns segundos, e só use <code>kill -9</code> se o processo não sair. O KILL não deixa o programa arrumar a casa.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaSistema({
  abertura: 'O servidor de relatórios está lento desde que alguém rodou um script. Ache o culpado e resolva.',
  host: 'relatorios-01',
  processos: [
    { pid: 5120, ppid: 3040, user: 'marina', cmd: 'python3 relatorio.py --ano 2026', cpu: 97.3, mem: 18.4, rss: 720, stat: 'R', inicio: '08:12' },
    { pid: 5180, ppid: 1, user: 'postgres', cmd: 'postgres: 15/main: checkpointer', cpu: 0.4, mem: 3.1, rss: 120 },
    { pid: 5181, ppid: 1, user: 'postgres', cmd: 'postgres: 15/main: walwriter', cpu: 0.2, mem: 1.0, rss: 40 },
  ],
  servicos: { nginx: { descricao: 'A high performance web server and a reverse proxy server', ativo: true, habilitado: true, processos: [{ user: 'root', cmd: 'nginx: master process /usr/sbin/nginx', cpu: 0, mem: 0.2, rss: 8 }, { user: 'www-data', cmd: 'nginx: worker process', cpu: 0.4, mem: 0.3, rss: 12 }, { user: 'www-data', cmd: 'nginx: worker process', cpu: 0.3, mem: 0.3, rss: 12 }] } },
  load: [1.98, 1.71, 1.12],
  cpu: { us: 96, sy: 3, id: 1, wa: 0 },
  tarefas: [
    { texto: 'Veja os processos que mais usam CPU', comando: 'ps aux --sort=-%cpu | head -5', combina: /^(ps\s+.*--sort=-%?cpu|top)/ },
    { texto: 'Ache o PID do script pelo nome', comando: 'pgrep -a python3', combina: /^(pgrep|pidof|ps\s.*\|\s*grep)\b.*python/ },
    { texto: 'Diminua a prioridade dele enquanto decide', comando: 'renice -n 10 -p 5120', combina: /^(sudo\s+)?renice\s+(-n\s+)?\+?\d+\s+(-p\s+)?5120/ },
    { texto: 'Peça para ele terminar', comando: 'kill 5120', combina: /^kill\s+(-15\s+|-TERM\s+|-SIGTERM\s+)?5120$/ },
    { texto: 'Confira que sumiu e veja a árvore do nginx', comando: 'ps -ef | grep nginx', combina: /^(ps\s+-ef|ps\s+aux|pgrep)/ },
    { texto: 'Tente matar um processo que não é seu', comando: 'kill 5180', combina: /^kill\s+(-\S+\s+)?518[01]/ },
  ],
})

export const aulaProcessos: Aula = {
  id: 'processos',
  numero: 1,
  titulo: 'Processos',
  resumo: 'O que está rodando, quem começou, quanto consome, e como parar sem fazer estrago.',
  aprende: ['PID, PPID e a árvore de processos', 'ps, top, pgrep', 'sinais: TERM, KILL, HUP, STOP', 'nice e renice', 'estados e zumbis'],
  minutos: 11,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="3" width="7" height="5" rx="1.2" /><rect x="14" y="10" width="7" height="5" rx="1.2" /><rect x="14" y="17" width="7" height="4" rx="1.2" /><path d="M6.5 8v4.5H14M10 12.5v6.5h4" /></svg>
  ),
  antes: ['pipes', 'usuarios'],
  secoes: [
    { id: 'arvore', titulo: 'Todo processo tem pai', conteudo: (<><p>Um processo é um programa rodando. Cada um tem um número (PID), um dono e um pai (PPID): o processo que o criou. Clique na árvore de um servidor web:</p><Arvore /></>) },
    {
      id: 'ver', titulo: 'Ver o que está rodando',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>ps aux</code></td><td>todos os processos: dono, PID, %CPU, %MEM, estado e comando</td></tr>
            <tr><td><code>ps aux --sort=-%mem | head</code></td><td>os que mais usam memória (ou -%cpu)</td></tr>
            <tr><td><code>top</code> · <code>htop</code></td><td>a lista ao vivo. No top: P ordena por CPU, M por memória, k mata, q sai</td></tr>
            <tr><td><code>pgrep -a nginx</code></td><td>PID e comando de quem se chama nginx</td></tr>
            <tr><td><code>ps -ef --forest</code></td><td>com o pai de cada um, em árvore</td></tr>
          </tbody>
        </table>
      ),
    },
    { id: 'sinais', titulo: 'Sinais: como se pede para parar', conteudo: (<><p>O <code>kill</code> não mata: ele manda um <b>sinal</b>. Cada sinal pede uma coisa diferente. Mande sinais para um backup em andamento:</p><Sinais /></>) },
    {
      id: 'estados', titulo: 'A coluna STAT',
      conteudo: (
        <>
          <p>No <code>ps aux</code>, a coluna STAT diz o que o processo está fazendo agora. Cada uma dessas linhas, em que estado está?</p>
          <Classificar
            instrucao="Escolha o estado."
            grupos={[
              { id: 'R', nome: 'R · rodando', cor: '#5FC48A' },
              { id: 'S', nome: 'S · dormindo', cor: '#7DA3C8' },
              { id: 'D', nome: 'D · esperando disco', cor: '#F2C14E' },
              { id: 'Z', nome: 'Z · zumbi', cor: '#F0453A' },
              { id: 'T', nome: 'T · parado', cor: '#8A9097' },
            ]}
            itens={[
              { texto: 'O nginx esperando a próxima requisição', grupo: 'S', explica: 'A maioria dos processos passa a vida dormindo, esperando algo acontecer. Não gasta CPU.' },
              { texto: 'Um script calculando sem parar, a 99% de CPU', grupo: 'R', explica: 'R é quem está usando (ou na fila para usar) a CPU.' },
              { texto: 'Um cp travado gravando num disco de rede que parou de responder', grupo: 'D', explica: 'D não pode ser interrompido, nem com kill -9. Muitos processos em D com o load alto apontam para disco ou rede de armazenamento.' },
              { texto: 'Um filho que terminou, mas o pai nunca leu o resultado', grupo: 'Z', explica: 'O zumbi já morreu: não usa CPU nem memória, só ocupa uma linha na tabela. Quem resolve é o pai (ou matar o pai).' },
              { texto: 'Um programa em que você apertou Ctrl+Z', grupo: 'T', explica: 'Congelado. Volte com fg (frente) ou bg (fundo).' },
            ]}
          />
        </>
      ),
    },
    {
      id: 'prioridade', titulo: 'Prioridade: nice e renice',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>nice -n 10 ./backup.sh</code></td><td>começa com menos prioridade (o valor vai de -20, mais prioridade, a 19, menos)</td></tr>
            <tr><td><code>renice -n 10 -p 5120</code></td><td>muda a de um processo já rodando. Usuário comum só pode diminuir</td></tr>
            <tr><td><code>sudo renice -n -5 -p 910</code></td><td>só o root aumenta a prioridade</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['ps, top, kill, nice', 'iguais (pacote procps)', 'iguais (pacote procps-ng)'],
    ['htop', 'sudo apt install htop', 'sudo dnf install htop (do repositório EPEL)'],
    ['pstree', 'pacote psmisc (já vem)', 'pacote psmisc'],
  ],
  investigacoes: [
    {
      titulo: 'Um processo que não morre',
      sintoma: 'O servidor está com a CPU em 100% desde a madrugada. Já dei kill no processo e ele continua lá.',
      quem: 'Marina, plantão',
      etapas: [
        {
          pergunta: 'Quem está usando a CPU?',
          opcoes: [
            { cmd: 'ps aux --sort=-%cpu | head -3', saida: 'USER    PID %CPU %MEM COMMAND\nroot   7781 99.1  2.3 /usr/bin/php /var/www/cron/importa.php\nroot    910  0.3  0.2 nginx: master process', nota: 'Um script PHP de importação, rodando como root a 99%.', certa: true },
            { cmd: 'free -h', saida: '       total  used  free\nMem:   3.8Gi  1.1Gi 2.1Gi', nota: 'A memória está tranquila: o problema é CPU.' },
          ],
        },
        {
          pergunta: 'O kill (TERM) não adiantou. E agora?',
          opcoes: [
            { cmd: 'sudo kill 7781; sleep 5; ps -p 7781', saida: '    PID TTY      STAT   TIME CMD\n   7781 ?        R    312:04 /usr/bin/php /var/www/cron/importa.php', nota: 'Continua lá depois de 5 segundos. O script ignora o TERM (ou está preso num laço que nunca chega a tratar o sinal).', certa: true },
          ],
        },
        {
          pergunta: 'Qual o próximo passo?',
          opcoes: [
            { cmd: 'sudo kill -9 7781', saida: '', nota: 'O KILL não pode ser ignorado: o kernel encerra o processo. Use quando o TERM já teve sua chance.', certa: true },
            { cmd: 'sudo reboot', saida: '', nota: 'Resolve, mas derruba todos os serviços por causa de um processo. Exagero.' },
          ],
        },
        {
          pergunta: 'E para não acontecer amanhã de novo?',
          opcoes: [
            { cmd: 'sudo crontab -l | grep importa', saida: '0 3 * * * /usr/bin/php /var/www/cron/importa.php', nota: 'Ele roda todo dia às 3h. Até corrigirem o script, dá para limitar o tempo: timeout 30m /usr/bin/php …', certa: true },
          ],
        },
      ],
      causa: 'Um script de importação entrou em laço e ignorava o SIGTERM. Só o SIGKILL o encerrou.',
      solucao: ['ps aux --sort=-%cpu | head', 'sudo kill 7781   # primeiro, com educação', 'sudo kill -9 7781   # se não saiu', 'no cron: timeout 30m /usr/bin/php /var/www/cron/importa.php'],
    },
  ],
  cola: [
    ['ps aux --sort=-%cpu | head', 'quem mais usa CPU'],
    ['top  ·  htop', 'ao vivo (P, M, k, q)'],
    ['pgrep -a nome', 'achar o PID pelo nome'],
    ['kill PID  ·  kill -9 PID', 'pedir para sair · matar à força'],
    ['kill -HUP PID', 'pedir para reler a configuração'],
    ['pkill -f trecho', 'mandar sinal por nome ou trecho do comando'],
    ['renice -n 10 -p PID', 'baixar a prioridade'],
    ['ps -ef --forest', 'a árvore de processos'],
  ],
  quiz: [
    { texto: 'O que faz "kill 1234" sem nenhuma opção?', opcoes: ['Mata o processo na hora', 'Manda o SIGTERM, pedindo para ele terminar', 'Congela o processo', 'Reinicia o processo'], certa: 1, explica: 'O padrão é o sinal 15, TERM. O programa pode se arrumar antes de sair.' },
    { texto: 'Quando usar kill -9?', opcoes: ['Sempre, é mais rápido', 'Quando o TERM não funcionou', 'Para reiniciar um serviço', 'Nunca'], certa: 1, explica: 'O KILL não dá chance de limpar arquivos temporários e travas. É o último recurso.' },
    { texto: 'Um processo em estado Z (zumbi):', opcoes: ['Está consumindo muita CPU', 'Já terminou; só falta o pai recolher o resultado', 'Está esperando o disco', 'Está congelado'], certa: 1, explica: 'Não gasta recursos; quem resolve é o processo pai.' },
    { texto: 'Para que serve o PPID?', opcoes: ['É a prioridade', 'É o PID do processo pai', 'É o PID do primeiro processo', 'É o tempo de CPU'], certa: 1, explica: 'Com ele você descobre quem iniciou um processo.' },
  ],
}
