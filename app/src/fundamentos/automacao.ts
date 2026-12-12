import { ShellRede, type OpcoesRede, naRede } from './rede'
import type { No } from './shell'

/**
 * Automação e segurança: um interpretador de shell script de verdade (if, for,
 * while, funções, set -euo pipefail, bash -x), crontab e timers do systemd,
 * rsync local e remoto, SELinux com contextos que acompanham o mv, fail2ban e tmux.
 */

export interface OpcoesAuto extends OpcoesRede {
  /** Crontab de cada usuário. */
  crontabs?: Record<string, string>
  /** Linhas de log do cron já existentes (journal e syslog). */
  cronLog?: { t: string; msg: string }[]
  selinux?: 'enforcing' | 'permissive'
  /** Rótulos de SELinux fora do padrão (ex.: um arquivo que veio do home com mv). */
  rotulos?: Record<string, string>
  /** Servidor web local servindo esta pasta na porta 80. */
  web?: { raiz: string; processo: 'nginx' | 'httpd' }
  fail2ban?: { banidos: string[]; falhas?: number }
  /** user@ip que já aceitam a chave ~/.ssh/id_ed25519 (cria a chave). */
  sshPronto?: string[]
  /** Comandos demorados: o que mostram ao começar e o que já terão mostrado quando você voltar ao tmux. */
  demorados?: Record<string, { inicio: string[]; fim: string[] }>
}

type R = { out: string; err: string; cod: number }

// ---------- shell script: estrutura ----------

type Bloco =
  | { t: 'cmd'; linha: string; n: number }
  | { t: 'if'; ramos: { cond: string; n: number; corpo: Bloco[] }[]; senao?: Bloco[] }
  | { t: 'for'; v: string; itens: string; n: number; corpo: Bloco[] }
  | { t: 'while'; cond: string; n: number; corpo: Bloco[]; de?: string }
  | { t: 'func'; nome: string; corpo: Bloco[] }

class Sair { constructor(public cod: number) {} }
class Voltar { constructor(public cod: number) {} }
class ErroSintaxe { constructor(public msg: string) {} }

const semComentario = (l: string) => {
  let q: string | null = null
  for (let i = 0; i < l.length; i++) {
    const c = l[i]
    if (q) { if (c === q) q = null; continue }
    if (c === '"' || c === "'") q = c
    else if (c === '#' && (i === 0 || /\s/.test(l[i - 1])) && l[i - 1] !== '$') return l.slice(0, i)
  }
  return l
}

/** Quebra em linhas lógicas: "if x; then" vira "if x" + "then", "fi" no fim da linha vira linha própria. */
function linhasLogicas(texto: string) {
  const out: { l: string; n: number }[] = []
  texto.split('\n').forEach((bruta, i) => {
    let l = semComentario(bruta).trim()
    if (!l) return
    l = l.replace(/;\s*(then|do|fi|done|else|elif)\b/g, '\n$1')
    l = l.replace(/^(\w[\w-]*)\s*\(\)\s*\{\s*(.+?);?\s*\}$/, '$1() {\n$2\n}')
    for (let parte of l.split('\n')) {
      parte = parte.trim()
      const m = parte.match(/^(then|do|else)\s+(.+)$/)
      if (m) { out.push({ l: m[1], n: i + 1 }); out.push({ l: m[2].trim(), n: i + 1 }) } else if (parte) out.push({ l: parte, n: i + 1 })
    }
  })
  return out
}

function analisar(texto: string, nome: string): Bloco[] {
  const ls = linhasLogicas(texto)
  let i = 0
  const ultima = texto.split('\n').length
  const fimInesperado = () => new ErroSintaxe(`${nome}: line ${ultima}: syntax error: unexpected end of file`)
  const tokenInesperado = (tok: string, n: number) => new ErroSintaxe(`${nome}: line ${n}: syntax error near unexpected token \`${tok}'`)
  const bloco = (fins: string[]): Bloco[] => {
    const out: Bloco[] = []
    while (i < ls.length) {
      const { l, n } = ls[i]
      const pal = l.split(/\s+/)[0]
      if (fins.includes(pal) || (fins.includes('}') && l === '}')) return out
      if (['fi', 'done', 'then', 'do', 'else', 'elif'].includes(pal) || l === '}') throw tokenInesperado(pal, n)
      i++
      if (pal === 'if') {
        const ramos: { cond: string; n: number; corpo: Bloco[] }[] = []
        let cond = l.slice(2).trim(), nc = n
        let senao: Bloco[] | undefined
        for (;;) {
          if (ls[i]?.l !== 'then') throw i >= ls.length ? fimInesperado() : tokenInesperado(ls[i].l.split(/\s+/)[0], ls[i].n)
          i++
          const corpo = bloco(['elif', 'else', 'fi'])
          ramos.push({ cond, n: nc, corpo })
          if (i >= ls.length) throw fimInesperado()
          const k = ls[i].l.split(/\s+/)[0]
          if (k === 'elif') { cond = ls[i].l.slice(4).trim(); nc = ls[i].n; i++; continue }
          if (k === 'else') { i++; senao = bloco(['fi']); if (i >= ls.length) throw fimInesperado() }
          i++
          break
        }
        out.push({ t: 'if', ramos, senao })
      } else if (pal === 'for') {
        const m = l.match(/^for\s+(\w+)(?:\s+in\s+(.*))?$/)
        if (!m) throw tokenInesperado(l.split(/\s+/)[1] ?? 'newline', n)
        if (ls[i]?.l !== 'do') throw i >= ls.length ? fimInesperado() : tokenInesperado(ls[i].l.split(/\s+/)[0], ls[i].n)
        i++
        const corpo = bloco(['done'])
        if (i >= ls.length) throw fimInesperado()
        i++
        out.push({ t: 'for', v: m[1], itens: m[2] ?? '"$@"', n, corpo })
      } else if (pal === 'while' || pal === 'until') {
        if (ls[i]?.l !== 'do') throw i >= ls.length ? fimInesperado() : tokenInesperado(ls[i].l.split(/\s+/)[0], ls[i].n)
        i++
        const corpo = bloco(['done'])
        if (i >= ls.length) throw fimInesperado()
        const de = ls[i].l.match(/^done\s*<\s*(\S+)/)?.[1]
        i++
        out.push({ t: 'while', cond: (pal === 'until' ? '! ' : '') + l.slice(pal.length).trim(), n, corpo, de })
      } else if (/^(function\s+\w[\w-]*|\w[\w-]*\s*\(\))\s*\{?$/.test(l)) {
        const nomeF = l.replace(/^function\s+/, '').replace(/\s*\(\).*$|\s*\{$/, '').trim()
        if (!l.endsWith('{')) { if (ls[i]?.l !== '{') throw fimInesperado(); i++ }
        const corpo = bloco(['}'])
        if (i >= ls.length) throw fimInesperado()
        i++
        out.push({ t: 'func', nome: nomeF, corpo })
      } else out.push({ t: 'cmd', linha: l, n })
    }
    if (fins.length) throw fimInesperado()
    return out
  }
  return bloco([])
}

// ---------- datas ----------

const DIAS_SEM = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MESES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const p2 = (n: number) => String(n).padStart(2, '0')

function formatarData(fmt: string, d = new Date(Date.UTC(2026, 11, 12, 9, 20, 41))) {
  const m: Record<string, string> = {
    Y: String(d.getUTCFullYear()), m: p2(d.getUTCMonth() + 1), d: p2(d.getUTCDate()), H: p2(d.getUTCHours()), M: p2(d.getUTCMinutes()), S: p2(d.getUTCSeconds()),
    F: `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`, T: `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`,
    s: String(Math.floor(d.getTime() / 1000) + 3 * 3600), a: DIAS_SEM[d.getUTCDay()], b: MESES[d.getUTCMonth()], A: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getUTCDay()], u: String(d.getUTCDay() || 7), j: String(346).padStart(3, '0'), Z: '-03', z: '-0300', '%': '%',
  }
  return fmt.replace(/%([a-zA-Z%])/g, (x, k) => m[k] ?? x)
}

/** Próxima vez que uma expressão OnCalendar casa, a partir de agora. */
function proximoCalendario(spec: string): { normal: string; quando: Date } | undefined {
  const atalhos: Record<string, string> = { minutely: '*-*-* *:*:00', hourly: '*-*-* *:00:00', daily: '*-*-* 00:00:00', weekly: 'Mon *-*-* 00:00:00', monthly: '*-*-01 00:00:00', yearly: '*-01-01 00:00:00' }
  let s = atalhos[spec.trim()] ?? spec.trim()
  const partes = s.split(/\s+/)
  let dias: number[] | null = null
  if (/^[A-Z][a-z]{2}/.test(partes[0])) {
    dias = []
    for (const p of partes.shift()!.split(',')) {
      const [a, b] = p.split('..').map((x) => DIAS_SEM.indexOf(x))
      if (a < 0 || (b !== undefined && b < 0)) return undefined
      if (b === undefined) dias.push(a); else for (let k = a; k !== (b + 1) % 7; k = (k + 1) % 7) dias.push(k)
    }
  }
  let data = '*-*-*'
  let hora = '00:00:00'
  if (partes.length === 2) [data, hora] = partes
  else if (partes.length === 1) { if (partes[0].includes(':')) hora = partes[0]; else data = partes[0] }
  const hp = hora.split(':')
  while (hp.length < 3) hp.push('00')
  const [ano, mes, dia] = data.split('-')
  const casa = (pad: string, v: number) => pad === '*' || pad.split(',').some((x) => { const [b, st] = x.split('/'); if (st) return v >= (b === '*' ? 0 : +b) && (v - (b === '*' ? 0 : +b)) % +st === 0; if (x.includes('..')) { const [a, c] = x.split('..').map(Number); return v >= a && v <= c } return +x === v })
  if ([ano, mes, dia, ...hp].some((x) => x === undefined || !/^[\d*/.,]+$/.test(x))) return undefined
  const ini = Date.UTC(2026, 11, 12, 9, 21, 0)
  for (let t = ini; t < ini + 400 * 86400e3; t += 60e3) {
    const d = new Date(t)
    if (dias && !dias.includes(d.getUTCDay())) continue
    if (!casa(ano, d.getUTCFullYear()) || !casa(mes, d.getUTCMonth() + 1) || !casa(dia, d.getUTCDate()) || !casa(hp[0], d.getUTCHours()) || !casa(hp[1], d.getUTCMinutes())) continue
    const nd = dias ? (dias.length === 7 ? '' : dias.length > 2 && dias.every((x, k) => k === 0 || x === (dias![k - 1] + 1) % 7) ? `${DIAS_SEM[dias[0]]}..${DIAS_SEM[dias[dias.length - 1]]} ` : dias.map((x) => DIAS_SEM[x]).join(',') + ' ') : ''
    const pad = (x: string, n = 2) => (x === '*' ? '*' : x.split(',').map((y) => (/^\d+$/.test(y) ? y.padStart(n, '0') : y)).join(','))
    return { normal: `${nd}${pad(ano, 4)}-${pad(mes)}-${pad(dia)} ${pad(hp[0])}:${pad(hp[1])}:${pad(hp[2])}`, quando: d }
  }
  return undefined
}

const fmtSystemd = (d: Date, utc = false) => {
  const x = utc ? new Date(d.getTime() + 3 * 3600e3) : d
  return `${DIAS_SEM[x.getUTCDay()]} ${x.getUTCFullYear()}-${p2(x.getUTCMonth() + 1)}-${p2(x.getUTCDate())} ${p2(x.getUTCHours())}:${p2(x.getUTCMinutes())}:${p2(x.getUTCSeconds())} ${utc ? 'UTC' : '-03'}`
}
const falta = (d: Date) => {
  const min = Math.round((d.getTime() - Date.UTC(2026, 11, 12, 9, 20, 41)) / 60e3)
  const dd = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), mm = min % 60
  return dd ? `${dd} day${dd > 1 ? 's' : ''} ${h}h` : h ? `${h}h ${mm}min` : `${mm}min`
}

// ---------- cron ----------

const CAMPOS_CRON = [
  { nome: 'minute', min: 0, max: 59 },
  { nome: 'hour', min: 0, max: 23 },
  { nome: 'day-of-month', min: 1, max: 31 },
  { nome: 'month', min: 1, max: 12 },
  { nome: 'day-of-week', min: 0, max: 7 },
]
export function campoCronOk(v: string, min: number, max: number) {
  return v.split(',').every((parte) => {
    const [base, passo] = parte.split('/')
    if (passo !== undefined && !/^\d+$/.test(passo)) return false
    if (base === '*') return true
    const [a, b] = base.split('-')
    const num = (x: string) => /^\d+$/.test(x) && +x >= min && +x <= max
    const nomes = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|sun|mon|tue|wed|thu|fri|sat)$/i
    return (num(a) || nomes.test(a)) && (b === undefined || num(b) || nomes.test(b))
  })
}
function validarCrontab(texto: string, sistema = false) {
  const linhas = texto.split('\n')
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i].trim()
    if (!l || l.startsWith('#') || /^\w+\s*=/.test(l)) continue
    if (/^@(reboot|yearly|annually|monthly|weekly|daily|midnight|hourly)\s+\S/.test(l)) continue
    if (l.startsWith('@')) return { linha: i + 1, erro: 'bad time specifier' }
    const p = l.split(/\s+/)
    for (let k = 0; k < 5; k++) if (p[k] === undefined || !campoCronOk(p[k], CAMPOS_CRON[k].min, CAMPOS_CRON[k].max)) return { linha: i + 1, erro: `bad ${CAMPOS_CRON[k].nome}` }
    if (p.length < (sistema ? 7 : 6)) return { linha: i + 1, erro: sistema ? 'bad username' : 'bad command' }
  }
  return undefined
}

// ---------- SELinux ----------

const TIPOS_CAMINHO: [RegExp, string][] = [
  [/^\/var\/www(\/|$)/, 'httpd_sys_content_t'],
  [/^\/home\/[^/]+$/, 'user_home_dir_t'],
  [/^\/home\//, 'user_home_t'],
  [/^\/root(\/|$)/, 'admin_home_t'],
  [/^\/tmp(\/|$)/, 'user_tmp_t'],
  [/^\/etc(\/|$)/, 'etc_t'],
  [/^\/var\/log(\/|$)/, 'var_log_t'],
  [/^\/srv(\/|$)/, 'var_t'],
  [/^\/(usr|opt)(\/|$)/, 'usr_t'],
]

type ComCtx = No & { ctx?: string }

export class ShellAuto extends ShellRede {
  crontabs: Record<string, string>
  selinux?: 'enforcing' | 'permissive'
  regrasFcontext: { re: RegExp; texto: string; tipo: string }[] = []
  web?: OpcoesAuto['web']
  fail2ban?: { banidos: string[]; falhas: number; total: number }
  timers: Record<string, { habilitado: boolean; ativo: boolean; ultima?: Date }> = {}
  tmux: Record<string, { janelas: number; paineis: number; buffer: string[]; pendente?: string[]; criada: string }> = {}
  dentroTmux?: string
  demorados: OpcoesAuto['demorados']
  private profundidade = 0
  private auditN = 412

  constructor(o: OpcoesAuto = {}) {
    super(o)
    const deb = this.familia === 'debian'
    if (!this.no('/usr/local/bin')) this.colocar('/usr/local/bin', { t: 'd', f: {}, dono: 'root', modo: 0o755 })
    this.crontabs = { ...(o.crontabs ?? {}) }
    this.demorados = o.demorados
    if (!this.servicos[deb ? 'cron' : 'crond']) this.servicos[deb ? 'cron' : 'crond'] = { descricao: deb ? 'Regular background program processing daemon' : 'Command Scheduler', ativo: true, habilitado: true }
    if (!this.ler('/etc/crontab')) this.colocar('/etc/crontab', { t: 'f', c: `# /etc/crontab: system-wide crontab\nSHELL=/bin/sh\nPATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin\n\n# m h dom mon dow user\tcommand\n17 *\t* * *\troot\tcd / && run-parts --report /etc/cron.hourly\n25 6\t* * *\troot\ttest -x /usr/sbin/anacron || { cd / && run-parts --report /etc/cron.daily; }\n47 6\t* * 7\troot\ttest -x /usr/sbin/anacron || { cd / && run-parts --report /etc/cron.weekly; }\n52 6\t1 * *\troot\ttest -x /usr/sbin/anacron || { cd / && run-parts --report /etc/cron.monthly; }\n`, dono: 'root', modo: 0o644 })
    for (const d of ['cron.d', 'cron.hourly', 'cron.daily', 'cron.weekly', 'cron.monthly']) if (!this.no('/etc/' + d)) this.colocar('/etc/' + d, { t: 'd', f: {}, dono: 'root', modo: 0o755 })
    if (!this.no('/etc/cron.daily/logrotate')) this.colocar('/etc/cron.daily/logrotate', { t: 'f', c: '#!/bin/sh\n/usr/sbin/logrotate /etc/logrotate.conf\n', dono: 'root', modo: 0o755 })
    for (const [u, c] of Object.entries(this.crontabs)) this.colocar(this.arqCrontab(u), { t: 'f', c, dono: u, modo: 0o600 })
    for (const l of o.cronLog ?? []) {
      this.journal.push({ t: l.t, unit: deb ? 'cron' : 'crond', prio: 6, msg: l.msg })
      const arq = deb ? '/var/log/syslog' : '/var/log/cron'
      this.colocar(arq, { t: 'f', c: (this.ler(arq) ?? '') + `${l.t} ${this.host} CRON[${2100 + this.journal.length}]: ${l.msg}\n`, dono: 'root', modo: 0o640 })
    }
    if (o.selinux) {
      this.selinux = o.selinux
      this.andar('/', (cam, n) => { if (n.t !== 'l') (n as ComCtx).ctx ??= this.ctxPadrao(cam) })
      for (const [cam, tipo] of Object.entries(o.rotulos ?? {})) { const n = this.no(cam) as ComCtx | undefined; if (n) n.ctx = `unconfined_u:object_r:${tipo}:s0` }
      this.colocar('/var/log/audit/audit.log', { t: 'f', c: '', dono: 'root', modo: 0o600 })
    }
    if (o.web) {
      this.web = o.web
      if (!this.escutando.some((e) => e.porta === 80)) this.escutando.push({ proto: 'tcp', addr: '0.0.0.0', porta: 80, processo: o.web.processo })
      this.servicos[o.web.processo] ??= { descricao: o.web.processo === 'nginx' ? 'The nginx HTTP and reverse proxy server' : 'The Apache HTTP Server', ativo: true, habilitado: true }
    }
    if (o.fail2ban) {
      this.fail2ban = { banidos: [...o.fail2ban.banidos], falhas: o.fail2ban.falhas ?? 2, total: 347 }
      this.servicos['fail2ban'] = { descricao: 'Fail2Ban Service', ativo: true, habilitado: true }
      this.colocar('/etc/fail2ban/jail.local', { t: 'f', c: '[DEFAULT]\nbantime  = 1h\nfindtime = 10m\nmaxretry = 5\nignoreip = 127.0.0.1/8\n\n[sshd]\nenabled = true\n', dono: 'root', modo: 0o644 })
    }
    for (const alvo of o.sshPronto ?? []) {
      const home = this.vars.HOME
      if (!this.ler(home + '/.ssh/id_ed25519')) {
        this.colocar(home + '/.ssh', { t: 'd', f: {}, dono: this.user, modo: 0o700 })
        this.colocar(home + '/.ssh/id_ed25519', { t: 'f', c: '-----BEGIN OPENSSH PRIVATE KEY-----\n-----END OPENSSH PRIVATE KEY-----\n', dono: this.user, modo: 0o600 })
        this.colocar(home + '/.ssh/id_ed25519.pub', { t: 'f', c: `ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOk8mZ2p ${this.user}@${this.host}\n`, dono: this.user, modo: 0o644 })
      }
      this.autorizadas.add(alvo)
    }
  }

  private arqCrontab(u: string) { return this.familia === 'debian' ? `/var/spool/cron/crontabs/${u}` : `/var/spool/cron/${u}` }

  // ---------- SELinux ----------

  ctxPadrao(cam: string) {
    const r = this.regrasFcontext.find((x) => x.re.test(cam))
    const tipo = r?.tipo ?? TIPOS_CAMINHO.find(([re]) => re.test(cam))?.[1] ?? 'default_t'
    return `${cam.startsWith('/home') || cam.startsWith('/var/www') ? 'unconfined_u' : 'system_u'}:object_r:${tipo}:s0`
  }
  ctxDe(cam: string) { const n = this.no(cam) as ComCtx | undefined; return n?.ctx ?? this.ctxPadrao(cam) }
  private auditar(acao: string, cam: string, permissivo: boolean) {
    const nome = cam.split('/').pop()
    const linha = `type=AVC msg=audit(1797118841.${233 + this.auditN}:${this.auditN++}): avc:  denied  { ${acao} } for  pid=2201 comm="${this.web?.processo ?? 'nginx'}" name="${nome}" dev="dm-0" ino=${33590 + this.auditN} scontext=system_u:system_r:httpd_t:s0 tcontext=${this.ctxDe(cam)} tclass=file permissive=${permissivo ? 1 : 0}\n`
    const n = this.no('/var/log/audit/audit.log')
    if (n?.t === 'f') n.c += linha
  }

  // ---------- shell script ----------

  private varsPosicionais(args: string[], nome: string) {
    const salvo: Record<string, string | undefined> = {}
    const chaves = ['0', ...Array.from({ length: 9 }, (_, i) => String(i + 1))]
    for (const k of chaves) salvo[k] = this.vars[k]
    this.vars['0'] = nome
    for (let i = 1; i <= 9; i++) { if (args[i - 1] !== undefined) this.vars[String(i)] = args[i - 1]; else delete this.vars[String(i)] }
    return () => { for (const k of chaves) { if (salvo[k] === undefined) delete this.vars[k]; else this.vars[k] = salvo[k]! } }
  }

  private aritmetica(e: string) {
    const expr = e.replace(/\$?\{?([A-Za-z_]\w*)\}?/g, (_, v) => String(Number(this.vars[v] ?? 0) || 0)).replace(/\$(\d)/g, (_, d) => String(Number(this.vars[d] ?? 0) || 0))
    if (!/^[\d\s+\-*/%()<>=!&|]+$/.test(expr)) return '0'
    try { return String(Math.trunc(Number(Function(`return (${expr.replace(/\//g, '/')})`)()))) } catch { return '0' }
  }

  /** O que o bash expandiria antes de rodar a linha e o shell base não entende: $#, $@, ${X:-y}, $((...)). */
  private preExpandir(l: string, args: string[], u: boolean, nome: string, n: number) {
    const partes = l.split(/('[^']*')/)
    return partes.map((p, i) => {
      if (i % 2 === 1) return p
      let s = p.replace(/\$\(\((.*?)\)\)/g, (_, e) => this.aritmetica(e))
      s = s.replace(/"\$@"/g, args.map((a) => `"${a.replace(/"/g, '\\"')}"`).join(' ')).replace(/\$[@*]/g, args.join(' ')).replace(/\$#/g, String(args.length))
      s = s.replace(/\$\{(\w+):-([^}]*)\}/g, (_, v, d) => (this.vars[v] ? this.vars[v] : d)).replace(/\$\{(\w+):=([^}]*)\}/g, (_, v, d) => (this.vars[v] ||= d))
      s = s.replace(/\$\{#(\w+)\}/g, (_, v) => String((this.vars[v] ?? '').length))
      if (u) {
        const ref = s.match(/\$\{?([A-Za-z_]\w*|[1-9])\}?/g)?.map((x) => x.replace(/[${}]/g, '')).find((v) => this.vars[v] === undefined && !['PWD', 'RANDOM'].includes(v))
        if (ref) throw new ErroSintaxe(`${nome}: line ${n}: ${ref}: unbound variable`)
      }
      return s
    }).join('')
  }

  executarScript(nome: string, texto: string, args: string[], op: { x?: boolean; n?: boolean } = {}): R {
    let arvore: Bloco[]
    try { arvore = analisar(texto, nome) } catch (e) { if (e instanceof ErroSintaxe) return { out: '', err: e.msg + '\n', cod: 2 }; throw e }
    if (op.n) return { out: '', err: '', cod: 0 }
    const flags = { e: false, u: false, x: !!op.x }
    const pipefailAntes = this.pipefail
    const funcs: Record<string, Bloco[]> = {}
    let saida = ''
    const histAntes = this.historico.length
    const cwdAntes = this.cwd
    const rodarLinha = (linha: string, n: number, args: string[], emCondicao = false): number => {
      let l: string
      try { l = this.preExpandir(linha, args, flags.u, nome, n) } catch (e) { if (e instanceof ErroSintaxe) { saida += e.msg + '\n'; throw new Sair(1) } throw e }
      const set = l.match(/^set\s+(.+)$/)
      if (set) {
        for (const t of set[1].split(/\s+/)) {
          if (t === 'pipefail') this.pipefail = set[1].includes('-o pipefail') || set[1].includes('-eo pipefail') || set[1].includes('-euo pipefail')
          if (/^[-+][a-z]+$/.test(t)) for (const c of t.slice(1)) { const v = t[0] === '-'; if (c === 'e') flags.e = v; if (c === 'u') flags.u = v; if (c === 'x') flags.x = v; if (c === 'o' && set[1].includes('pipefail')) this.pipefail = v }
        }
        if (flags.x) saida += `+ ${l}\n`
        return 0
      }
      const pal = l.split(/\s+/)[0]
      if (pal === 'exit' || pal === 'return') {
        const cod = Number(l.split(/\s+/)[1] ?? this.status) || 0
        if (flags.x) saida += `+ ${l}\n`
        throw pal === 'exit' ? new Sair(cod) : new Voltar(cod)
      }
      const atr = l.match(/^(?:(local|export|readonly|declare)\s+)?([A-Za-z_]\w*)=(.*)$/)
      if (atr) {
        const bruto = atr[3]
        this.status = 0
        const valor = bruto === '' ? '' : this.rodarSilencioso(`printf %s ${bruto}`)
        this.vars[atr[2]] = valor
        if (flags.x) saida += `+ ${atr[2]}=${/\s/.test(valor) ? `'${valor}'` : valor}\n`
        return this.status
      }
      if (funcs[pal]) {
        const fargs = this.rodarSilencioso(`printf '%s\\n' ${l.slice(pal.length)}`).split('\n').filter((x, i, arr) => i < arr.length - 1 || x)
        if (flags.x) saida += `+ ${l}\n`
        const restaura = this.varsPosicionais(fargs, this.vars['0'] ?? nome)
        let cod = 0
        try { cod = executar(funcs[pal], fargs) } catch (e) { if (e instanceof Voltar) cod = e.cod; else { restaura(); throw e } }
        restaura()
        this.status = cod
        if (cod !== 0 && flags.e && !emCondicao) throw new Sair(cod)
        return cod
      }
      if (flags.x) saida += `+ ${this.mostrarX(l)}\n`
      const out = this.rodarSilencioso(l)
      saida += out.replace(/^bash: /gm, `${nome}: line ${n}: `)
      const cod = this.status
      if (cod !== 0 && flags.e && !emCondicao) throw new Sair(cod)
      return cod
    }
    const condicao = (c: string, n: number, args: string[]) => {
      const neg = c.startsWith('! ')
      const r = rodarLinha(neg ? c.slice(2) : c, n, args, true)
      return neg ? r !== 0 : r === 0
    }
    const executar = (bs: Bloco[], args: string[]): number => {
      let ult = 0
      for (const b of bs) {
        if (b.t === 'cmd') ult = rodarLinha(b.linha, b.n, args)
        else if (b.t === 'func') { funcs[b.nome] = b.corpo; ult = 0 }
        else if (b.t === 'if') {
          const r = b.ramos.find((x) => condicao(x.cond, x.n, args))
          ult = r ? executar(r.corpo, args) : b.senao ? executar(b.senao, args) : 0
        } else if (b.t === 'for') {
          const pre = this.preExpandir(b.itens, args, flags.u, nome, b.n)
          const itens = this.rodarSilencioso(`printf '%s\\n' ${pre}`).split('\n').filter((x, i, arr) => !(i === arr.length - 1 && x === ''))
          if (flags.x && !itens.length) saida += ''
          for (const it of itens) { this.vars[b.v] = it; ult = executar(b.corpo, args) }
        } else if (b.t === 'while') {
          if (b.de) {
            const conteudo = this.ler(this.preExpandir(b.de, args, flags.u, nome, b.n))
            if (conteudo === undefined) { saida += `${nome}: line ${b.n}: ${b.de}: No such file or directory\n`; ult = 1; if (flags.e) throw new Sair(1); continue }
            const lm = b.cond.match(/^(?:IFS=\S*\s+)?read\s+(?:-r\s+)?(.+)$/)
            const nomesV = (lm?.[1] ?? 'REPLY').split(/\s+/)
            for (const linhaArq of conteudo.split('\n').filter((x, i, arr) => !(i === arr.length - 1 && x === ''))) {
              const ps = linhaArq.trim().split(/\s+/)
              nomesV.forEach((v, k) => (this.vars[v] = k === nomesV.length - 1 ? ps.slice(k).join(' ') : ps[k] ?? ''))
              ult = executar(b.corpo, args)
            }
          } else {
            let voltas = 0
            while (condicao(b.cond, b.n, args) && voltas++ < 500) ult = executar(b.corpo, args)
          }
        }
      }
      return ult
    }
    const restaura = this.varsPosicionais(args, nome)
    let cod = 0
    try { cod = executar(arvore, args) } catch (e) { if (e instanceof Sair || e instanceof Voltar) cod = e.cod; else throw e }
    restaura()
    this.pipefail = pipefailAntes
    this.historico.length = histAntes
    this.cwd = cwdAntes
    return { out: saida, err: '', cod }
  }

  /** Como o bash -x mostra a linha: variáveis já trocadas pelo valor. */
  private mostrarX(l: string) {
    const v = (x: string) => x.replace(/\$\{?([A-Za-z_]\w*|\d)\}?/g, (_, n) => this.vars[n] ?? '')
    return l.split(/('[^']*')/).map((p, i) => (i % 2 ? p : v(p.replace(/"([^"]*)"/g, (_, d) => { const r = v(d); return /\s/.test(r) || !r ? `'${r}'` : r })))).join('')
  }

  private rodarSilencioso(l: string) {
    this.profundidade++
    try { return super.rodar(l) } finally { this.profundidade-- }
  }

  /** Lido pelo tmux: o que aparece na tela enquanto você está dentro de uma sessão. */
  override rodar(linha: string): string {
    if (this.profundidade > 0) return super.rodar(linha)
    const out = super.rodar(linha)
    const t = this.dentroTmux && this.tmux[this.dentroTmux]
    if (t && !/^\s*tmux\b/.test(linha)) t.buffer.push(`$ ${linha.trim()}`, ...out.replace(/\n$/, '').split('\n').filter((x, i, arr) => x || i < arr.length - 1))
    return out
  }

  // ---------- testes [ ] ----------

  private testar(a: string[]): R {
    const ok = (b: boolean) => ({ out: '', err: '', cod: b ? 0 : 1 })
    const erro = (m: string) => ({ out: '', err: `bash: [: ${m}\n`, cod: 2 })
    if (!a.length) return ok(false)
    if (a[0] === '!') { const r = this.testar(a.slice(1)); return r.cod === 2 ? r : ok(r.cod !== 0) }
    const ai = a.indexOf('-a'), oi = a.indexOf('-o'), e2 = a.indexOf('&&'), o2 = a.indexOf('||')
    if (e2 > 0 || ai > 0) { const k = e2 > 0 ? e2 : ai; const x = this.testar(a.slice(0, k)), y = this.testar(a.slice(k + 1)); return x.cod === 2 ? x : y.cod === 2 ? y : ok(x.cod === 0 && y.cod === 0) }
    if (o2 > 0 || oi > 0) { const k = o2 > 0 ? o2 : oi; const x = this.testar(a.slice(0, k)), y = this.testar(a.slice(k + 1)); return ok(x.cod === 0 || y.cod === 0) }
    if (a.length === 1) return ok(a[0] !== '')
    if (a.length === 2) {
      const [op, v] = a
      const n = this.no(this.abs(v))
      switch (op) {
        case '-z': return ok(v === '')
        case '-n': return ok(v !== '')
        case '-e': return ok(!!n)
        case '-f': return ok(n?.t === 'f')
        case '-d': return ok(n?.t === 'd')
        case '-s': return ok(n?.t === 'f' && n.c.length > 0)
        case '-r': return ok(!!n && this.pode(n, 'r'))
        case '-w': return ok(!!n && this.pode(n, 'w'))
        case '-x': return ok(!!n && this.pode(n, 'x'))
        case '-L': case '-h': return ok(this.no(this.abs(v), false)?.t === 'l')
      }
      if (['=', '==', '!=', '-eq', '-ne', '-lt', '-le', '-gt', '-ge'].includes(op)) return erro(`${op}: unary operator expected`)
      if (['=', '==', '!=', '-eq', '-ne', '-lt', '-le', '-gt', '-ge'].includes(v)) return erro(`${a[0]}: unary operator expected`)
      return erro(`${a[0]}: unary operator expected`)
    }
    if (a.length === 3) {
      const [x, op, y] = a
      const num = (v: string) => /^-?\d+$/.test(v.trim())
      if (['-eq', '-ne', '-lt', '-le', '-gt', '-ge'].includes(op)) {
        if (!num(x)) return erro(`${x}: integer expression expected`)
        if (!num(y)) return erro(`${y}: integer expression expected`)
        const [p, q] = [Number(x), Number(y)]
        return ok({ '-eq': p === q, '-ne': p !== q, '-lt': p < q, '-le': p <= q, '-gt': p > q, '-ge': p >= q }[op]!)
      }
      if (op === '=' || op === '==') return ok(x === y)
      if (op === '!=') return ok(x !== y)
      if (op === '-nt' || op === '-ot') return ok(false)
    }
    return erro('too many arguments')
  }

  // ---------- rsync ----------

  private listarArvore(base: string, excl: string[]): { rel: string; n: No }[] {
    const out: { rel: string; n: No }[] = []
    const casaExcl = (rel: string, nomeArq: string, dir: boolean) => excl.some((e) => { const pad = e.replace(/\/$/, ''); if (e.endsWith('/') && !dir) return false; const re = new RegExp('^' + pad.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '.') + '$'); return re.test(nomeArq) || re.test(rel) })
    const raiz = this.no(base)
    if (!raiz) return out
    if (raiz.t !== 'd') return [{ rel: '', n: raiz }]
    const andar = (n: No, rel: string) => {
      if (n.t !== 'd') return
      for (const nome of Object.keys(n.f).sort()) {
        const f = n.f[nome]
        const r = rel ? `${rel}/${nome}` : nome
        if (casaExcl(r, nome, f.t === 'd')) continue
        out.push({ rel: r, n: f })
        andar(f, r)
      }
    }
    andar(raiz, '')
    return out
  }

  private rsync(a: string[]): R {
    const falha = (e: string, cod = 1) => ({ out: '', err: e + '\n', cod })
    const curtas = a.filter((x) => /^-[a-zA-Z]+$/.test(x)).join('')
    const tem = (c: string, longa?: string) => curtas.includes(c) || (!!longa && a.includes(longa))
    const verbose = tem('v', '--verbose')
    const seco = tem('n', '--dry-run')
    const apagar = a.includes('--delete')
    const excl: string[] = []
    let linkDest: string | undefined
    const pos: string[] = []
    for (let i = 0; i < a.length; i++) {
      const x = a[i]
      if (x.startsWith('--exclude=')) excl.push(x.slice(10))
      else if (x === '--exclude') excl.push(a[++i])
      else if (x.startsWith('--link-dest=')) linkDest = x.slice(12)
      else if (x === '-e') i++
      else if (!x.startsWith('-')) pos.push(x)
    }
    if (pos.length < 2) return falha('rsync: no destination specified\nrsync error: syntax or usage error (code 1) at main.c(1418) [client=3.2.7]')
    const destBruto = pos.pop()!
    const remoto = (x: string) => /^[^/]*:/.test(x)
    let transferidos: string[] = []
    const apagados: string[] = []
    let total = 0
    let enviados = 0
    for (const origBruta of pos) {
      if (remoto(origBruta)) return falha('rsync: (simulador) copie daqui para lá; para trazer de volta, use scp host:arquivo .')
      const orig = this.abs(origBruta)
      const no = this.no(orig)
      if (!no) return falha(`rsync: [sender] link_stat "${orig}" failed: No such file or directory (2)\nrsync error: some files/attrs were not transferred (see previous errors) (code 23) at main.c(1338) [sender=3.2.7]`, 23)
      if (!this.pode(no, 'r')) return falha(`rsync: [sender] opendir "${orig}" failed: Permission denied (13)\nrsync error: some files/attrs were not transferred (see previous errors) (code 23) at main.c(1338) [sender=3.2.7]`, 23)
      const conteudoDe = origBruta.endsWith('/') || no.t !== 'd'
      const prefixo = conteudoDe ? '' : orig.split('/').pop()!
      const itens = this.listarArvore(orig, excl).map((x) => ({ rel: no.t !== 'd' ? orig.split('/').pop()! : prefixo ? (x.rel ? `${prefixo}/${x.rel}` : prefixo) : x.rel, n: x.n }))
      if (prefixo && no.t === 'd') itens.unshift({ rel: prefixo, n: no })
      const semLeitura = itens.find((x) => x.n.t === 'f' && !this.pode(x.n, 'r'))
      if (remoto(destBruto)) {
        const [hp, cam] = [destBruto.slice(0, destBruto.indexOf(':')), destBruto.slice(destBruto.indexOf(':') + 1)]
        const alvo = this.alvoSshPublico(hp)
        const c = this.conectarSshPublico(alvo)
        if ('erro' in c) return falha(`${c.erro}\nrsync: connection unexpectedly closed (0 bytes received so far) [sender]\nrsync error: unexplained error (code 255) at io.c(232) [sender=3.2.7]`, 255)
        const base = (cam || `/home/${alvo.user}`).replace(/\/$/, '')
        const lado = (this.remotos[c.ip] ??= {})
        const vistos = new Set<string>()
        for (const it of itens) {
          const destino = `${base}/${it.rel}`.replace(/\/$/, '')
          vistos.add(destino)
          if (it.n.t === 'd') { if (!transferidos.length || !Object.keys(lado).some((k) => k.startsWith(destino + '/'))) transferidos.push(it.rel + '/'); continue }
          if (it.n.t !== 'f') continue
          total += it.n.c.length
          if (lado[destino] === it.n.c) continue
          transferidos.push(it.rel)
          enviados += it.n.c.length
          if (!seco) lado[destino] = it.n.c
        }
        if (apagar) for (const k of Object.keys(lado)) if (k.startsWith(base + '/') && !vistos.has(k)) { apagados.push(k.slice(base.length + 1)); if (!seco) delete lado[k] }
        transferidos = transferidos.filter((x, i) => x !== './' && (i === 0 || x !== transferidos[i - 1]))
        continue
      }
      const dest = this.abs(destBruto)
      const paiDest = dest.slice(0, dest.lastIndexOf('/')) || '/'
      if (!this.no(dest) && !this.no(paiDest)) return falha(`rsync: [Receiver] mkdir "${dest}" failed: No such file or directory (2)\nrsync error: error in file IO (code 11) at main.c(791) [Receiver=3.2.7]`, 11)
      if (this.negaEscrita(this.no(dest) ? dest + '/x' : dest)) return falha(`rsync: [Receiver] mkstemp "${dest}/.x" failed: Permission denied (13)\nrsync error: some files/attrs were not transferred (see previous errors) (code 23) at main.c(1338) [sender=3.2.7]`, 23)
      const destArq = no.t !== 'd' && this.no(dest)?.t !== 'd' && !destBruto.endsWith('/')
      if (!seco && !this.no(dest) && !destArq) this.colocar(dest, { t: 'd', f: {}, dono: this.user, modo: 0o755 })
      if (!this.no(dest) && seco) transferidos.push('created directory ' + destBruto.replace(/\/$/, ''))
      const vistos = new Set<string>()
      for (const it of itens) {
        const alvoC = destArq ? dest : `${dest}/${it.rel}`
        vistos.add(it.rel)
        const atual = this.no(alvoC, false)
        if (it.n.t === 'd') { if (!atual) { transferidos.push(it.rel + '/'); if (!seco) this.colocar(alvoC, { t: 'd', f: {}, dono: this.user, modo: 0o755 }) } continue }
        if (it.n.t !== 'f') continue
        total += it.n.c.length
        if (atual?.t === 'f' && atual.c === it.n.c && (atual.dias ?? 0) === (it.n.dias ?? 0)) continue
        if (atual?.t === 'f' && atual.c === it.n.c) { if (!seco) atual.dias = it.n.dias; continue }
        transferidos.push(it.rel)
        if (seco) continue
        const ld = linkDest && (this.no(`${this.abs(linkDest)}/${it.rel}`) as No | undefined)
        if (ld && ld.t === 'f' && ld.c === it.n.c) { this.colocar(alvoC, ld); continue }
        enviados += it.n.c.length
        this.colocar(alvoC, { ...structuredClone(it.n), dono: this.user === 'root' ? it.n.dono : this.user })
      }
      if (apagar && this.no(dest)?.t === 'd') {
        const existentes = this.listarArvore(dest, excl)
        for (const e of existentes.reverse()) {
          const relOrig = prefixo ? e.rel.replace(new RegExp(`^${prefixo}/?`), '') : e.rel
          if (prefixo && !e.rel.startsWith(prefixo)) continue
          if (!vistos.has(e.rel) && !vistos.has(prefixo ? `${prefixo}/${relOrig}` : relOrig)) { apagados.push(e.rel + (e.n.t === 'd' ? '/' : '')); if (!seco) this.tirar(`${dest}/${e.rel}`) }
        }
      }
      if (semLeitura) return falha(`rsync: [sender] send_files failed to open "${orig}/${semLeitura.rel}": Permission denied (13)\nrsync error: some files/attrs were not transferred (see previous errors) (code 23) at main.c(1338) [sender=3.2.7]`, 23)
    }
    if (!verbose && !seco) return { out: '', err: '', cod: 0 }
    const lista = [...apagados.map((x) => `deleting ${x}`), ...transferidos.filter((x) => x)]
    const recebidos = 35 + transferidos.length * 19
    return { out: ['sending incremental file list', ...lista, '', `sent ${(enviados + 120 + lista.length * 40).toLocaleString('en-US')} bytes  received ${recebidos} bytes  ${(enviados + 800).toLocaleString('en-US')}.00 bytes/sec`, `total size is ${total.toLocaleString('en-US')}  speedup is ${(total / Math.max(1, enviados + 160)).toFixed(2)}${seco ? ' (DRY RUN)' : ''}`].join('\n') + '\n', err: '', cod: 0 }
  }

  // acesso a métodos privados do ShellRede para o rsync (mesma lógica do ssh)
  private alvoSshPublico(dest: string) { return (this as unknown as { alvoSsh: (d: string) => { alias: string; host: string; user: string; porta: number } }).alvoSsh(dest) }
  private conectarSshPublico(alvo: unknown) { return (this as unknown as { conectarSsh: (a: unknown) => { ip: string } | { erro: string } }).conectarSsh(alvo) }

  // ---------- comandos ----------

  protected override comando(args: string[], entrada?: string): R {
    const [cmd, ...a] = args
    const ok = (out: string) => ({ out: out && !out.endsWith('\n') ? out + '\n' : out, err: '', cod: 0 })
    const falha = (e: string, cod = 1) => ({ out: '', err: e.endsWith('\n') ? e : e + '\n', cod })
    const naoOp = a.filter((x) => !x.startsWith('-'))
    const ehRoot = this.user === 'root'
    const deb = this.familia === 'debian'

    // scripts: ./x.sh, /caminho/x, bash x.sh, ou um comando em /usr/local/bin
    const rodarArquivo = (c: string, nomeMostrado: string, argsS: string[], op: { x?: boolean; n?: boolean }, precisaX: boolean): R => {
      const n = this.no(c)
      if (!n) return falha(`bash: ${nomeMostrado}: No such file or directory`, 127)
      if (n.t === 'd') return falha(`bash: ${nomeMostrado}: Is a directory`, 126)
      if (n.t !== 'f') return falha(`bash: ${nomeMostrado}: No such file or directory`, 127)
      if (!this.atravessa(c) || !this.pode(n, 'r') || (precisaX && !this.pode(n, 'x'))) return falha(precisaX ? `bash: ${nomeMostrado}: Permission denied` : `bash: ${nomeMostrado}: Permission denied`, 126)
      if (precisaX && /^#!.*\r$/m.test(n.c.split('\n')[0])) return falha(`bash: ${nomeMostrado}: ${n.c.split('\n')[0].slice(2).replace(/\r$/, '')}^M: bad interpreter: No such file or directory`, 126)
      return this.executarScript(nomeMostrado, n.c.replace(/\r/g, ''), argsS, op)
    }
    if (cmd.includes('/') && !cmd.startsWith('-')) {
      const dm = this.demorados?.[[cmd, ...a].join(' ')]
      if (dm) {
        if (this.dentroTmux) this.tmux[this.dentroTmux].pendente = dm.fim
        return ok(dm.inicio.join('\n'))
      }
      return rodarArquivo(this.abs(cmd), cmd, a, {}, true)
    }
    if ((cmd === 'bash' || cmd === 'sh') && naoOp.length) {
      const i = a.findIndex((x) => !x.startsWith('-'))
      return rodarArquivo(this.abs(a[i]), a[i], a.slice(i + 1), { x: a.slice(0, i).some((x) => x.includes('x')), n: a.slice(0, i).some((x) => x.includes('n')) }, false)
    }
    if (/^[\w.-]+$/.test(cmd) && !['ls', 'cat', 'echo'].includes(cmd)) {
      for (const d of ['/usr/local/bin', '/usr/local/sbin']) {
        const n = this.no(`${d}/${cmd}`)
        if (n?.t === 'f' && (this.vars.PATH ?? '/usr/local/bin').includes(d)) return rodarArquivo(`${d}/${cmd}`, cmd, a, {}, true)
      }
    }

    if (/^[A-Za-z_]\w*=/.test(cmd)) {
      const atribs = args.filter((x) => /^[A-Za-z_]\w*=/.test(x))
      if (atribs.length === args.length) { for (const x of atribs) { const i = x.indexOf('='); this.vars[x.slice(0, i)] = x.slice(i + 1) } return ok('') }
      const resto = args.slice(args.findIndex((x) => !/^[A-Za-z_]\w*=/.test(x)))
      return this.comando(resto, entrada)
    }

    switch (cmd) {
      case '[': {
        if (a[a.length - 1] !== ']') return falha("bash: [: missing `]'", 2)
        return this.testar(a.slice(0, -1))
      }
      case '[[': {
        if (a[a.length - 1] !== ']]') return falha("bash: syntax error in conditional expression", 2)
        const r = this.testar(a.slice(0, -1))
        return r.cod === 2 ? { ...r, cod: 1, err: '' } : r
      }
      case 'test': return this.testar(a)
      case 'date': {
        const f = a.find((x) => x.startsWith('+'))
        if (f) return ok(formatarData(f.slice(1)))
        if (a[0] === '-d' || a[0] === '--date') {
          const alvo = a[1] ?? ''
          const m = alvo.match(/^(\d+)\s+days?\s+ago$|^yesterday$/)
          const d = new Date(Date.UTC(2026, 11, 12, 9, 20, 41) - (m ? Number(m[1] ?? 1) : 0) * 86400e3)
          const f2 = a.find((x, i) => i > 1 && x.startsWith('+'))
          return ok(f2 ? formatarData(f2.slice(1), d) : `${DIAS_SEM[d.getUTCDay()]} ${MESES[d.getUTCMonth()]} ${p2(d.getUTCDate())} 09:20:41 -03 2026`)
        }
        break
      }
      case 'sleep': return ok('')
      case 'diff': {
        const [x, y] = naoOp.map((f) => this.ler(f))
        if (x === undefined || y === undefined) return falha(`diff: ${x === undefined ? naoOp[0] : naoOp[1]}: No such file or directory`, 2)
        if (x === y) return ok('')
        const lx = x.replace(/\n$/, '').split('\n'), ly = y.replace(/\n$/, '').split('\n')
        const out: string[] = []
        for (let i = 0; i < Math.max(lx.length, ly.length); i++) {
          if (lx[i] === ly[i]) continue
          if (lx[i] !== undefined && ly[i] !== undefined) out.push(`${i + 1}c${i + 1}`, `< ${lx[i]}`, '---', `> ${ly[i]}`)
          else if (lx[i] !== undefined) out.push(`${i + 1}d${ly.length}`, `< ${lx[i]}`)
          else out.push(`${lx.length}a${i + 1}`, `> ${ly[i]}`)
        }
        return { out: out.join('\n') + '\n', err: '', cod: 1 }
      }
      case 'logger': { this.registrarJ(a.includes('-t') ? a[a.indexOf('-t') + 1] : this.user, 5, naoOp.filter((x) => !(a.includes('-t') && x === a[a.indexOf('-t') + 1])).join(' ')); return ok('') }
      case 'exit': {
        if (this.dentroTmux) { const nome = this.dentroTmux; delete this.tmux[nome]; this.dentroTmux = undefined; return ok('[exited]') }
        break
      }

      // ---------- cron ----------
      case 'crontab': {
        const u = a.includes('-u') ? a[a.indexOf('-u') + 1] : this.user
        if (u !== this.user && !ehRoot) return falha(`must be privileged to use -u`)
        const arq = this.arqCrontab(u)
        if (a.includes('-l')) { const c = this.ler(arq); return c ? ok(c) : falha(`no crontab for ${u}`) }
        if (a.includes('-r')) { if (!this.ler(arq)) return falha(`no crontab for ${u}`); this.tirar(arq); delete this.crontabs[u]; return ok('') }
        if (a.includes('-e')) return falha(`(o editor não abre neste terminal. Use:  echo 'linha' | crontab -   ou   crontab -l > meu.cron, edite, e  crontab meu.cron)`)
        const fonte = naoOp.find((x) => x !== u)
        const texto = fonte === '-' || (!fonte && entrada !== undefined) ? entrada ?? '' : fonte ? this.ler(fonte) : undefined
        if (texto === undefined) return falha(`${fonte}: No such file or directory`)
        const erro = validarCrontab(texto)
        if (erro) return falha(`"/tmp/crontab.${deb ? 'Xbd2Ub' : 'yK3hQf'}":${erro.linha}: ${erro.erro}\nerrors in crontab file, can't install.`)
        const final = texto.endsWith('\n') ? texto : texto + '\n'
        this.colocar(arq, { t: 'f', c: final, dono: u, modo: 0o600 })
        this.crontabs[u] = final
        return ok(deb ? '' : '')
      }
      case 'run-parts': {
        const d = naoOp[0]
        const n = this.no(this.abs(d ?? ''))
        if (n?.t !== 'd') return falha(`run-parts: failed to open directory ${d}: No such file or directory`)
        const nomes = Object.keys(n.f).filter((k) => /^[\w-]+$/.test(k) && n.f[k].t === 'f' && this.pode(n.f[k], 'x')).sort()
        if (a.includes('--test') || a.includes('--list')) return ok(nomes.map((k) => `${d.replace(/\/$/, '')}/${k}`).join('\n'))
        return ok(nomes.map((k) => this.comando([`${d.replace(/\/$/, '')}/${k}`]).out).join(''))
      }
      case 'systemd-analyze': {
        if (naoOp[0] !== 'calendar') break
        const spec = naoOp.slice(1).join(' ')
        const r = proximoCalendario(spec)
        if (!r) return falha(`Failed to parse calendar specification '${spec}': Invalid argument\nHint: this expression is a valid timestamp. Use 'systemd-analyze timestamp "${spec}"' instead?`)
        return ok(`  Original form: ${spec}\nNormalized form: ${r.normal}\n    Next elapse: ${fmtSystemd(r.quando)}\n       (in UTC): ${fmtSystemd(r.quando, true)}\n       From now: ${falta(r.quando)} left`)
      }
      case 'systemctl': {
        const acao = naoOp[0]
        const unidade = naoOp[1] ?? ''
        if (acao === 'is-active' && a.includes('--quiet')) { const r = super.comando(args.filter((x) => x !== '--quiet'), entrada); return { out: '', err: r.err, cod: r.cod } }
        if (acao === 'list-timers') {
          const fixos = deb
            ? [['Sat 2026-12-12 10:00:00 -03', '39min', 'Sat 2026-12-12 09:00:01 -03', '20min ago', 'logrotate.timer', 'logrotate.service'], ['Sat 2026-12-12 16:41:09 -03', '7h', 'Sat 2026-12-12 06:12:44 -03', '3h ago', 'apt-daily.timer', 'apt-daily.service'], ['Sun 2026-12-13 00:00:00 -03', '14h', 'Sat 2026-12-12 00:00:01 -03', '9h ago', 'dpkg-db-backup.timer', 'dpkg-db-backup.service'], ['Mon 2026-12-14 01:12:30 -03', '1 day 15h', 'Mon 2026-12-07 00:51:02 -03', '5 days ago', 'fstrim.timer', 'fstrim.service']]
            : [['Sat 2026-12-12 10:14:52 -03', '54min', 'Sat 2026-12-12 09:02:11 -03', '18min ago', 'dnf-makecache.timer', 'dnf-makecache.service'], ['Sun 2026-12-13 00:00:00 -03', '14h', 'Sat 2026-12-12 00:00:01 -03', '9h ago', 'logrotate.timer', 'logrotate.service'], ['Mon 2026-12-14 01:12:30 -03', '1 day 15h', 'Mon 2026-12-07 00:51:02 -03', '5 days ago', 'fstrim.timer', 'fstrim.service']]
          const meus = Object.entries(this.timers).filter(([, t]) => t.ativo).map(([nome, t]) => {
            const cal = (this.ler(`/etc/systemd/system/${nome}.timer`) ?? '').match(/^OnCalendar=(.+)$/m)?.[1] ?? 'daily'
            const r = proximoCalendario(cal)
            return [r ? fmtSystemd(r.quando) : '-', r ? falta(r.quando) : '-', t.ultima ? fmtSystemd(t.ultima) : '-', t.ultima ? '1min ago' : '-', `${nome}.timer`, `${nome}.service`]
          })
          const todos = [...meus, ...fixos].sort((x, y) => x[0].slice(4).localeCompare(y[0].slice(4)))
          return ok([`NEXT                        LEFT       LAST                        PASSED     UNIT                    ACTIVATES`, ...todos.map((r) => `${r[0].padEnd(28)}${r[1].padEnd(11)}${r[2].padEnd(28)}${r[3].padEnd(11)}${r[4].padEnd(24)}${r[5]}`), '', `${todos.length} timers listed.`, 'Pass --all to see loaded but inactive timers, too.'].join('\n'))
        }
        const m = unidade.match(/^([\w@.-]+)\.(timer|service)$/)
        if (m && !this.servicos[m[1]] && (this.ler(`/etc/systemd/system/${unidade}`) !== undefined || (m[2] === 'service' && this.ler(`/etc/systemd/system/${m[1]}.timer`) !== undefined))) {
          const [, nome, tipo] = m
          const arq = this.ler(`/etc/systemd/system/${unidade}`)
          if (arq === undefined) return falha(`Unit ${unidade} not found.`, 5)
          const desc = arq.match(/^Description=(.+)$/m)?.[1] ?? nome
          const t = (this.timers[nome] ??= { habilitado: false, ativo: false })
          if (acao === 'cat') return ok(`# /etc/systemd/system/${unidade}\n${arq}`)
          if (acao === 'status') {
            if (tipo === 'timer') {
              const cal = arq.match(/^OnCalendar=(.+)$/m)?.[1] ?? 'daily'
              const r = proximoCalendario(cal)
              return { out: `${t.ativo ? '●' : '○'} ${unidade} - ${desc}\n     Loaded: loaded (/etc/systemd/system/${unidade}; ${t.habilitado ? 'enabled' : 'disabled'}; preset: enabled)\n     Active: ${t.ativo ? 'active (waiting) since Sat 2026-12-12 09:20:41 -03; 2s ago' : 'inactive (dead)'}\n${t.ativo && r ? `    Trigger: ${fmtSystemd(r.quando)}; ${falta(r.quando)} left\n` : ''}   Triggers: ● ${nome}.service\n`, err: '', cod: t.ativo ? 0 : 3 }
            }
            const js = this.journal.filter((j) => j.unit === nome).slice(-6)
            const falhou = js.some((j) => j.prio <= 3)
            return { out: `${falhou ? '×' : '○'} ${unidade} - ${desc}\n     Loaded: loaded (/etc/systemd/system/${unidade}; static)\n     Active: ${falhou ? 'failed (Result: exit-code)' : 'inactive (dead)'}${t.ultima ? ' since Sat 2026-12-12 09:20:41 -03; 1s ago' : ''}\nTriggeredBy: ${t.ativo ? '●' : '○'} ${nome}.timer\n${js.length ? '\n' + js.map((j) => `${j.t} ${this.host} ${j.msg.startsWith(nome) || j.msg.startsWith('Start') || j.msg.startsWith('Finish') || j.msg.startsWith('Fail') ? 'systemd[1]' : `${nome}.sh[3121]`}: ${j.msg}`).join('\n') + '\n' : ''}`, err: '', cod: 3 }
          }
          if (!ehRoot) return falha(`Failed to ${acao} ${unidade}: Access denied\nSee system logs and 'systemctl status ${unidade}' for details.`)
          if (tipo === 'timer') {
            if (acao === 'enable' || acao === 'disable') {
              const liga = acao === 'enable'
              const antes = t.habilitado
              t.habilitado = liga
              if (a.includes('--now')) t.ativo = liga
              return ok(antes === liga ? '' : liga ? `Created symlink /etc/systemd/system/timers.target.wants/${unidade} → /etc/systemd/system/${unidade}.` : `Removed "/etc/systemd/system/timers.target.wants/${unidade}".`)
            }
            if (acao === 'start' || acao === 'restart') { t.ativo = true; return ok('') }
            if (acao === 'stop') { t.ativo = false; return ok('') }
          }
          if (tipo === 'service' && (acao === 'start' || acao === 'restart')) {
            const exec = arq.match(/^ExecStart=(.+)$/m)?.[1]
            if (!exec) return falha(`Failed to start ${unidade}: Unit ${unidade} has a bad unit file setting.`)
            const userUnit = arq.match(/^User=(.+)$/m)?.[1]
            const antesU = this.user
            if (userUnit) this.user = userUnit
            this.registrarJ(nome, 6, `Starting ${unidade} - ${desc}...`)
            const saida = this.rodarSilencioso(exec)
            const cod = this.status
            this.user = antesU
            for (const l of saida.split('\n').filter(Boolean)) this.registrarJ(nome, cod ? 3 : 6, l)
            t.ultima = new Date(Date.UTC(2026, 11, 12, 9, 20, 41))
            if (cod) {
              this.registrarJ(nome, 3, `${unidade}: Main process exited, code=exited, status=${cod}/FAILURE`)
              this.registrarJ(nome, 4, `${unidade}: Failed with result 'exit-code'.`)
              this.registrarJ(nome, 3, `Failed to start ${unidade} - ${desc}.`)
              return falha(`Job for ${unidade} failed because the control process exited with error code.\nSee "systemctl status ${unidade}" and "journalctl -xeu ${unidade}" for details.`)
            }
            this.registrarJ(nome, 6, `${unidade}: Deactivated successfully.`)
            this.registrarJ(nome, 6, `Finished ${unidade} - ${desc}.`)
            return ok('')
          }
        }
        if (acao === 'daemon-reload' && ehRoot) return ok('')
        break
      }

      // ---------- rsync ----------
      case 'rsync': return this.rsync(a)

      // ---------- SELinux ----------
      case 'getenforce': return ok(this.selinux ? (this.selinux === 'enforcing' ? 'Enforcing' : 'Permissive') : 'Disabled')
      case 'setenforce': {
        if (!this.selinux) return falha('setenforce: SELinux is disabled')
        if (!ehRoot) return falha('setenforce:  setenforce() failed')
        this.selinux = ['1', 'Enforcing', 'enforcing'].includes(naoOp[0]) ? 'enforcing' : 'permissive'
        return ok('')
      }
      case 'sestatus': return this.selinux ? ok(`SELinux status:                 enabled\nSELinuxfs mount:                /sys/fs/selinux\nSELinux root directory:         /etc/selinux\nLoaded policy name:             targeted\nCurrent mode:                   ${this.selinux}\nMode from config file:          enforcing\nPolicy MLS status:              enabled\nPolicy deny_unknown status:     allowed\nMemory protection checking:     actual (secure)\nMax kernel policy version:      33`) : ok('SELinux status:                 disabled')
      case 'ls': {
        if (!this.selinux || !a.some((x) => /^-[a-zA-Z]*Z/.test(x))) break
        const semZ = a.map((x) => (/^-[a-zA-Z]*Z/.test(x) ? x.replace('Z', '') : x)).filter((x) => x !== '-')
        const longo = semZ.some((x) => /^-[a-zA-Z]*l/.test(x))
        const alvos = semZ.filter((x) => !x.startsWith('-'))
        const r = super.comando(['ls', ...semZ.filter((x) => x.startsWith('-')), ...(longo ? [] : ['-1']), ...alvos], entrada)
        if (r.cod) return r
        const pasta = alvos.length === 1 && this.no(this.abs(alvos[0]))?.t === 'd' ? this.abs(alvos[0]) : this.cwd
        const ctxNome = (nome: string) => { const cam = nome.startsWith('/') ? nome : `${pasta === '/' ? '' : pasta}/${nome}`; return this.ctxDe(this.no(cam) ? cam : this.abs(nome)) }
        return ok(r.out.replace(/\n$/, '').split('\n').map((l) => {
          if (!longo) return l && !l.endsWith(':') ? l.trim().split(/\s{2,}/).map((x) => `${ctxNome(x)} ${x}`).join('\n') : l
          const m = l.match(/^([-dlcbps][rwxsStT-]{9})\s+(\d+)\s+(\S+)\s+(\S+)\s+(.*\s)(\S+)$/)
          return m ? `${m[1]}. ${m[2]} ${m[3]} ${m[4]} ${ctxNome(m[6])} ${m[5]}${m[6]}` : l
        }).join('\n'))
      }
      case 'mv': {
        if (!this.selinux) break
        const origens = naoOp.slice(0, -1).map((x) => this.abs(x))
        const ctxs = origens.map((o) => this.ctxDe(o))
        const r = super.comando(args, entrada)
        if (r.cod) return r
        const destino = this.abs(naoOp[naoOp.length - 1])
        const ehDir = this.no(destino)?.t === 'd' && !origens.includes(destino)
        origens.forEach((o, i) => { const n = this.no(ehDir ? `${destino}/${o.split('/').pop()}` : destino) as ComCtx | undefined; if (n) n.ctx = ctxs[i] })
        return r
      }
      case 'cp': {
        if (!this.selinux) break
        const r = super.comando(args, entrada)
        if (r.cod || a.some((x) => /^-[a-zA-Z]*a/.test(x) || x.startsWith('--preserve'))) return r
        const destino = this.abs(naoOp[naoOp.length - 1])
        const limpar = (cam: string) => this.andar(cam, (_, n) => { delete (n as ComCtx).ctx })
        if (this.no(destino)?.t === 'd') for (const o of naoOp.slice(0, -1)) limpar(`${destino}/${o.split('/').pop()}`)
        else limpar(destino)
        return r
      }
      case 'restorecon': {
        if (!this.selinux) break
        if (!ehRoot) return falha(`restorecon: SELinux: Could not set context for ${naoOp[0]}:  Operation not permitted`, 255)
        const log: string[] = []
        for (const alvo of naoOp) {
          const base = this.abs(alvo)
          if (!this.no(base)) return falha(`restorecon: lstat(${alvo}) failed: No such file or directory`, 255)
          const tratar = (cam: string, n: No) => {
            const antes = this.ctxDe(cam)
            const depois = this.ctxPadrao(cam)
            const tipoA = antes.split(':')[2], tipoD = depois.split(':')[2]
            ;(n as ComCtx).ctx = `${antes.split(':')[0]}:object_r:${tipoD}:s0`
            if (tipoA !== tipoD && a.some((x) => x.includes('v'))) log.push(`Relabeled ${cam} from ${antes} to ${(n as ComCtx).ctx}`)
          }
          if (a.some((x) => /^-[a-zA-Z]*R/.test(x))) this.andar(base, (cam, n) => tratar(cam, n)); else tratar(base, this.no(base)!)
        }
        return ok(log.join('\n'))
      }
      case 'chcon': {
        if (!this.selinux) break
        if (!ehRoot) return falha(`chcon: failed to change context of '${naoOp[naoOp.length - 1]}' to '…': Operation not permitted`)
        const tipo = a.includes('-t') ? a[a.indexOf('-t') + 1] : undefined
        const alvo = naoOp.filter((x) => x !== tipo).pop()!
        const n = this.no(this.abs(alvo)) as ComCtx | undefined
        if (!n) return falha(`chcon: cannot access '${alvo}': No such file or directory`)
        if (tipo) { const c = this.ctxDe(this.abs(alvo)).split(':'); c[2] = tipo; n.ctx = c.join(':') }
        return ok('')
      }
      case 'semanage': {
        if (!this.selinux) break
        if (!ehRoot) return falha('ValueError: SELinux policy is not managed or store cannot be accessed.')
        if (naoOp[0] === 'fcontext' && a.includes('-a')) {
          const tipo = a[a.indexOf('-t') + 1]
          const pad = naoOp[naoOp.length - 1]
          try { this.regrasFcontext.unshift({ re: new RegExp('^' + pad + '$'), texto: pad, tipo }) } catch { return falha(`ValueError: Invalid file specification ${pad}`) }
          return ok('')
        }
        if (naoOp[0] === 'fcontext' && a.includes('-l')) return ok(['SELinux fcontext                                   type               Context', '', '/var/www(/.*)?                                     all files          system_u:object_r:httpd_sys_content_t:s0', '/var/www/html(/.*)?/wp-content(/.*)?               all files          system_u:object_r:httpd_sys_rw_content_t:s0', '/srv/([^/]*/)?www(/.*)?                            all files          system_u:object_r:httpd_sys_content_t:s0', '/home/[^/]+/public_html(/.+)?                      all files          unconfined_u:object_r:httpd_user_content_t:s0', ...this.regrasFcontext.map((r) => `${r.texto.padEnd(51)}all files          system_u:object_r:${r.tipo}:s0`)].join('\n'))
        if (naoOp[0] === 'port' && a.includes('-l')) return ok('http_port_t                    tcp      80, 81, 443, 488, 8008, 8009, 8443, 9000\nssh_port_t                     tcp      22\npostgresql_port_t              tcp      5432, 9898')
        break
      }
      case 'ausearch': {
        if (!this.selinux) break
        if (!ehRoot) return falha('Error opening config file (Permission denied)\nNOTE - using built-in logs: /var/log/audit/audit.log\nError opening /var/log/audit/audit.log (Permission denied)')
        const linhas = (this.ler('/var/log/audit/audit.log') ?? '').split('\n').filter((l) => l.includes('AVC'))
        if (!linhas.length) return falha('<no matches>')
        return ok(linhas.map((l) => `----\ntime->Sat Dec 12 09:${20 + (linhas.indexOf(l) % 3)}:41 2026\n${l}`).join('\n'))
      }
      case 'sealert': {
        if (!this.selinux) break
        const l = (this.ler('/var/log/audit/audit.log') ?? '').split('\n').filter((x) => x.includes('AVC')).pop()
        if (!l) return ok('')
        const nome = l.match(/name="([^"]+)"/)?.[1]
        const caminho = this.web ? `${this.web.raiz}/${nome}` : nome
        return ok(`SELinux is preventing /usr/sbin/${this.web?.processo ?? 'nginx'} from read access on the file ${nome}.\n\n*****  Plugin restorecon (99.5 confidence) suggests   ************************\n\nIf you want to fix the label.\n${nome} default label should be httpd_sys_content_t.\nThen you can run restorecon. The access attempt may have been stopped due to insufficient permissions to access a parent directory in which case try to change the following command accordingly.\nDo\n# /sbin/restorecon -v ${caminho}`)
      }
      case 'curl': {
        if (!this.web) break
        const url = naoOp[0] ?? ''
        const m = url.match(/^https?:\/\/(localhost|127\.0\.0\.1)(?::80)?(\/[^\s?]*)?/)
        if (!m) break
        const caminho = m[2] && m[2] !== '/' ? m[2] : '/index.html'
        const cam = `${this.web.raiz}${caminho}`
        const n = this.no(cam)
        const cab = (codigo: string) => `HTTP/1.1 ${codigo}\nServer: ${this.web!.processo === 'nginx' ? 'nginx/1.20.1' : 'Apache/2.4.62 (Rocky Linux)'}\nDate: Sat, 12 Dec 2026 12:20:41 GMT\nContent-Type: text/html`
        const pagina = (codigo: string) => (a.includes('-I') ? cab(codigo) : `<html>\n<head><title>${codigo}</title></head>\n<body>\n<center><h1>${codigo}</h1></center>\n<hr><center>nginx/1.20.1</center>\n</body>\n</html>`)
        if (!n || n.t !== 'f') return ok(pagina('404 Not Found'))
        const ctx = this.ctxDe(cam).split(':')[2]
        const perms = (n.modo ?? 0o644) & 0o004
        if (!perms) {
          const log = this.no('/var/log/nginx/error.log')
          const linha = `2026/12/12 09:20:41 [error] 2201#2201: *41 open() "${cam}" failed (13: Permission denied), client: 127.0.0.1, server: _, request: "GET ${caminho} HTTP/1.1", host: "localhost"\n`
          if (log?.t === 'f') log.c += linha; else this.colocar('/var/log/nginx/error.log', { t: 'f', c: linha, dono: 'root', modo: 0o644 })
          return ok(pagina('403 Forbidden'))
        }
        if (this.selinux && !['httpd_sys_content_t', 'httpd_sys_rw_content_t', 'httpd_sys_ro_content_t'].includes(ctx)) {
          this.auditar('read', cam, this.selinux === 'permissive')
          if (this.selinux === 'enforcing') {
            const log = this.no('/var/log/nginx/error.log')
            const linha = `2026/12/12 09:20:41 [error] 2201#2201: *42 open() "${cam}" failed (13: Permission denied), client: 127.0.0.1, server: _, request: "GET ${caminho} HTTP/1.1", host: "localhost"\n`
            if (log?.t === 'f') log.c += linha; else this.colocar('/var/log/nginx/error.log', { t: 'f', c: linha, dono: 'root', modo: 0o644 })
            return ok(pagina('403 Forbidden'))
          }
        }
        return ok(a.includes('-I') ? cab('200 OK') : n.c)
      }

      // ---------- fail2ban ----------
      case 'fail2ban-client': {
        if (!this.fail2ban) break
        if (!ehRoot) return falha('ERROR  Permission denied to socket: /var/run/fail2ban/fail2ban.sock, (you must be root)', 255)
        const f = this.fail2ban
        if (naoOp[0] === 'status' && !naoOp[1]) return ok('Status\n|- Number of jail:\t1\n`- Jail list:\tsshd')
        if (naoOp[0] === 'status' && naoOp[1] === 'sshd') return ok(`Status for the jail: sshd\n|- Filter\n|  |- Currently failed:\t${f.falhas}\n|  |- Total failed:\t${f.total}\n|  \`- Journal matches:\t_SYSTEMD_UNIT=${deb ? 'ssh' : 'sshd'}.service + _COMM=sshd\n\`- Actions\n   |- Currently banned:\t${f.banidos.length}\n   |- Total banned:\t${f.banidos.length + 38}\n   \`- Banned IP list:\t${f.banidos.join(' ')}`)
        if (naoOp[0] === 'status') return falha(`Sorry but the jail '${naoOp[1]}' does not exist`, 255)
        if (naoOp[0] === 'set' && naoOp[1] === 'sshd' && (naoOp[2] === 'unbanip' || naoOp[2] === 'banip')) {
          const ip = naoOp[3]
          if (naoOp[2] === 'unbanip') { if (!f.banidos.includes(ip)) return falha(`IP ${ip} is not banned`, 255); f.banidos = f.banidos.filter((x) => x !== ip); this.registrarJ('fail2ban', 5, `[sshd] Unban ${ip}`); return ok('1') }
          if (!f.banidos.includes(ip)) f.banidos.push(ip)
          this.registrarJ('fail2ban', 5, `[sshd] Ban ${ip}`)
          return ok('1')
        }
        if (naoOp[0] === 'banned') return ok(`[{'sshd': [${f.banidos.map((x) => `'${x}'`).join(', ')}]}]`)
        if (naoOp[0] === 'get' && naoOp[2] === 'ignoreip') return ok('These IP addresses/networks are ignored:\n`- 127.0.0.0/8')
        break
      }

      // ---------- tmux ----------
      case 'tmux': {
        const sub = naoOp[0] ?? 'new-session'
        const alvo = a.includes('-t') ? a[a.indexOf('-t') + 1] : a.includes('-s') ? a[a.indexOf('-s') + 1] : undefined
        const ordemNomes = Object.keys(this.tmux)
        const criada = 'Sat Dec 12 09:20:41 2026'
        if (['new', 'new-session'].includes(sub) || (!naoOp.length && !a.length)) {
          if (this.dentroTmux && !a.includes('-d')) return falha('sessions should be nested with care, unset $TMUX to force')
          const nome = alvo ?? String(ordemNomes.filter((x) => /^\d+$/.test(x)).length)
          if (this.tmux[nome]) return falha(`duplicate session: ${nome}`)
          this.tmux[nome] = { janelas: 1, paineis: 1, buffer: [], criada }
          if (a.includes('-d')) return ok('')
          this.dentroTmux = nome
          return ok(`(agora você está dentro da sessão "${nome}". Lá embaixo, a barra verde do tmux mostraria: [${nome}] 0:bash*)`)
        }
        if (['ls', 'list-sessions'].includes(sub)) {
          if (!ordemNomes.length) return falha(`no server running on /tmp/tmux-${this.user === 'root' ? 0 : 1000}/default`)
          return ok(ordemNomes.map((n) => `${n}: ${this.tmux[n].janelas} windows (created ${this.tmux[n].criada})${this.dentroTmux === n ? ' (attached)' : ''}`).join('\n'))
        }
        if (['detach', 'detach-client'].includes(sub)) {
          if (!this.dentroTmux) return falha('no current client')
          const n = this.dentroTmux
          this.dentroTmux = undefined
          return ok(`[detached (from session ${n})]`)
        }
        if (['a', 'at', 'attach', 'attach-session'].includes(sub)) {
          if (this.dentroTmux) return falha('sessions should be nested with care, unset $TMUX to force')
          if (!ordemNomes.length) return falha('no sessions')
          const nome = alvo ?? ordemNomes[ordemNomes.length - 1]
          const s = this.tmux[nome]
          if (!s) return falha(`can't find session: ${nome}`)
          this.dentroTmux = nome
          if (s.pendente) { s.buffer.push(...s.pendente); s.pendente = undefined }
          return ok(`(de volta à sessão "${nome}", exatamente como estava:)\n${s.buffer.slice(-14).join('\n')}`)
        }
        if (sub === 'kill-session') {
          const nome = alvo ?? this.dentroTmux
          if (!nome || !this.tmux[nome]) return falha(`can't find session: ${nome ?? ''}`)
          delete this.tmux[nome]
          if (this.dentroTmux === nome) { this.dentroTmux = undefined; return ok('[exited]') }
          return ok('')
        }
        if (sub === 'kill-server') { this.tmux = {}; this.dentroTmux = undefined; return ok('') }
        if (['new-window', 'neww'].includes(sub)) { const s = this.tmux[alvo ?? this.dentroTmux ?? '']; if (!s) return falha('no current session'); s.janelas++; return ok('') }
        if (['split-window', 'splitw'].includes(sub)) { const s = this.tmux[alvo ?? this.dentroTmux ?? '']; if (!s) return falha('no current session'); s.paineis++; return ok('') }
        if (sub === 'send-keys' || sub === 'send') {
          const nome = (alvo ?? this.dentroTmux ?? '').split(':')[0]
          const s = this.tmux[nome]
          if (!s) return falha(`can't find session: ${nome}`)
          const texto = naoOp.slice(1).filter((x) => x !== 'Enter' && x !== 'C-m').join(' ')
          const dm = this.demorados?.[texto]
          if (dm) { s.buffer.push(`$ ${texto}`, ...dm.inicio); s.pendente = dm.fim; return ok('') }
          const r = this.rodarSilencioso(texto)
          s.buffer.push(`$ ${texto}`, ...r.replace(/\n$/, '').split('\n'))
          return ok('')
        }
        if (sub === 'capture-pane') { const s = this.tmux[alvo ?? this.dentroTmux ?? '']; if (!s) return falha('no current session'); if (s.pendente) { s.buffer.push(...s.pendente); s.pendente = undefined } return ok(a.includes('-p') ? s.buffer.join('\n') : '') }
        return falha(`unknown command: ${sub}`)
      }
    }
    return super.comando(args, entrada)
  }
}

export { naRede }
