import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaSistema } from './praticaShell'
import type { Aula } from './tipos'

// ---------- o que é o load average ----------

function Load() {
  const [cpus, setCpus] = useState(4)
  const [rodando, setRodando] = useState(6)
  const [disco, setDisco] = useState(0)
  const load = rodando + disco
  const naCpu = Math.min(rodando, cpus)
  const fila = rodando - naCpu
  const razao = load / cpus
  return (
    <div className="vis load-vis">
      <div className="lv-controles">
        <label>CPUs <b>{cpus}</b><input type="range" min={1} max={8} value={cpus} onChange={(e) => setCpus(Number(e.target.value))} /></label>
        <label>querendo CPU <b>{rodando}</b><input type="range" min={0} max={14} value={rodando} onChange={(e) => setRodando(Number(e.target.value))} /></label>
        <label>esperando disco (D) <b>{disco}</b><input type="range" min={0} max={8} value={disco} onChange={(e) => setDisco(Number(e.target.value))} /></label>
      </div>
      <div className="lv-palco">
        <div className="lv-cpus">
          {Array.from({ length: cpus }, (_, i) => (
            <div key={i} className={`lv-cpu ${i < naCpu ? 'ocupada' : ''}`}><span>CPU {i}</span>{i < naCpu && <i className="lv-proc" />}</div>
          ))}
        </div>
        <div className="lv-fila">
          <span className="rotulo">fila</span>
          <div>{Array.from({ length: fila }, (_, i) => <i key={i} className="lv-proc espera" />)}{!fila && <em>vazia</em>}</div>
          <span className="rotulo">esperando o disco</span>
          <div>{Array.from({ length: disco }, (_, i) => <i key={i} className="lv-proc disco" />)}{!disco && <em>ninguém</em>}</div>
        </div>
      </div>
      <pre className="tela-mini">{`$ uptime\n 09:21:07 up 12 days,  3:41,  1 user,  load average: ${load.toFixed(2)}, ${(load * 0.9).toFixed(2)}, ${(load * 0.7).toFixed(2)}`}</pre>
      <p className={`lab-evento ${razao > 1.5 ? 'ruim' : ''}`}>
        {disco > rodando && disco > 0 ? 'Load alto com CPUs livres: os processos estão esperando o disco (estado D). O gargalo é I/O, não CPU. No top, o wa (iowait) estará alto.'
          : razao <= 0.7 ? `Load ${load} em ${cpus} CPUs: folga. O load só preocupa comparado ao número de CPUs.`
          : razao <= 1.2 ? 'O load está perto do número de CPUs: tudo ocupado, sem fila de verdade. No limite.'
          : `Load ${load} em ${cpus} CPUs: ${fila} ${fila === 1 ? 'processo esperando' : 'processos esperando'} a vez na CPU${disco ? ` e ${disco} esperando o disco, que também contam no load` : ''}. Tudo responde mais devagar.`}
      </p>
      <p className="vis-nota">Os três números são as médias de 1, 5 e 15 minutos. Se o primeiro é maior que o último, a carga está subindo.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaSistema({
  abertura: 'O servidor de arquivos está lento e o load está em 8. Descubra se o gargalo é CPU, memória ou disco.',
  host: 'arquivos-01',
  cpus: 4,
  load: [8.21, 7.94, 5.12],
  cpu: { us: 4, sy: 3, id: 31, wa: 62 },
  discos: [{ nome: 'sda', util: 99.2, r: 812.4, w: 40.1, await: 186.3 }, { nome: 'sdb', util: 1.1, r: 0.2, w: 2.1, await: 0.6 }],
  memoria: { total: 7800, usada: 2100, cache: 5200, swapTotal: 2048, swapUsada: 0 },
  processos: [
    { pid: 6610, ppid: 6600, user: 'root', cmd: 'tar -czf /mnt/backup/srv.tar.gz /srv/arquivos', cpu: 3.1, mem: 0.1, rss: 6, stat: 'D' },
    { pid: 6600, ppid: 640, user: 'root', cmd: '/bin/bash /usr/local/bin/backup.sh', cpu: 0, mem: 0, rss: 3 },
    { pid: 4410, ppid: 1, user: 'root', cmd: '/usr/sbin/smbd --foreground --no-process-group', cpu: 1.2, mem: 0.6, rss: 48, stat: 'D' },
    { pid: 4415, ppid: 4410, user: 'ana', cmd: 'smbd: client [10.0.2.44]', cpu: 0.6, mem: 0.3, rss: 22, stat: 'D' },
  ],
  tarefas: [
    { texto: 'Veja o load average', comando: 'uptime', combina: /^(uptime|cat\s+\/proc\/loadavg|top)/ },
    { texto: 'Compare com o número de CPUs', comando: 'nproc', combina: /^(nproc|lscpu)/ },
    { texto: 'Olhe o resumo do top (repare no wa)', comando: 'top -bn1 | head -12', combina: /^top\b/ },
    { texto: 'Confirme com o vmstat', comando: 'vmstat 1 3', combina: /^vmstat\b/ },
    { texto: 'Veja qual disco está saturado', comando: 'iostat -x', combina: /^iostat\b/ },
    { texto: 'Ache os processos esperando o disco (estado D)', comando: 'ps -eo pid,stat,cmd | grep " D"', combina: /^ps\s+.*(stat|aux).*\|\s*(grep|awk)/ },
  ],
})

export const aulaDesempenho: Aula = {
  id: 'desempenho',
  numero: 6,
  titulo: 'Desempenho',
  resumo: 'Descobrir, em poucos comandos, se o gargalo é CPU, memória ou disco.',
  aprende: ['load average de verdade', 'us, sy, id e wa no top', 'vmstat e iostat', 'iowait e o estado D', 'um roteiro de diagnóstico'],
  minutos: 11,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 18a8 8 0 1 1 16 0" /><path d="m12 18 4.5-6" /><circle cx="12" cy="18" r="1.4" fill="currentColor" /></svg>
  ),
  antes: ['memoria', 'processos'],
  secoes: [
    { id: 'load', titulo: 'O load average', conteudo: (<><p>O load é o número médio de processos que querem trabalhar: os que estão na CPU, os que estão na fila e os que esperam o disco. Mexa nos controles:</p><Load /></>) },
    {
      id: 'top', titulo: 'A linha de CPU do top',
      conteudo: (
        <>
          <pre className="tela-mini vis">{'%Cpu(s):  4.0 us,  3.0 sy,  0.0 ni, 31.0 id, 62.0 wa,  0.0 hi,  0.1 si,  0.0 st'}</pre>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><b>us</b> (user)</td><td>programas trabalhando. Alto = os programas estão calculando</td></tr>
              <tr><td><b>sy</b> (system)</td><td>o kernel trabalhando para eles: rede, disco, criação de processos</td></tr>
              <tr><td><b>id</b> (idle)</td><td>CPU ociosa</td></tr>
              <tr><td><b>wa</b> (iowait)</td><td>CPU parada esperando o disco. Alto = o gargalo é armazenamento</td></tr>
              <tr><td><b>st</b> (steal)</td><td>em máquina virtual: tempo que o hipervisor deu a outra VM. Alto = o host está sobrecarregado</td></tr>
            </tbody>
          </table>
        </>
      ),
    },
    {
      id: 'gargalo', titulo: 'Qual o gargalo?',
      conteudo: (
        <Classificar
          instrucao="Leia o sintoma e aponte o gargalo."
          grupos={[
            { id: 'cpu', nome: 'CPU', cor: '#FF6B1A' },
            { id: 'mem', nome: 'memória', cor: '#C792EA' },
            { id: 'disco', nome: 'disco', cor: '#F2C14E' },
            { id: 'nada', nome: 'nenhum', cor: '#5FC48A' },
          ]}
          itens={[
            { texto: 'load 7.8 em 8 CPUs, us 88%, wa 0%', grupo: 'cpu', explica: 'As CPUs estão todas calculando. Ou é demanda real, ou um processo descontrolado: ps --sort=-%cpu.' },
            { texto: 'load 9 em 4 CPUs, id 40%, wa 55%, vários processos em D', grupo: 'disco', explica: 'Load alto com CPU sobrando: todo mundo esperando o disco. Confirme com iostat -x (%util perto de 100).' },
            { texto: 'vmstat com si e so altos sem parar, available quase zero', grupo: 'mem', explica: 'A máquina troca memória com o swap o tempo todo. Falta RAM.' },
            { texto: 'load 0.4 em 2 CPUs, id 95%, e mesmo assim o site está lento', grupo: 'nada', explica: 'O servidor está folgado: o problema está em outro lugar, como o banco em outra máquina, a rede ou o DNS.' },
            { texto: 'iostat mostra sda com %util 99% e await de 180 ms', grupo: 'disco', explica: 'O disco está saturado: cada operação espera 180 ms na fila.' },
          ]}
        />
      ),
    },
    {
      id: 'roteiro', titulo: 'Um roteiro de 60 segundos',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>uptime</code> e <code>nproc</code></td><td>o load está alto para quantas CPUs? subindo ou descendo?</td></tr>
            <tr><td><code>top</code></td><td>us alto? wa alto? quem está no topo?</td></tr>
            <tr><td><code>free -h</code></td><td>available baixo? swap usado e crescendo?</td></tr>
            <tr><td><code>vmstat 1 5</code></td><td>r (fila de CPU), b (esperando I/O), si/so (swap), wa</td></tr>
            <tr><td><code>iostat -x 1 3</code></td><td>qual disco, %util e await</td></tr>
            <tr><td><code>sudo journalctl -p err -b</code> · <code>-k</code></td><td>erros recentes, disco com problema, OOM killer</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['iostat', 'pacote sysstat (sudo apt install sysstat)', 'pacote sysstat (sudo dnf install sysstat)'],
    ['Histórico de desempenho (sar)', 'sysstat, ligando em /etc/default/sysstat', 'sysstat com o timer sysstat-collect'],
    ['top, vmstat, uptime', 'iguais', 'iguais'],
  ],
  investigacoes: [
    {
      titulo: 'Load 12 com a CPU sobrando',
      sintoma: 'O servidor de arquivos está lento para todo mundo. O monitoramento mostra load 12, mas a CPU não passa de 10%.',
      quem: 'Monitoramento',
      etapas: [
        {
          pergunta: 'O que a linha de CPU do top diz?',
          opcoes: [
            { cmd: 'top -bn1 | head -3', saida: 'top - 10:02:44 up 40 days,  load average: 12.04, 11.80, 9.31\nTasks: 214 total,   1 running, 201 sleeping\n%Cpu(s):  3.1 us,  2.0 sy,  0.0 ni, 21.4 id, 73.3 wa', nota: 'wa em 73%: a CPU está parada esperando o disco. O load alto vem de processos em D, não de cálculo.', certa: true },
          ],
        },
        {
          pergunta: 'Qual disco, e quanto?',
          opcoes: [
            { cmd: 'iostat -x 1 2 | tail -3', saida: 'Device   r/s     w/s   r_await  w_await  %util\nsda    811.2    38.4    188.2     12.4   99.4\nsdb      0.4     2.0      0.6      0.9    1.2', nota: 'sda a 99% de utilização com leituras esperando 188 ms. Alguém está lendo muito do sda.', certa: true },
          ],
        },
        {
          pergunta: 'Quem está lendo?',
          opcoes: [
            { cmd: 'ps -eo pid,stat,cmd | grep " D"', saida: '   6610 D    tar -czf /mnt/backup/srv.tar.gz /srv/arquivos\n   4415 D    smbd: client [10.0.2.44]', nota: 'O backup começou fora de hora e está lendo o disco inteiro. O Samba das pessoas fica na fila atrás dele.', certa: true },
            { cmd: 'ps aux --sort=-%cpu | head -3', saida: 'USER  PID %CPU COMMAND\nroot 6610  3.1 tar -czf …', nota: 'Ordenar por CPU não ajuda muito aqui: quem espera o disco quase não usa CPU.' },
          ],
        },
      ],
      causa: 'O backup rodou em horário de expediente e saturou o disco sda. Os processos do Samba ficaram presos esperando I/O (estado D), o que subiu o load sem usar CPU.',
      solucao: ['curto prazo: sudo ionice -c3 -p 6610   # o tar só usa o disco quando ninguém mais quer', 'de verdade: mover o backup para a madrugada no cron, e usar nice -n 19 ionice -c3 no script'],
    },
  ],
  cola: [
    ['uptime  ·  nproc', 'load e número de CPUs'],
    ['top (us, sy, id, wa)', 'para onde vai a CPU'],
    ['vmstat 1 5', 'fila (r), I/O (b), swap (si/so)'],
    ['iostat -x 1 3', 'saturação de cada disco (%util, await)'],
    ['ps -eo pid,stat,cmd | grep " D"', 'quem espera o disco'],
    ['ionice -c3 -p PID', 'só usar o disco quando estiver livre'],
    ['free -h', 'falta memória?'],
  ],
  quiz: [
    { texto: 'Load average 3.8 numa máquina de 4 CPUs significa:', opcoes: ['Sobrecarga grave', 'Uso alto, mas quase sem fila', 'Máquina ociosa', 'Falta de memória'], certa: 1, explica: 'O load deve ser comparado ao número de CPUs. 3.8 em 4 é perto do limite.' },
    { texto: 'Load alto, CPU com 70% de wa. O gargalo provável é:', opcoes: ['CPU', 'Disco', 'Rede', 'Memória'], certa: 1, explica: 'wa é tempo esperando I/O de disco.' },
    { texto: 'Processos em estado D entram no load average?', opcoes: ['Não', 'Sim, no Linux eles contam', 'Só se usarem CPU', 'Só como root'], certa: 1, explica: 'Por isso um disco lento pode dar load alto com a CPU sobrando.' },
    { texto: 'No iostat -x, qual coluna mostra o disco saturado?', opcoes: ['r/s', '%util', 'Device', 'rkB/s'], certa: 1, explica: '%util perto de 100% e await alto: o disco não dá conta.' },
  ],
}
