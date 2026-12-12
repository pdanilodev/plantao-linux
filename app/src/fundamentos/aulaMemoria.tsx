import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaSistema } from './praticaShell'
import type { Aula } from './tipos'

// ---------- simulador de memória ----------

const TOTAL = 4096
const KERNEL = 300
const SWAP = 1024
const CACHE_QUER = 1800
const APPS = [
  { id: 'nginx', nome: 'nginx', mb: 120, cor: '#5FC48A' },
  { id: 'postgres', nome: 'postgres', mb: 900, cor: '#7DA3C8' },
  { id: 'api', nome: 'api (java)', mb: 1500, cor: '#F2C14E' },
  { id: 'relatorio', nome: 'relatório', mb: 1400, cor: '#C792EA' },
  { id: 'importa', nome: 'importação', mb: 1100, cor: '#FF8A65' },
]

function Memoria() {
  const [abertos, setAbertos] = useState<string[]>(['nginx', 'postgres'])
  const [morto, setMorto] = useState<string>()
  const apps = APPS.filter((a) => abertos.includes(a.id))
  const pedido = KERNEL + apps.reduce((s, a) => s + a.mb, 0)
  const naRam = Math.min(pedido, TOTAL - 64)
  const swap = Math.max(0, pedido - (TOTAL - 64))
  const cache = Math.max(0, Math.min(CACHE_QUER, TOTAL - naRam - 64))
  const livre = TOTAL - naRam - cache
  const disponivel = livre + Math.round(cache * 0.85)
  const pct = (mb: number) => `${(mb / TOTAL) * 100}%`
  const somaApps = apps.reduce((x, a) => x + a.mb, 0)
  const escala = Math.min(1, (naRam - KERNEL) / Math.max(1, somaApps))

  const alternar = (id: string) => {
    setMorto(undefined)
    if (abertos.includes(id)) { setAbertos(abertos.filter((x) => x !== id)); return }
    const novos = [...abertos, id]
    const total = KERNEL + APPS.filter((a) => novos.includes(a.id)).reduce((s, a) => s + a.mb, 0)
    if (total > TOTAL - 64 + SWAP) {
      // Sem RAM e sem swap: o OOM killer escolhe o maior.
      const maior = APPS.filter((a) => novos.includes(a.id)).sort((a, b) => b.mb - a.mb)[0]
      setMorto(maior.nome)
      setAbertos(novos.filter((x) => x !== maior.id))
      return
    }
    setAbertos(novos)
  }

  const h = (mb: number) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)}Gi` : `${mb}Mi`)
  const situacao = morto ? 'oom' : swap > 400 ? 'swap' : swap > 0 ? 'aperto' : cache < 600 ? 'cache' : 'ok'

  return (
    <div className="vis memoria">
      <div className="me-apps">
        {APPS.map((a) => (
          <button key={a.id} className={`me-app ${abertos.includes(a.id) ? 'on' : ''}`} style={{ ['--cor' as string]: a.cor }} onClick={() => alternar(a.id)}>
            <i />{a.nome}<span>{h(a.mb)}</span>
          </button>
        ))}
      </div>
      <div className="rotulo">RAM · 4 GiB</div>
      <div className="me-barra">
        <span className="me-seg kernel" style={{ width: pct(KERNEL) }} title="kernel e sistema">sistema</span>
        {apps.map((a) => <span key={a.id} className="me-seg" style={{ width: pct(a.mb * escala), background: a.cor }} title={a.nome}>{a.nome}</span>)}
        <span className="me-seg cache" style={{ width: pct(cache) }} title="buff/cache">cache</span>
        <span className="me-seg livre" style={{ width: pct(livre) }} title="livre" />
      </div>
      <div className="rotulo" style={{ marginTop: 10 }}>swap · 1 GiB, no disco</div>
      <div className="me-barra swap"><span className="me-seg uso" style={{ width: `${(swap / SWAP) * 100}%` }}>{swap ? h(swap) : ''}</span></div>
      <pre className="tela-mini">{`$ free -h
               total        used        free      shared  buff/cache   available
Mem:           4.0Gi      ${h(naRam).padStart(6)}      ${h(livre).padStart(6)}        24Mi      ${h(cache).padStart(6)}      ${h(disponivel).padStart(6)}
Swap:          1.0Gi      ${h(swap).padStart(6)}      ${h(SWAP - swap).padStart(6)}`}</pre>
      <p className={`lab-evento ${situacao === 'oom' || situacao === 'swap' ? 'ruim' : ''}`}>
        {situacao === 'oom' ? <>Acabou a RAM e o swap. O kernel chamou o <b>OOM killer</b>, que matou o processo que mais usava memória: <b>{morto}</b>. No log: <code>Out of memory: Killed process … ({morto})</code>.</>
          : situacao === 'swap' ? 'Os programas pedem mais do que cabe na RAM: pedaços deles foram para o swap, no disco. Tudo continua funcionando, mas muito mais devagar. É aqui que o servidor "fica lento".'
          : situacao === 'aperto' ? 'Começou a usar um pouco de swap. Ainda não é drama, mas a coluna available está baixa: vale olhar quem está crescendo.'
          : situacao === 'cache' ? 'O cache encolheu para dar lugar aos programas. É para isso que ele existe: memória que estava ociosa vira cache, e volta para quem precisar.'
          : <>Veja o <b>buff/cache</b>: o Linux usa a RAM sobrando para guardar arquivos lidos do disco. Por isso "free" parece pouco. O número que importa é <b>available</b>.</>}
      </p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaSistema({
  abertura: 'O banco de dados reiniciou sozinho de madrugada. A suspeita é falta de memória.',
  host: 'db-01',
  processos: [
    { pid: 2210, ppid: 1, user: 'mysql', cmd: '/usr/sbin/mysqld', cpu: 4.1, mem: 41.0, rss: 1600, unit: 'mariadb', inicio: '03:14' },
    { pid: 3390, ppid: 1, user: 'app', cmd: 'java -Xmx2g -jar /opt/api/api.jar', cpu: 2.3, mem: 38.5, rss: 1500, inicio: '08:00' },
    { pid: 3401, ppid: 1, user: 'root', cmd: '/usr/bin/node_exporter', cpu: 0.1, mem: 0.5, rss: 20 },
  ],
  memoria: { total: 3900, usada: 3480, cache: 210, swapTotal: 1024, swapUsada: 870 },
  journal: [
    { t: 'Dec 12 03:13:58', unit: 'kernel', prio: 4, kernel: true, msg: 'java invoked oom-killer: gfp_mask=0x140cca(GFP_HIGHUSER_MOVABLE|__GFP_COMP), order=0, oom_score_adj=0' },
    { t: 'Dec 12 03:13:58', unit: 'kernel', prio: 3, kernel: true, msg: 'Out of memory: Killed process 1877 (mysqld) total-vm:3215560kB, anon-rss:1702344kB, file-rss:0kB, shmem-rss:0kB, UID:110 pgtables:4120kB oom_score_adj:0' },
    { t: 'Dec 12 03:14:01', unit: 'mariadb', prio: 4, msg: 'mariadb.service: A process of this unit has been killed by the OOM killer.' },
    { t: 'Dec 12 03:14:03', unit: 'mariadb', prio: 6, msg: 'Started mariadb.service - MariaDB 10.11 database server.' },
  ],
  arquivos: {
    '/proc/meminfo': 'MemTotal:        3993600 kB\nMemFree:           81920 kB\nMemAvailable:     215040 kB\nBuffers:           12288 kB\nCached:           202752 kB\nSwapTotal:       1048576 kB\nSwapFree:         157696 kB\n',
  },
  tarefas: [
    { texto: 'Veja a memória em unidades legíveis', comando: 'free -h', combina: /^free\s+-\w*h/ },
    { texto: 'Liste os processos que mais usam memória', comando: 'ps aux --sort=-%mem | head -5', combina: /^ps\s+.*--sort=-%?mem|^ps\s+.*-o.*--sort=-rss/ },
    { texto: 'Confira o swap', comando: 'swapon --show', combina: /^(swapon|cat\s+\/proc\/swaps|free)/ },
    { texto: 'Procure o OOM killer nas mensagens do kernel', comando: 'sudo journalctl -k | grep -i "out of memory"', combina: /(journalctl\s+-k|dmesg).*\|\s*grep\s+-i\s+(oom|"?out of memory|'out of memory|killed)/i },
    { texto: 'Leia o MemAvailable direto do kernel', comando: 'grep MemAvailable /proc/meminfo', combina: /(grep|head|cat).*\/proc\/meminfo/ },
  ],
})

export const aulaMemoria: Aula = {
  id: 'memoria',
  numero: 2,
  titulo: 'Memória e swap',
  resumo: 'Por que o Linux "usa toda a RAM", como ler o free, e quando a memória vira problema de verdade.',
  aprende: ['free -h e a coluna available', 'buff/cache não é memória perdida', 'swap e por que deixa tudo lento', 'o OOM killer', 'quem está consumindo'],
  minutos: 10,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="7" width="18" height="10" rx="1.5" /><path d="M7 7v10M11 7v10M15 7v10M5 17v3M19 17v3" /></svg>
  ),
  antes: ['processos'],
  secoes: [
    { id: 'sim', titulo: 'Para onde vai a RAM', conteudo: (<><p>Abra e feche programas num servidor de 4 GiB e veja o que acontece com a RAM, o cache e o swap. Tente abrir tudo:</p><Memoria /></>) },
    {
      id: 'ler', titulo: 'Lendo o free',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><b>used</b></td><td>o que os programas estão usando</td></tr>
            <tr><td><b>free</b></td><td>RAM totalmente parada. Num servidor saudável costuma ser pouca, e tudo bem</td></tr>
            <tr><td><b>buff/cache</b></td><td>arquivos guardados em memória para não ler do disco de novo. É devolvida na hora para quem precisar</td></tr>
            <tr><td><b>available</b></td><td>quanto um programa novo consegue pegar sem usar swap. <b>É este o número que importa</b></td></tr>
            <tr><td><b>Swap used</b></td><td>pedaços de memória mandados para o disco. Um pouco é normal; muito, e crescendo, é falta de RAM</td></tr>
          </tbody>
        </table>
      ),
    },
    {
      id: 'problema', titulo: 'É problema ou não?',
      conteudo: (
        <Classificar
          instrucao="Olhe o sintoma e decida."
          grupos={[
            { id: 'normal', nome: 'normal', cor: '#5FC48A' },
            { id: 'olhar', nome: 'vale acompanhar', cor: '#F2C14E' },
            { id: 'problema', nome: 'problema', cor: '#F0453A' },
          ]}
          itens={[
            { texto: 'free mostra 200 MB livres, mas available de 2,8 GB', grupo: 'normal', explica: 'O resto está no cache e volta quando for preciso. O Linux não gosta de RAM parada.' },
            { texto: 'Swap com 50 MB usados há semanas, sem mudar', grupo: 'normal', explica: 'Coisas pouco usadas foram para o swap e lá ficaram. Não atrapalha.' },
            { texto: 'available caiu de 2 GB para 300 MB ao longo da semana, sempre no mesmo processo', grupo: 'olhar', explica: 'Algo está crescendo sem parar: pode ser um vazamento de memória. Descubra quem com ps --sort=-%mem.' },
            { texto: '"Out of memory: Killed process" no log do kernel', grupo: 'problema', explica: 'Acabou tudo, e o kernel teve que matar alguém. Algum serviço caiu.' },
            { texto: 'Swap enchendo e as colunas si/so do vmstat altas o tempo todo', grupo: 'problema', explica: 'A máquina está trocando memória com o disco sem parar (thrashing). Tudo fica lentíssimo.' },
          ]}
        />
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Swap criado na instalação', 'arquivo /swap.img (Ubuntu) ou partição (Debian)', 'partição swap no LVM (rl-swap)'],
    ['Limite de memória de um serviço', 'MemoryMax= na unit do systemd', 'MemoryMax= (o mesmo)'],
    ['Comandos (free, vmstat, ps)', 'iguais', 'iguais'],
  ],
  investigacoes: [
    {
      titulo: 'O banco reiniciou sozinho',
      sintoma: 'O sistema ficou fora do ar das 3h13 às 3h14. Ninguém mexeu, e o MariaDB aparece como reiniciado nesse horário.',
      quem: 'Lúcia, produto',
      etapas: [
        {
          pergunta: 'Onde ver por que o processo morreu?',
          opcoes: [
            { cmd: 'sudo journalctl -k --since "03:00" | grep -i oom', saida: 'Dec 12 03:13:58 db-01 kernel: java invoked oom-killer: gfp_mask=0x140cca…\nDec 12 03:13:58 db-01 kernel: Out of memory: Killed process 1877 (mysqld) total-vm:3215560kB, anon-rss:1702344kB', nota: 'O kernel ficou sem memória quando o java pediu mais, e o OOM killer matou o processo que mais usava: o mysqld.', certa: true },
            { cmd: 'sudo systemctl status mariadb', saida: '● mariadb.service - MariaDB 10.11 database server\n     Active: active (running) since Sat 2026-12-12 03:14:03 -03', nota: 'Mostra que ele voltou às 3h14 (o systemd reiniciou), mas não o motivo.' },
          ],
        },
        {
          pergunta: 'Quem está pesando agora?',
          opcoes: [
            { cmd: 'ps aux --sort=-%mem | head -3', saida: 'USER   PID %CPU %MEM   RSS COMMAND\nmysql 2210  4.1 41.0 1638400 /usr/sbin/mysqld\napp   3390  2.3 38.5 1536000 java -Xmx2g -jar /opt/api/api.jar', nota: 'O banco e a API java dividem uma máquina de 4 GB, e a API pode crescer até 2 GB (-Xmx2g). Os dois juntos não cabem.', certa: true },
          ],
        },
      ],
      causa: 'A API java e o banco de dados juntos pedem mais memória do que a máquina tem. Às 3h, a API cresceu e o OOM killer matou o mysqld, o maior processo.',
      solucao: ['curto prazo: limitar a API (-Xmx1g) ou MemoryMax= na unit dela', 'proteger o banco: OOMScoreAdjust=-500 na unit do mariadb', 'de verdade: separar banco e API em máquinas diferentes, ou mais RAM'],
    },
  ],
  cola: [
    ['free -h', 'memória e swap (olhe o available)'],
    ['ps aux --sort=-%mem | head', 'quem mais usa memória'],
    ['swapon --show', 'onde está o swap e quanto usa'],
    ['vmstat 1 5', 'si/so altos = trocando com o disco'],
    ['sudo journalctl -k | grep -i oom', 'o OOM killer agiu?'],
    ['grep MemAvailable /proc/meminfo', 'o número direto do kernel'],
  ],
  quiz: [
    { texto: 'O free mostra só 150 MB livres. O que olhar antes de se preocupar?', opcoes: ['A coluna shared', 'A coluna available', 'O swap total', 'O uptime'], certa: 1, explica: 'available conta o cache que pode ser devolvido. É a memória que um programa novo consegue usar.' },
    { texto: 'O que é o buff/cache?', opcoes: ['Memória vazando', 'Arquivos guardados em RAM, devolvidos quando alguém precisar', 'Memória reservada ao kernel', 'Swap'], certa: 1, explica: 'O Linux aproveita RAM ociosa para acelerar leituras do disco.' },
    { texto: 'O que faz o OOM killer?', opcoes: ['Limpa o cache', 'Mata um processo quando a memória e o swap acabam', 'Aumenta o swap', 'Reinicia o servidor'], certa: 1, explica: 'Ele escolhe, em geral, o processo que mais usa memória, e registra no log do kernel.' },
    { texto: 'Por que um servidor usando muito swap fica lento?', opcoes: ['Swap fica no disco, milhares de vezes mais lento que a RAM', 'O swap usa a CPU', 'O swap desliga o cache', 'Não fica'], certa: 0, explica: 'Cada acesso a uma página no swap vira uma leitura de disco.' },
  ],
}
