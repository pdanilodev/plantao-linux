import { ShellContas, type OpcoesContas } from './contas'
import type { No } from './shell'

/**
 * Um servidor "rodando": processos, memória, pacotes, serviços do systemd, o journal
 * e os números de desempenho. Tudo simulado, mas coerente entre si: matar um processo
 * libera a memória dele, parar um serviço tira os processos da lista e escreve no journal.
 */

export interface Processo {
  pid: number
  ppid: number
  user: string
  cmd: string
  cpu: number
  mem: number
  /** RSS em MiB. */
  rss: number
  stat?: string
  ni?: number
  inicio?: string
  /** O processo ignora o TERM (só morre com KILL). */
  teimoso?: boolean
  /** Serviço do systemd a que pertence. */
  unit?: string
}

export interface Servico {
  descricao: string
  ativo: boolean
  habilitado: boolean
  /** Se definido, start/restart falham e estas linhas vão para o journal. */
  falha?: string[]
  /** Processos que o serviço cria ao subir. */
  processos?: Omit<Processo, 'pid' | 'ppid' | 'unit'>[]
  unitFile?: string
  /** Comando que testa a configuração (ex.: nginx -t) e sua saída com erro. */
  teste?: { cmd: string; ok: string; erro: string }
  /** A falha só vale enquanto este arquivo casar com o padrão (consertou o arquivo, o serviço sobe). */
  quebradoSe?: { arquivo: string; padrao: RegExp }
}

export interface Entrada { t: string; unit: string; prio: number; msg: string; boot?: number; kernel?: boolean }

export interface Pacote { versao: string; resumo: string; deps?: string[]; tam?: string; arquivos?: string[] }

export interface OpcoesSistema extends OpcoesContas {
  processos?: Processo[]
  servicos?: Record<string, Servico>
  journal?: Entrada[]
  /** MiB */
  memoria?: { total: number; usada?: number; cache: number; swapTotal: number; swapUsada: number }
  instalados?: Record<string, string>
  repositorio?: Record<string, Pacote>
  /** O índice de pacotes está atualizado? Se não, install dá 404. */
  indiceAtualizado?: boolean
  cpus?: number
  load?: [number, number, number]
  /** Percentuais de CPU para top e vmstat. */
  cpu?: { us: number; sy: number; id: number; wa: number }
  discos?: { nome: string; util: number; r: number; w: number; await: number }[]
  uptime?: string
  /** Hardware e kernel (módulo 5). */
  pci?: { slot: string; classe: string; nome: string; driver?: string; modulos?: string }[]
  usb?: string[]
  modulos?: { nome: string; tam: number; usado: string; desc?: string }[]
  /** Módulos que existem no disco mas não estão carregados. */
  disponiveis?: Record<string, { desc: string; ao_carregar?: { pci?: string; iface?: string; dmesg?: string[] } }>
  blk?: string
  sysctl?: Record<string, string>
}

const PRIO = ['emerg', 'alert', 'crit', 'err', 'warning', 'notice', 'info', 'debug']
const SINAIS: Record<string, number> = { HUP: 1, INT: 2, QUIT: 3, KILL: 9, TERM: 15, STOP: 19, CONT: 18, USR1: 10 }

export class ShellSistema extends ShellContas {
  procs: Processo[]
  servicos: Record<string, Servico>
  journal: Entrada[]
  mem: { total: number; cache: number; swapTotal: number; swapUsada: number; base: number }
  instalados: Record<string, string>
  repositorio: Record<string, Pacote>
  indiceAtualizado: boolean
  cpus: number
  load: [number, number, number]
  cpu: { us: number; sy: number; id: number; wa: number }
  discos: NonNullable<OpcoesSistema['discos']>
  tempoLigado: string
  pci: NonNullable<OpcoesSistema['pci']>
  usb: string[]
  modulos: NonNullable<OpcoesSistema['modulos']>
  disponiveis: NonNullable<OpcoesSistema['disponiveis']>
  blk: string
  ulimitN = 1024
  ifaces: { nome: string; ip?: string; mac: string }[] = [{ nome: 'lo', ip: '127.0.0.1/8', mac: '00:00:00:00:00:00' }, { nome: 'enp0s3', ip: '10.0.2.15/24', mac: '08:00:27:4e:66:a1' }]
  private proxPid = 4100
  private relogioJ = 0

  constructor(o: OpcoesSistema = {}) {
    super(o)
    this.servicos = o.servicos ?? {}
    this.journal = o.journal ?? []
    this.instalados = o.instalados ?? {}
    this.repositorio = o.repositorio ?? {}
    this.indiceAtualizado = o.indiceAtualizado ?? true
    this.cpus = o.cpus ?? 2
    this.load = o.load ?? [0.12, 0.2, 0.18]
    this.cpu = o.cpu ?? { us: 3, sy: 1, id: 96, wa: 0 }
    this.discos = o.discos ?? [{ nome: 'sda', util: 2, r: 0.4, w: 3.1, await: 0.8 }]
    this.tempoLigado = o.uptime ?? '12 days,  3:41'
    this.pci = o.pci ?? [
      { slot: '00:00.0', classe: 'Host bridge', nome: 'Intel Corporation 440FX - 82441FX PMC [Natoma] (rev 02)' },
      { slot: '00:01.1', classe: 'IDE interface', nome: 'Intel Corporation 82371SB PIIX3 IDE [Natoma/Triton II]', driver: 'ata_piix', modulos: 'ata_piix' },
      { slot: '00:02.0', classe: 'VGA compatible controller', nome: 'VMware SVGA II Adapter', driver: 'vmwgfx', modulos: 'vmwgfx' },
      { slot: '00:03.0', classe: 'Ethernet controller', nome: 'Intel Corporation 82540EM Gigabit Ethernet Controller (rev 02)', driver: 'e1000', modulos: 'e1000' },
      { slot: '00:0d.0', classe: 'SATA controller', nome: 'Intel Corporation 82801HM/HEM (ICH8M/ICH8M-E) SATA Controller [AHCI mode] (rev 02)', driver: 'ahci', modulos: 'ahci' },
    ]
    this.usb = o.usb ?? ['Bus 001 Device 001: ID 1d6b:0001 Linux Foundation 1.1 root hub', 'Bus 001 Device 002: ID 80ee:0021 VirtualBox USB Tablet']
    this.modulos = o.modulos ?? [
      { nome: 'e1000', tam: 159744, usado: '0' },
      { nome: 'ahci', tam: 49152, usado: '2' },
      { nome: 'libahci', tam: 53248, usado: '1 ahci' },
      { nome: 'ext4', tam: 1052672, usado: '2' },
      { nome: 'vmwgfx', tam: 389120, usado: '1' },
      { nome: 'usbhid', tam: 69632, usado: '0' },
    ]
    this.disponiveis = o.disponiveis ?? {}
    this.blk = o.blk ?? 'NAME   MAJ:MIN RM  SIZE RO TYPE MOUNTPOINTS\nsda      8:0    0   40G  0 disk \n├─sda1   8:1    0  953M  0 part /boot\n├─sda2   8:2    0   38G  0 part /\n└─sda3   8:3    0  976M  0 part [SWAP]\nsr0     11:0    1 1024M  0 rom  '
    const padrao: Record<string, string> = { 'vm.swappiness': '60', 'net.ipv4.ip_forward': '0', 'fs.file-max': '9223372036854775807', 'kernel.hostname': this.host, 'vm.dirty_ratio': '20', 'kernel.pid_max': '4194304', 'net.core.somaxconn': '4096', 'net.ipv4.tcp_syncookies': '1', 'kernel.panic': '0' }
    for (const [k, v] of Object.entries({ ...padrao, ...(o.sysctl ?? {}) })) this.colocar('/proc/sys/' + k.replace(/\./g, '/'), { t: 'f', c: v + '\n', dono: 'root', modo: 0o644 })
    this.mkdirp('/etc/sysctl.d')
    if (!this.no('/etc/sysctl.conf')) this.colocar('/etc/sysctl.conf', { t: 'f', c: '# /etc/sysctl.conf - ajustes do kernel. Prefira arquivos em /etc/sysctl.d/\n#net.ipv4.ip_forward=1\n', dono: 'root', modo: 0o644 })
    this.mkdirp('/etc/modprobe.d')
    const base: Processo[] = [
      { pid: 1, ppid: 0, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.3, rss: 12, inicio: 'Nov30' },
      { pid: 2, ppid: 0, user: 'root', cmd: '[kthreadd]', cpu: 0, mem: 0, rss: 0, inicio: 'Nov30' },
      { pid: 412, ppid: 1, user: 'root', cmd: '/lib/systemd/systemd-journald', cpu: 0, mem: 0.6, rss: 24, inicio: 'Nov30' },
      { pid: 688, ppid: 1, user: 'root', cmd: 'sshd: /usr/sbin/sshd -D [listener]', cpu: 0, mem: 0.2, rss: 8, inicio: 'Nov30', unit: 'ssh' },
      { pid: 3011, ppid: 688, user: 'root', cmd: 'sshd: marina [priv]', cpu: 0, mem: 0.2, rss: 10, inicio: '09:01' },
      { pid: 3040, ppid: 3011, user: 'marina', cmd: '-bash', cpu: 0, mem: 0.1, rss: 5, inicio: '09:01' },
    ]
    this.procs = [...base, ...(o.processos ?? [])].map((p) => ({ stat: 'S', ni: 0, inicio: '08:00', ...p }))
    const usadaInicial = o.memoria?.usada
    this.mem = { total: o.memoria?.total ?? 3900, cache: o.memoria?.cache ?? 1200, swapTotal: o.memoria?.swapTotal ?? 1024, swapUsada: o.memoria?.swapUsada ?? 0, base: 0 }
    // A memória "usada" é a soma dos processos mais o que o kernel usa; o ajuste garante o número pedido.
    for (const [nome, s] of Object.entries(this.servicos)) {
      if (s.ativo && !this.procs.some((p) => p.unit === nome)) this.subirProcessos(nome, s)
      this.mkdirp('/etc/systemd/system')
      if (s.unitFile) this.colocar(`/lib/systemd/system/${nome}.service`, { t: 'f', c: s.unitFile, dono: 'root', modo: 0o644 })
    }
    this.mem.base = usadaInicial !== undefined ? Math.max(0, usadaInicial - this.somaRss()) : 280
  }

  private quebrado(s: Servico) {
    if (!s.falha) return false
    if (!s.quebradoSe) return true
    return s.quebradoSe.padrao.test(this.ler(s.quebradoSe.arquivo) ?? '')
  }

  private somaRss() { return this.procs.reduce((s, p) => s + p.rss, 0) }
  private usada() { return Math.min(this.mem.total - 60, this.somaRss() + this.mem.base) }
  private livre() { return Math.max(0, this.mem.total - this.usada() - this.mem.cache) }
  private disponivel() { return Math.max(0, this.mem.total - this.usada() - Math.round(this.mem.cache * 0.15)) }

  private hora() {
    this.relogioJ++
    return `Dec 12 09:${String(20 + Math.floor(this.relogioJ / 60)).padStart(2, '0')}:${String(this.relogioJ % 60).padStart(2, '0')}`
  }

  protected registrarJ(unit: string, prio: number, msg: string) {
    this.journal.push({ t: this.hora(), unit, prio, msg })
  }

  private subirProcessos(nome: string, s: Servico) {
    const lista = s.processos ?? [{ user: 'root', cmd: `/usr/sbin/${nome}`, cpu: 0, mem: 0.4, rss: 16 }]
    let pai = 1
    lista.forEach((p, i) => {
      const pid = this.proxPid += 7
      this.procs.push({ stat: 'S', ni: 0, inicio: '09:20', ...p, pid, ppid: i === 0 ? 1 : pai, unit: nome })
      if (i === 0) pai = pid
    })
  }

  private matar(pid: number, sinal: number) {
    const p = this.procs.find((x) => x.pid === pid)
    if (!p) return
    if (sinal === 19) { p.stat = 'T'; return }
    if (sinal === 18) { p.stat = 'S'; return }
    if (sinal === 1) { if (p.unit) this.registrarJ(p.unit, 6, `Reloading configuration (SIGHUP).`); return }
    if (sinal === 15 && p.teimoso) return
    const filhos = this.procs.filter((x) => x.ppid === pid).map((x) => x.pid)
    this.procs = this.procs.filter((x) => x.pid !== pid)
    filhos.forEach((f) => this.matar(f, 9))
    if (p.unit && this.servicos[p.unit] && !this.procs.some((x) => x.unit === p.unit)) {
      this.servicos[p.unit].ativo = false
      this.registrarJ(p.unit, 4, `${p.unit}.service: Main process exited, code=killed, status=${sinal}/${sinal === 9 ? 'KILL' : 'TERM'}`)
    }
  }

  // ---------- saídas ----------

  private psAux(lista = this.procs) {
    const cab = 'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND'
    return [cab, ...lista.map((p) => `${p.user.padEnd(10).slice(0, 10)} ${String(p.pid).padStart(5)} ${p.cpu.toFixed(1).padStart(4)} ${p.mem.toFixed(1).padStart(4)} ${String(p.rss * 1024 + 9000).padStart(6)} ${String(p.rss * 1024).padStart(5)} ${p.cmd === '-bash' ? 'pts/0   ' : '?       '} ${(p.stat ?? 'S').padEnd(4)} ${(p.inicio ?? '08:00').padStart(5)} ${p.cpu > 50 ? ' 42:10' : '  0:01'} ${p.cmd}`)].join('\n')
  }

  private topTexto() {
    const mt = this.mem.total
    const ordem = [...this.procs].filter((p) => p.pid > 2).sort((a, b) => b.cpu - a.cpu || b.mem - a.mem).slice(0, 10)
    const tasks = this.procs.length
    const z = this.procs.filter((p) => p.stat === 'Z').length
    return [
      `top - 09:21:07 up ${this.tempoLigado},  1 user,  load average: ${this.load.map((l) => l.toFixed(2)).join(', ')}`,
      `Tasks: ${String(tasks).padStart(3)} total,   ${this.procs.filter((p) => p.stat?.startsWith('R')).length} running, ${tasks - z - 1} sleeping,   0 stopped,   ${z} zombie`,
      `%Cpu(s): ${this.cpu.us.toFixed(1)} us,  ${this.cpu.sy.toFixed(1)} sy,  0.0 ni, ${this.cpu.id.toFixed(1)} id,  ${this.cpu.wa.toFixed(1)} wa,  0.0 hi,  0.1 si,  0.0 st`,
      `MiB Mem :  ${mt.toFixed(1)} total,  ${this.livre().toFixed(1)} free,  ${this.usada().toFixed(1)} used,  ${this.mem.cache.toFixed(1)} buff/cache`,
      `MiB Swap:  ${this.mem.swapTotal.toFixed(1)} total,  ${(this.mem.swapTotal - this.mem.swapUsada).toFixed(1)} free,  ${this.mem.swapUsada.toFixed(1)} used.  ${this.disponivel().toFixed(1)} avail Mem`,
      '',
      '    PID USER      PR  NI    VIRT    RES  %CPU  %MEM     TIME+ COMMAND',
      ...ordem.map((p) => `${String(p.pid).padStart(7)} ${p.user.padEnd(9).slice(0, 9)} ${String(20 + (p.ni ?? 0)).padStart(3)} ${String(p.ni ?? 0).padStart(3)} ${String(p.rss * 1100).padStart(7)} ${String(p.rss * 1024).padStart(6)} ${p.cpu.toFixed(1).padStart(5)} ${p.mem.toFixed(1).padStart(5)} ${p.cpu > 50 ? '42:10.33' : ' 0:01.20'} ${p.cmd.replace(/^\S*\//, '').split(' ')[0]}`),
    ].join('\n')
  }

  private freeTexto(h: boolean, m = false) {
    const f = (mb: number) => (h ? (mb >= 1024 ? `${(mb / 1024).toFixed(1)}Gi` : `${Math.round(mb)}Mi`) : String(Math.round(m ? mb : mb * 1024)))
    const col = (v: string) => v.padStart(11)
    return [
      `               total        used        free      shared  buff/cache   available`,
      `Mem:  ${col(f(this.mem.total))} ${col(f(this.usada()))} ${col(f(this.livre()))} ${col(f(24))} ${col(f(this.mem.cache))} ${col(f(this.disponivel()))}`,
      `Swap: ${col(f(this.mem.swapTotal))} ${col(f(this.mem.swapUsada))} ${col(f(this.mem.swapTotal - this.mem.swapUsada))}`,
    ].join('\n')
  }

  private statusTexto(nome: string) {
    const s = this.servicos[nome]
    const ps = this.procs.filter((p) => p.unit === nome)
    const falhou = !s.ativo && this.journal.some((j) => j.unit === nome && j.prio <= 3)
    const linhasJ = this.journal.filter((j) => j.unit === nome).slice(-5)
    return [
      `${s.ativo ? '●' : falhou ? '×' : '○'} ${nome}.service - ${s.descricao}`,
      `     Loaded: loaded (/lib/systemd/system/${nome}.service; ${s.habilitado ? 'enabled' : 'disabled'}; preset: enabled)`,
      `     Active: ${s.ativo ? 'active (running) since Sat 2026-12-12 09:20:02 -03; 1min ago' : falhou ? 'failed (Result: exit-code) since Sat 2026-12-12 09:21:04 -03; 8s ago' : 'inactive (dead)'}`,
      ...(ps.length ? [`   Main PID: ${ps[0].pid} (${ps[0].cmd.replace(/^\S*\//, '').split(' ')[0]})`, `      Tasks: ${ps.length}`, `     Memory: ${ps.reduce((x, p) => x + p.rss, 0)}.0M`, `     CGroup: /system.slice/${nome}.service`, ...ps.map((p, i) => `             ${i === ps.length - 1 ? '└─' : '├─'}${p.pid} ${p.cmd}`)] : []),
      ...(linhasJ.length ? ['', ...linhasJ.map((j) => `${j.t} ${this.host} ${j.unit}[${ps[0]?.pid ?? 4000}]: ${j.msg}`)] : []),
    ].join('\n')
  }

  private journalctl(a: string[]) {
    const op = (f: string) => { const i = a.findIndex((x) => x === f); return i >= 0 ? a[i + 1] : undefined }
    let lista = [...this.journal]
    const u = op('-u') ?? a.find((x) => x.startsWith('--unit='))?.slice(7)
    if (u) lista = lista.filter((j) => j.unit === u.replace(/\.service$/, ''))
    const p = op('-p') ?? a.find((x) => x.startsWith('--priority='))?.slice(11)
    if (p) { const lim = /^\d$/.test(p) ? Number(p) : PRIO.indexOf(p); lista = lista.filter((j) => j.prio <= lim) }
    const desde = op('--since') ?? a.find((x) => x.startsWith('--since='))?.slice(8)
    if (desde) { const h = desde.match(/(\d\d:\d\d)/)?.[1]; if (h) lista = lista.filter((j) => j.t.startsWith('Dec 12') && j.t.slice(7, 12) >= h) }
    const g = op('-g') ?? op('--grep')
    if (g) lista = lista.filter((j) => new RegExp(g, 'i').test(j.msg))
    if (a.includes('-k') || a.includes('--dmesg')) lista = lista.filter((j) => j.kernel)
    if (a.includes('-b')) { const b = op('-b'); lista = lista.filter((j) => (b === '-1' ? j.boot === -1 : j.boot === undefined || j.boot === 0)) }
    if (a.includes('--list-boots')) return ' -1 a1c2… Fri 2026-12-11 23:02:11 -03—Sat 2026-12-12 03:14:09 -03\n  0 9fe7… Sat 2026-12-12 03:15:40 -03—Sat 2026-12-12 09:21:07 -03'
    if (a.includes('--disk-usage')) return 'Archived and active journals take up 3.8G in the file system.'
    const vac = a.find((x) => x.startsWith('--vacuum-size='))
    if (vac) return `Vacuuming done, freed 3.3G of archived journals from /var/log/journal/9fe7….`
    const n = op('-n')
    if (n) lista = lista.slice(-Number(n))
    if (a.includes('-e') || a.includes('-xe')) lista = lista.slice(-15)
    if (a.includes('-r')) lista = lista.reverse()
    if (!lista.length) return '-- No entries --'
    return lista.map((j) => `${j.t} ${this.host} ${j.kernel ? 'kernel' : j.unit}${j.kernel ? '' : '[' + (800 + j.unit.length * 13) + ']'}: ${j.msg}`).join('\n')
  }

  // ---------- comandos ----------

  protected override comando(args: string[], entrada?: string): { out: string; err: string; cod: number } {
    const [cmd, ...a] = args
    const ok = (out: string) => ({ out: out && !out.endsWith('\n') ? out + '\n' : out, err: '', cod: 0 })
    const falha = (e: string, cod = 1) => ({ out: '', err: e.endsWith('\n') ? e : e + '\n', cod })
    const naoOp = a.filter((x) => !x.startsWith('-'))
    const ehRoot = this.user === 'root'
    const deb = this.familia === 'debian'

    switch (cmd) {
      case 'ps': {
        if (a.includes('-ef')) return ok(['UID          PID    PPID  C STIME TTY          TIME CMD', ...this.procs.map((p) => `${p.user.padEnd(8)} ${String(p.pid).padStart(7)} ${String(p.ppid).padStart(7)}  0 ${(p.inicio ?? '08:00').padEnd(5)} ?        00:00:01 ${p.cmd}`)].join('\n'))
        let lista = [...this.procs]
        const sort = a.find((x) => x.startsWith('--sort='))?.slice(7)
        if (sort) {
          const campo = sort.replace(/^-/, '')
          const k = (p: Processo) => (campo.includes('mem') || campo === 'rss' ? p.rss : campo.includes('cpu') ? p.cpu : p.pid)
          lista.sort((x, y) => (sort.startsWith('-') ? k(y) - k(x) : k(x) - k(y)))
        }
        const iO = a.findIndex((x) => x === '-o' || x === '-eo')
        if (iO >= 0) {
          const cols = a[iO + 1].split(',')
          const v = (p: Processo, c: string) => (c === 'pid' ? p.pid : c === 'ppid' ? p.ppid : c === 'user' ? p.user : c === '%mem' ? p.mem.toFixed(1) : c === '%cpu' ? p.cpu.toFixed(1) : c === 'rss' ? p.rss * 1024 : c === 'ni' ? p.ni ?? 0 : c === 'stat' ? p.stat : c === 'comm' ? p.cmd.replace(/^\S*\//, '').split(' ')[0] : p.cmd)
          return ok([cols.map((c) => c.toUpperCase().replace('COMM', 'COMMAND').replace('CMD', 'CMD').padStart(c === 'cmd' || c === 'comm' || c === 'args' ? 0 : 6)).join(' '), ...lista.map((p) => cols.map((c) => String(v(p, c)).padStart(c === 'cmd' || c === 'comm' || c === 'args' ? 0 : 6)).join(' '))].join('\n'))
        }
        if (a.some((x) => /^-?aux$/.test(x)) || a.includes('aux')) return ok(this.psAux(lista))
        return ok(`    PID TTY          TIME CMD\n   3040 pts/0    00:00:00 bash\n${String(this.proxPid + 1).padStart(7)} pts/0    00:00:00 ps`)
      }
      case 'pgrep': {
        const nome = naoOp[0]
        const ps = this.procs.filter((p) => (a.includes('-f') ? p.cmd.includes(nome) : p.cmd.replace(/^\S*\//, '').split(' ')[0].includes(nome)))
        if (!ps.length) return { out: '', err: '', cod: 1 }
        return ok(ps.map((p) => (a.includes('-a') || a.includes('-l') ? `${p.pid} ${p.cmd}` : String(p.pid))).join('\n'))
      }
      case 'pidof': {
        const ps = this.procs.filter((p) => p.cmd.replace(/^\S*\//, '').split(' ')[0] === naoOp[0])
        return ps.length ? ok(ps.map((p) => p.pid).reverse().join(' ')) : { out: '', err: '', cod: 1 }
      }
      case 'kill':
      case 'pkill':
      case 'killall': {
        if (a[0] === '-l') return ok(' 1) SIGHUP\t 2) SIGINT\t 3) SIGQUIT\t 9) SIGKILL\t15) SIGTERM\t18) SIGCONT\t19) SIGSTOP')
        const sinalTxt = a.find((x) => /^-(\d+|[A-Z]+|s)$/.test(x))
        let sinal = 15
        if (sinalTxt) { const t = sinalTxt.slice(1).replace(/^SIG/, ''); sinal = /^\d+$/.test(t) ? Number(t) : SINAIS[t] ?? 15 }
        const alvos = cmd === 'kill' ? naoOp.map(Number) : this.procs.filter((p) => (a.includes('-f') ? p.cmd.includes(naoOp[0]) : p.cmd.replace(/^\S*\//, '').split(' ')[0] === naoOp[0] || (cmd === 'pkill' && p.cmd.replace(/^\S*\//, '').split(' ')[0].includes(naoOp[0])))).map((p) => p.pid)
        if (!alvos.length) return cmd === 'killall' ? falha(`${naoOp[0]}: no process found`) : { out: '', err: '', cod: 1 }
        let err = ''
        for (const pid of alvos) {
          const p = this.procs.find((x) => x.pid === pid)
          if (!p) { err += `bash: kill: (${pid}) - No such process\n`; continue }
          if (!ehRoot && p.user !== this.user) { err += cmd === 'kill' ? `bash: kill: (${pid}) - Operation not permitted\n` : `${cmd}: killing pid ${pid} failed: Operation not permitted\n`; continue }
          if (p.stat === 'Z') continue
          this.matar(pid, sinal)
        }
        return { out: '', err, cod: err ? 1 : 0 }
      }
      case 'nice': {
        const i = a.indexOf('-n')
        const v = i >= 0 ? Number(a[i + 1]) : 10
        if (v < 0 && !ehRoot) return falha('nice: cannot set niceness: Permission denied')
        const resto = i >= 0 ? a.slice(i + 2) : a
        const pid = this.proxPid += 7
        this.procs.push({ pid, ppid: 3040, user: this.user, cmd: resto.join(' '), cpu: 60, mem: 0.5, rss: 20, stat: 'RN', ni: v, inicio: '09:21' })
        return ok(`[1] ${pid}\n(rodando em segundo plano com prioridade ${v})`)
      }
      case 'renice': {
        const v = Number(a[a.indexOf('-n') + 1] ?? a[0])
        const pidTxt = a[a.indexOf('-p') + 1] ?? naoOp[naoOp.length - 1]
        const p = this.procs.find((x) => x.pid === Number(pidTxt))
        if (!p) return falha(`renice: failed to get priority for ${pidTxt} (process ID): No such process`)
        if (!ehRoot && (p.user !== this.user || v < (p.ni ?? 0))) return falha(`renice: failed to set priority for ${p.pid} (process ID): Permission denied`)
        const antes = p.ni ?? 0
        p.ni = v
        if (v > 0) p.stat = (p.stat ?? 'S').replace('N', '') + 'N'
        return ok(`${p.pid} (process ID) old priority ${antes}, new priority ${v}`)
      }
      case 'top':
      case 'htop':
        return ok(this.topTexto() + (cmd === 'htop' ? '\n(no terminal de prática, o htop mostra o mesmo que o top)' : a.some((x) => x.includes('b')) ? '' : '\n(no terminal de prática, o top mostra uma fotografia; no servidor ele fica atualizando até você apertar q)'))
      case 'uptime':
        return ok(` 09:21:07 up ${this.tempoLigado},  1 user,  load average: ${this.load.map((l) => l.toFixed(2)).join(', ')}`)
      case 'nproc': return ok(String(this.cpus))
      case 'lspci': {
        const k = a.some((x) => /^-\w*k/.test(x))
        return ok(this.pci.map((p) => `${p.slot} ${p.classe}: ${p.nome}${k ? `\n\tSubsystem: ${p.nome.split(' ')[0]} ${p.nome.split(' ')[1]}${p.driver ? `\n\tKernel driver in use: ${p.driver}` : ''}${p.modulos ? `\n\tKernel modules: ${p.modulos}` : ''}` : ''}`).join('\n'))
      }
      case 'ip': {
        if (naoOp[0] === 'link' || naoOp[0] === 'l') return ok(this.ifaces.map((f, i) => `${i + 1}: ${f.nome}: <${f.nome === 'lo' ? 'LOOPBACK,UP,LOWER_UP' : f.ip ? 'BROADCAST,MULTICAST,UP,LOWER_UP' : 'BROADCAST,MULTICAST'}> mtu ${f.nome === 'lo' ? 65536 : 1500} state ${f.nome === 'lo' ? 'UNKNOWN' : f.ip ? 'UP' : 'DOWN'}\n    link/${f.nome === 'lo' ? 'loopback' : 'ether'} ${f.mac}`).join('\n'))
        if (naoOp[0] === 'a' || naoOp[0] === 'addr' || a.includes('-br')) return ok(this.ifaces.map((f) => `${f.nome.padEnd(16)} ${(f.nome === 'lo' ? 'UNKNOWN' : f.ip ? 'UP' : 'DOWN').padEnd(14)} ${f.ip ?? ''}`).join('\n'))
        return super.comando(args, entrada)
      }
      case 'lsusb': return ok(this.usb.join('\n'))
      case 'lsblk': return ok(this.blk)
      case 'lsmem': return ok(`RANGE                                  SIZE  STATE REMOVABLE BLOCK\n0x0000000000000000-0x00000000bfffffff    3G online       yes  0-23\n0x0000000100000000-0x000000013fffffff    1G online       yes 32-39\n\nMemory block size:       128M\nTotal online memory:       ${Math.round(this.mem.total / 1024)}G\nTotal offline memory:      0B`)
      case 'lsmod': return ok(['Module                  Size  Used by', ...this.modulos.map((m) => `${m.nome.padEnd(22)} ${String(m.tam).padStart(7)}  ${m.usado}`)].join('\n'))
      case 'modinfo': {
        const n = naoOp[0]
        const m = this.disponiveis[n] ? { nome: n, desc: this.disponiveis[n].desc } : this.modulos.find((x) => x.nome === n)
        if (!m) return falha(`modinfo: ERROR: Module ${n} not found.`)
        return ok(`filename:       /lib/modules/6.1.0-28-amd64/kernel/drivers/${n}.ko.xz\ndescription:    ${('desc' in m && m.desc) || n}\nlicense:        GPL\nvermagic:       6.1.0-28-amd64 SMP preempt mod_unload modversions`)
      }
      case 'modprobe':
      case 'rmmod': {
        if (!ehRoot) return falha(`${cmd}: ERROR: could not insert '${naoOp[0]}': Operation not permitted`)
        const n = naoOp[0]
        if (cmd === 'rmmod' || a.includes('-r')) {
          const m = this.modulos.find((x) => x.nome === n)
          if (!m) return falha(`modprobe: FATAL: Module ${n} is not in kernel.`)
          if (m.usado !== '0' && !m.usado.startsWith('0')) return falha(`modprobe: FATAL: Module ${n} is in use.`)
          this.modulos = this.modulos.filter((x) => x.nome !== n)
          return ok('')
        }
        if (this.modulos.some((x) => x.nome === n)) return ok('')
        const d = this.disponiveis[n]
        if (!d) return falha(`modprobe: FATAL: Module ${n} not found in directory /lib/modules/6.1.0-28-amd64`)
        const bl = Object.values((this.no('/etc/modprobe.d') as { f?: Record<string, { t: string; c?: string }> })?.f ?? {}).some((f) => f.t === 'f' && new RegExp(`^\\s*blacklist\\s+${n}\\b`, 'm').test(f.c ?? ''))
        if (bl && !a.includes('--ignore-blacklist')) { /* blacklist só impede o carregamento automático; modprobe manual carrega */ }
        this.modulos.unshift({ nome: n, tam: 438272, usado: '0' })
        const efeito = d.ao_carregar
        if (efeito?.pci) { const p = this.pci.find((x) => x.slot === efeito.pci); if (p) p.driver = n }
        if (efeito?.iface) this.ifaces.push({ nome: efeito.iface, mac: '3c:fd:fe:a2:10:4c' })
        if (efeito?.dmesg) efeito.dmesg.forEach((l) => this.journal.push({ t: 'Dec 12 09:22:10', unit: 'kernel', prio: 6, kernel: true, msg: l }))
        return ok('')
      }
      case 'sysctl': {
        const ler = (k: string) => this.ler('/proc/sys/' + k.replace(/\./g, '/'))?.trim()
        const escrever = (k: string, v: string) => {
          const c = '/proc/sys/' + k.replace(/\./g, '/')
          const n = this.no(c)
          if (!n || n.t !== 'f') return `sysctl: cannot stat /proc/sys/${k.replace(/\./g, '/')}: No such file or directory`
          if (!ehRoot) return `sysctl: permission denied on key "${k}"`
          n.c = v + '\n'
          if (k === 'kernel.hostname') this.host = v
          return `${k} = ${v}`
        }
        if (a.includes('-a')) { const r: string[] = []; this.andar('/proc/sys', (c, n) => { if (n.t === 'f') r.push(`${c.slice(10).replace(/\//g, '.')} = ${n.c.trim()}`) }); return ok(r.sort().join('\n')) }
        if (a.includes('--system') || a.includes('-p')) {
          const iP = a.indexOf('-p')
          const arqs = iP >= 0 ? [a[iP + 1] ?? '/etc/sysctl.conf'] : ['/etc/sysctl.conf', ...Object.keys((this.no('/etc/sysctl.d') as { f?: Record<string, No> })?.f ?? {}).sort().map((k) => `/etc/sysctl.d/${k}`)]
          const out: string[] = []
          for (const f of arqs) {
            if (a.includes('--system')) out.push(`* Applying ${f} ...`)
            for (const l of (this.ler(f) ?? '').split('\n')) {
              const m = l.match(/^\s*([\w.-]+)\s*=\s*(\S+)\s*$/)
              if (m) out.push(escrever(m[1], m[2]))
            }
          }
          return ok(out.join('\n'))
        }
        const out: string[] = []
        let erro = ''
        for (const x of naoOp) {
          const m = x.match(/^([\w.-]+)=(.+)$/)
          if (m) { const r = escrever(m[1], m[2]); if (r.startsWith('sysctl:')) erro += r + '\n'; else out.push(r) }
          else { const v = ler(x); if (v === undefined) erro += `sysctl: cannot stat /proc/sys/${x.replace(/\./g, '/')}: No such file or directory\n`; else out.push(a.includes('-n') ? v : `${x} = ${v}`) }
        }
        return { out: out.length ? out.join('\n') + '\n' : '', err: erro, cod: erro ? 1 : 0 }
      }
      case 'ulimit': {
        if (a.includes('-a')) return ok(`core file size              (blocks, -c) 0\nmax user processes              (-u) 15288\nopen files                      (-n) ${this.ulimitN}\nstack size              (kbytes, -s) 8192`)
        if (a.includes('-Hn')) return ok('524288')
        const v = naoOp[0]
        if (!v) return ok(a.includes('-n') || !a.length ? (a.includes('-n') ? String(this.ulimitN) : 'unlimited') : String(this.ulimitN))
        if (Number(v) > 524288 && !ehRoot) return falha('bash: ulimit: open files: cannot modify limit: Operation not permitted')
        this.ulimitN = Number(v)
        return ok('')
      }
      case 'lscpu': return ok(`Architecture:            x86_64\nCPU(s):                  ${this.cpus}\nModel name:              Intel(R) Xeon(R) Gold 6248R CPU @ 3.00GHz\nThread(s) per core:      1\nCore(s) per socket:      ${this.cpus}`)
      case 'free': return ok(this.freeTexto(a.some((x) => /^-\w*h/.test(x)), a.some((x) => /^-\w*m/.test(x))))
      case 'vmstat': {
        const n = Number(naoOp[1] ?? 1)
        const r = Math.round(this.load[0])
        const b = this.procs.filter((p) => p.stat?.startsWith('D')).length
        const si = this.mem.swapUsada > this.mem.swapTotal * 0.5 ? 340 : 0
        const linhas = ['procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----', ' r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st']
        for (let i = 0; i < n; i++) linhas.push(`${String(r).padStart(2)} ${String(b).padStart(2)} ${String(this.mem.swapUsada * 1024).padStart(6)} ${String(this.livre() * 1024).padStart(6)} ${String(42000).padStart(6)} ${String(this.mem.cache * 1024 - 42000).padStart(6)} ${String(si ? si + i * 3 : 0).padStart(4)} ${String(si ? si + 12 : 0).padStart(4)} ${String(this.cpu.wa > 20 ? 48210 : 12).padStart(5)} ${String(this.cpu.wa > 20 ? 1200 : 40).padStart(5)} ${String(310 + i * 7).padStart(4)} ${String(620 + i * 11).padStart(4)} ${String(this.cpu.us).padStart(2)} ${String(this.cpu.sy).padStart(2)} ${String(this.cpu.id).padStart(2)} ${String(this.cpu.wa).padStart(2)}  0`)
        return ok(linhas.join('\n'))
      }
      case 'iostat': {
        return ok(['Device            r/s     w/s     rkB/s     wkB/s  r_await  w_await  aqu-sz  %util', ...this.discos.map((d) => `${d.nome.padEnd(12)} ${d.r.toFixed(2).padStart(7)} ${d.w.toFixed(2).padStart(7)} ${(d.r * 128).toFixed(1).padStart(9)} ${(d.w * 64).toFixed(1).padStart(9)} ${d.await.toFixed(2).padStart(8)} ${(d.await * 1.4).toFixed(2).padStart(8)} ${(d.util / 30).toFixed(2).padStart(7)} ${d.util.toFixed(1).padStart(6)}`)].join('\n'))
      }
      case 'swapon': return ok(this.mem.swapTotal ? `NAME      TYPE SIZE USED PRIO\n/swap.img file ${(this.mem.swapTotal / 1024).toFixed(0)}G ${this.mem.swapUsada}M   -2` : '')
      case 'dmesg': {
        if (!ehRoot && deb) return falha('dmesg: read kernel buffer failed: Operation not permitted')
        const k = this.journal.filter((j) => j.kernel)
        return ok(k.map((j, i) => `[${(98234.5 + i * 3.1).toFixed(6)}] ${j.msg}`).join('\n'))
      }
      case 'journalctl': {
        if (!ehRoot && !this.gruposDe(this.user).some((g) => ['adm', 'systemd-journal', 'wheel', 'sudo'].includes(g))) return ok('Hint: You are currently not seeing messages from other users and the system.\n      Users in groups \'adm\', \'systemd-journal\' can see all messages.\n-- No entries --')
        return ok(this.journalctl(a))
      }
      case 'systemctl': {
        const acao = naoOp[0] ?? 'list-units'
        const nome = (naoOp[1] ?? '').replace(/\.service$/, '')
        const s = this.servicos[nome]
        if (acao === 'list-units' || acao === 'list-unit-files') {
          const lista = Object.entries(this.servicos).filter(([, v]) => (a.includes('--failed') ? !v.ativo && this.journal.some((j) => j.prio <= 3) : a.includes('--state=running') ? v.ativo : true))
          if (a.includes('--failed') && !lista.length) return ok('  UNIT LOAD ACTIVE SUB DESCRIPTION\n0 loaded units listed.')
          return ok(['  UNIT                  LOAD   ACTIVE   SUB     DESCRIPTION', ...lista.map(([k, v]) => `${!v.ativo && a.includes('--failed') ? '●' : ' '} ${(k + '.service').padEnd(21)} loaded ${(v.ativo ? 'active' : a.includes('--failed') ? 'failed' : 'inactive').padEnd(8)} ${(v.ativo ? 'running' : a.includes('--failed') ? 'failed' : 'dead').padEnd(7)} ${v.descricao}`), '', `${lista.length} loaded units listed.`].join('\n'))
        }
        if (acao === 'daemon-reload') return ehRoot ? ok('') : falha('Failed to reload daemon: Access denied')
        if (!s) return falha(`${acao === 'status' ? 'Unit' : `Failed to ${acao} ${nome}.service: Unit`} ${nome}.service could not be found.`, 4)
        if (acao === 'status') return { out: this.statusTexto(nome) + '\n', err: '', cod: s.ativo ? 0 : 3 }
        if (acao === 'is-active') return { out: (s.ativo ? 'active' : this.journal.some((j) => j.unit === nome && j.prio <= 3) ? 'failed' : 'inactive') + '\n', err: '', cod: s.ativo ? 0 : 3 }
        if (acao === 'is-enabled') return { out: (s.habilitado ? 'enabled' : 'disabled') + '\n', err: '', cod: s.habilitado ? 0 : 1 }
        if (acao === 'cat') return ok(`# /lib/systemd/system/${nome}.service\n${s.unitFile ?? `[Unit]\nDescription=${s.descricao}\n\n[Service]\nExecStart=/usr/sbin/${nome}\n\n[Install]\nWantedBy=multi-user.target`}`)
        if (!ehRoot) return falha(`Failed to ${acao} ${nome}.service: Access denied\nSee system logs and 'systemctl status ${nome}.service' for details.`)
        if (acao === 'enable' || acao === 'disable') {
          const antes = s.habilitado
          s.habilitado = acao === 'enable'
          let out = antes === s.habilitado ? '' : acao === 'enable' ? `Created symlink /etc/systemd/system/multi-user.target.wants/${nome}.service → /lib/systemd/system/${nome}.service.` : `Removed "/etc/systemd/system/multi-user.target.wants/${nome}.service".`
          if (a.includes('--now')) { const r = this.comando(['systemctl', acao === 'enable' ? 'start' : 'stop', nome]); out += r.err }
          return ok(out)
        }
        if (acao === 'stop') {
          this.procs.filter((p) => p.unit === nome).forEach((p) => { this.procs = this.procs.filter((x) => x.pid !== p.pid) })
          s.ativo = false
          this.registrarJ(nome, 6, `Stopping ${s.descricao}...`)
          this.registrarJ(nome, 6, `${nome}.service: Deactivated successfully.`)
          return ok('')
        }
        if (acao === 'start' || acao === 'restart' || acao === 'reload') {
          if (acao === 'reload' && !s.ativo) return falha(`${nome}.service is not active, cannot reload.`)
          if (acao !== 'start') this.procs = this.procs.filter((p) => p.unit !== nome)
          if (this.quebrado(s)) {
            s.ativo = false
            this.registrarJ(nome, 6, `Starting ${s.descricao}...`)
            s.falha!.forEach((l) => this.registrarJ(nome, 3, l))
            this.registrarJ(nome, 3, `${nome}.service: Control process exited, code=exited, status=1/FAILURE`)
            this.registrarJ(nome, 3, `${nome}.service: Failed with result 'exit-code'.`)
            this.registrarJ(nome, 3, `Failed to start ${s.descricao}.`)
            return falha(`Job for ${nome}.service failed because the control process exited with error code.\nSee "systemctl status ${nome}.service" and "journalctl -xeu ${nome}.service" for details.`)
          }
          if (!s.ativo || acao === 'restart') { this.subirProcessos(nome, s); this.registrarJ(nome, 6, acao === 'reload' ? `Reloaded ${s.descricao}.` : `Started ${s.descricao}.`) }
          s.ativo = true
          return ok('')
        }
        return falha(`Unknown command verb ${acao}.`)
      }
      case 'apt':
      case 'apt-get': {
        if (!deb) return falha(`bash: ${cmd}: command not found`, 127)
        const sub = naoOp[0]
        if (['update', 'install', 'remove', 'purge', 'upgrade', 'autoremove'].includes(sub) && !ehRoot) return falha('E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)\nE: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?')
        if (sub === 'update') { this.indiceAtualizado = true; return ok('Hit:1 http://deb.debian.org/debian bookworm InRelease\nGet:2 http://security.debian.org/debian-security bookworm-security InRelease [48.0 kB]\nGet:3 http://security.debian.org/debian-security bookworm-security/main amd64 Packages [241 kB]\nFetched 289 kB in 1s (312 kB/s)\nReading package lists... Done\n3 packages can be upgraded. Run \'apt list --upgradable\' to see them.') }
        if (sub === 'search') return ok(['Sorting... Done', 'Full Text Search... Done', ...Object.entries(this.repositorio).filter(([k, v]) => k.includes(naoOp[1]) || v.resumo.toLowerCase().includes(naoOp[1])).map(([k, v]) => `${k}/stable ${v.versao} amd64${this.instalados[k] ? ' [installed]' : ''}\n  ${v.resumo}\n`)].join('\n'))
        if (sub === 'show') { const p = this.repositorio[naoOp[1]]; return p ? ok(`Package: ${naoOp[1]}\nVersion: ${p.versao}\nDepends: ${(p.deps ?? []).join(', ')}\nInstalled-Size: ${p.tam ?? '1.2 MB'}\nDescription: ${p.resumo}`) : falha(`N: Unable to locate package ${naoOp[1]}\nE: No packages found`) }
        if (sub === 'list') return ok(['Listing... Done', ...Object.entries(a.includes('--installed') ? this.instalados : a.includes('--upgradable') ? { openssl: '3.0.15-1~deb12u1', 'libssl3': '3.0.15-1~deb12u1', tzdata: '2024b-0+deb12u1' } : Object.fromEntries(Object.entries(this.repositorio).map(([k, v]) => [k, v.versao]))).map(([k, v]) => `${k}/stable,now ${v} amd64${a.includes('--installed') ? ' [installed]' : ''}`)].join('\n'))
        if (sub === 'install') {
          const pedidos = naoOp.slice(1)
          if (!this.indiceAtualizado) return falha(`Reading package lists... Done\nE: Failed to fetch http://deb.debian.org/debian/pool/main/${pedidos[0][0]}/${pedidos[0]}/${pedidos[0]}_${this.repositorio[pedidos[0]]?.versao ?? '1.0'}_amd64.deb  404  Not Found [IP: 151.101.2.132 80]\nE: Unable to fetch some archives, maybe run apt-get update or try with --fix-missing?`, 100)
          const novos: string[] = []
          const resolver = (n: string): string | undefined => {
            const p = this.repositorio[n]
            if (!p) return n
            if (this.instalados[n] || novos.includes(n)) return
            for (const d of p.deps ?? []) { const e = resolver(d); if (e) return e }
            novos.push(n)
          }
          for (const n of pedidos) { const erro = resolver(n); if (erro) return falha(`Reading package lists... Done\nBuilding dependency tree... Done\nE: Unable to locate package ${erro}`, 100) }
          if (!novos.length) return ok(`Reading package lists... Done\n${pedidos.map((p) => `${p} is already the newest version (${this.instalados[p]}).`).join('\n')}\n0 upgraded, 0 newly installed, 0 to remove and 3 not upgraded.`)
          const extras = novos.filter((n) => !pedidos.includes(n))
          novos.forEach((n) => { this.instalados[n] = this.repositorio[n].versao; for (const f of this.repositorio[n].arquivos ?? []) this.colocar(f, { t: 'f', c: '', dono: 'root', modo: f.includes('/bin/') ? 0o755 : 0o644 }) })
          for (const n of novos) if (this.servicos[n] === undefined && ['nginx', 'apache2', 'mariadb-server', 'chrony'].includes(n)) { this.servicos[n] = { descricao: `A high performance web server and a reverse proxy server`, ativo: false, habilitado: true }; this.comando(['systemctl', 'start', n]) }
          return ok(['Reading package lists... Done', 'Building dependency tree... Done', ...(extras.length ? ['The following additional packages will be installed:', `  ${extras.join(' ')}`] : []), 'The following NEW packages will be installed:', `  ${novos.join(' ')}`, `0 upgraded, ${novos.length} newly installed, 0 to remove and 3 not upgraded.`, ...novos.map((n, i) => `Get:${i + 1} http://deb.debian.org/debian bookworm/main amd64 ${n} amd64 ${this.repositorio[n].versao}`), ...novos.map((n) => `Setting up ${n} (${this.repositorio[n].versao}) ...`), '(no terminal de prática, a confirmação [Y/n] foi aceita sozinha)'].join('\n'))
        }
        if (sub === 'remove' || sub === 'purge') {
          const n = naoOp[1]
          if (!this.instalados[n]) return ok(`Package '${n}' is not installed, so not removed`)
          delete this.instalados[n]
          if (this.servicos[n]) { this.comando(['systemctl', 'stop', n]); delete this.servicos[n] }
          return ok(`The following packages will be REMOVED:\n  ${n}${sub === 'purge' ? '*' : ''}\n0 upgraded, 0 newly installed, 1 to remove and 3 not upgraded.\nRemoving ${n} ...${sub === 'purge' ? `\nPurging configuration files for ${n} ...` : ''}`)
        }
        if (sub === 'upgrade') return ok('The following packages will be upgraded:\n  libssl3 openssl tzdata\n3 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.\nSetting up openssl (3.0.15-1~deb12u1) ...')
        if (sub === 'autoremove') return ok('0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.')
        return falha(`E: Invalid operation ${sub}`)
      }
      case 'dpkg': {
        if (a.includes('-l')) { const f = naoOp[0]; return ok(['Desired=Unknown/Install/Remove/Purge/Hold', '||/ Name           Version          Architecture Description', '+++-==============-================-============-=================', ...Object.entries(this.instalados).filter(([k]) => !f || k.includes(f.replace(/\*/g, ''))).map(([k, v]) => `ii  ${k.padEnd(14)} ${v.padEnd(16)} amd64        ${this.repositorio[k]?.resumo ?? ''}`)].join('\n')) }
        if (a.includes('-S')) { const f = naoOp[0]; const p = Object.entries(this.repositorio).find(([, v]) => v.arquivos?.includes(f)); return p ? ok(`${p[0]}: ${f}`) : falha(`dpkg-query: no path found matching pattern ${f}`) }
        if (a.includes('-L')) { const p = this.repositorio[naoOp[0]]; return p && this.instalados[naoOp[0]] ? ok((p.arquivos ?? []).join('\n')) : falha(`dpkg-query: package '${naoOp[0]}' is not installed`) }
        if (a.includes('--configure')) return ehRoot ? ok('Setting up nginx-common (1.22.1-9) ...\nSetting up nginx (1.22.1-9) ...') : falha('dpkg: error: requested operation requires superuser privilege')
        return falha('dpkg: error: need an action option')
      }
      case 'dnf':
      case 'yum': {
        if (deb) return falha(`bash: ${cmd}: command not found`, 127)
        const sub = naoOp[0]
        if (['install', 'remove', 'upgrade', 'update'].includes(sub) && !ehRoot) return falha('Error: This command has to be run with superuser privileges (under the root user on most systems).')
        if (sub === 'install') {
          const n = naoOp[1]
          const p = this.repositorio[n]
          if (!p) return falha(`Last metadata expiration check: 0:12:44 ago on Sat 12 Dec 2026 09:08:22 AM -03.\nNo match for argument: ${n}\nError: Unable to find a match: ${n}`)
          if (this.instalados[n]) return ok(`Package ${n}-${p.versao}.x86_64 is already installed.\nDependencies resolved.\nNothing to do.\nComplete!`)
          const deps = (p.deps ?? []).filter((d) => !this.instalados[d])
          ;[...deps, n].forEach((d) => { this.instalados[d] = this.repositorio[d]?.versao ?? '1.0' })
          return ok(`Dependencies resolved.\n================================================================\n Package        Arch     Version          Repository     Size\n================================================================\nInstalling:\n ${n.padEnd(14)} x86_64   ${p.versao.padEnd(16)} appstream      ${p.tam ?? '1.2 M'}\n${deps.length ? `Installing dependencies:\n${deps.map((d) => ` ${d.padEnd(14)} x86_64   ${this.repositorio[d]?.versao ?? '1.0'}`).join('\n')}\n` : ''}\nTransaction Summary\n================================================================\nInstall  ${deps.length + 1} Packages\n\n(no terminal de prática, a confirmação [y/N] foi aceita sozinha)\nInstalled:\n  ${[n, ...deps].join(' ')}\n\nComplete!`)
        }
        if (sub === 'remove') { const n = naoOp[1]; if (!this.instalados[n]) return falha(`No match for argument: ${n}\nNo packages marked for removal.`); delete this.instalados[n]; return ok(`Removing:\n ${n}\nRemoved:\n  ${n}\n\nComplete!`) }
        if (sub === 'search') return ok(Object.entries(this.repositorio).filter(([k, v]) => k.includes(naoOp[1]) || v.resumo.toLowerCase().includes(naoOp[1])).map(([k, v]) => `${k}.x86_64 : ${v.resumo}`).join('\n'))
        if (sub === 'info') { const p = this.repositorio[naoOp[1]]; return p ? ok(`Name         : ${naoOp[1]}\nVersion      : ${p.versao}\nSize         : ${p.tam ?? '1.2 M'}\nSummary      : ${p.resumo}\n${this.instalados[naoOp[1]] ? 'Repository   : @System' : 'Repository   : appstream'}`) : falha(`Error: No matching Packages to list`) }
        if (sub === 'check-update') return { out: 'openssl.x86_64     1:3.0.7-28.el9_5    baseos\ntzdata.noarch      2024b-2.el9         baseos\n', err: '', cod: 100 }
        if (sub === 'history') return ok('ID     | Command line             | Date and time    | Action(s)      | Altered\n-------------------------------------------------------------------------------\n     3 | install httpd            | 2026-12-10 14:02 | Install        |    9\n     2 | upgrade                  | 2026-12-01 03:00 | Upgrade        |   41\n     1 |                          | 2026-11-30 10:15 | Install        |  398 EE')
        if (sub === 'upgrade' || sub === 'update') return ok('Upgrading:\n openssl  tzdata\nComplete!')
        return falha(`No such command: ${sub}.`)
      }
      case 'rpm': {
        if (deb) return falha('bash: rpm: command not found', 127)
        if (a.includes('-qa')) return ok(Object.entries(this.instalados).map(([k, v]) => `${k}-${v}.x86_64`).join('\n'))
        if (a.includes('-qf')) { const f = naoOp[0]; const p = Object.entries(this.repositorio).find(([, v]) => v.arquivos?.includes(f)); return p ? ok(`${p[0]}-${p[1].versao}.x86_64`) : falha(`file ${f} is not owned by any package`) }
        if (a.includes('-qi') || a.includes('-q')) { const n = naoOp[0]; return this.instalados[n] ? ok(a.includes('-qi') ? `Name        : ${n}\nVersion     : ${this.instalados[n]}\nSummary     : ${this.repositorio[n]?.resumo ?? ''}` : `${n}-${this.instalados[n]}.x86_64`) : falha(`package ${n} is not installed`) }
        return falha('rpm: no operation specified')
      }
    }
    // Testes de configuração (nginx -t, sshd -t...)
    const servicoTeste = Object.values(this.servicos).find((s) => s.teste && args.join(' ').startsWith(s.teste.cmd))
    if (servicoTeste?.teste) {
      if (!ehRoot) return falha(`${servicoTeste.teste.cmd.split(' ')[0]}: [alert] could not open error log file: open() "/var/log/nginx/error.log" failed (13: Permission denied)`)
      return this.quebrado(servicoTeste) ? falha(servicoTeste.teste.erro) : { out: '', err: servicoTeste.teste.ok + '\n', cod: 0 }
    }
    return super.comando(args, entrada)
  }
}
