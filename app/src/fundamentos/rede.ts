import { ShellSistema, type OpcoesSistema } from './sistema'

/**
 * Um servidor numa rede: endereços, rotas, um "mundo" de máquinas alcançáveis,
 * DNS de verdade (com /etc/hosts e /etc/resolv.conf valendo), portas escutando,
 * DHCP e o NetworkManager. As respostas saem do estado: errar o gateway derruba
 * o ping para fora; apontar o resolv.conf para um DNS morto derruba os nomes.
 */

export interface Maquina {
  nome?: string; portas?: number[]; ms?: number; dns?: boolean; caminho?: string[]
  /** Servidor NTP que responde. */
  ntp?: boolean
  /** Aceita SSH destes usuários; senha: aceita senha (para o ssh-copy-id). */
  ssh?: { usuarios: string[]; senha?: boolean }
  /** Só alcançável a partir de outra máquina (via túnel ou ProxyJump). */
  interna?: boolean
  /** Portas filtradas no caminho (o pacote some: timeout em vez de recusa). */
  filtradas?: number[]
  /** Arquivos que existem lá (para scp de lá para cá). */
  arquivos?: Record<string, string>
}
export interface Registro { A?: string[]; AAAA?: string[]; CNAME?: string; MX?: string[]; TXT?: string[]; NS?: string[]; ttl?: number }
export interface Escuta { proto: 'tcp' | 'udp'; addr: string; porta: number; processo: string }
export interface Conexao { nome: string; dispositivo: string; metodo: 'auto' | 'manual'; ip?: string; gw?: string; dns?: string[] }

export interface OpcoesRede extends OpcoesSistema {
  interfaces?: { nome: string; ip?: string; mac: string }[]
  gateway?: string
  /** Máquinas que respondem, por IP. */
  mundo?: Record<string, Maquina>
  /** Zonas de DNS que os servidores DNS do mundo conhecem. */
  zonas?: Record<string, Registro>
  escutando?: Escuta[]
  /** Servidor DHCP da rede (para dhclient / nmcli com método auto). */
  dhcp?: { servidor: string; oferece: string; gw: string; dns: string[]; lease: number }
  conexoes?: Conexao[]
  resolv?: string[]
  hosts?: string
  /** Relógio do sistema: atraso em segundos (positivo = atrasado), fuso e se o chrony está ligado. */
  relogio?: { atraso?: number; fuso?: string; ntp?: boolean; conf?: string }
  /** Conteúdo do /etc/ssh/sshd_config (liga o sshd -t e a validação no restart). */
  sshdConfig?: string
  /** Firewall da distro: ufw (Debian) ou firewalld (Rocky). */
  firewall?: { tipo: 'ufw' | 'firewalld'; ativo?: boolean }
  /** De onde vem a sua sessão SSH (para saber se o firewall te tranca do lado de fora). */
  clienteSsh?: string
}

const FUSOS: Record<string, number> = { 'America/Sao_Paulo': -3, 'America/Manaus': -4, 'America/Noronha': -2, 'America/Fortaleza': -3, 'America/Rio_Branco': -5, 'America/New_York': -5, 'Europe/Lisbon': 0, 'Etc/UTC': 0, UTC: 0 }
const abrevFuso = (h: number) => (h === 0 ? 'UTC' : `${h < 0 ? '-' : '+'}${String(Math.abs(h)).padStart(2, '0')}`)
const DIAS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MESES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const p2 = (n: number) => String(n).padStart(2, '0')
/** O "agora" das aulas: sábado, 12/12/2026, 12:20:41 UTC (09:20:41 em Brasília). */
const AGORA = Date.UTC(2026, 11, 12, 12, 20, 41)
const SSHD_CHAVES = ['include', 'port', 'listenaddress', 'addressfamily', 'hostkey', 'permitrootlogin', 'pubkeyauthentication', 'passwordauthentication', 'kbdinteractiveauthentication', 'challengeresponseauthentication', 'usepam', 'x11forwarding', 'printmotd', 'acceptenv', 'subsystem', 'allowusers', 'allowgroups', 'denyusers', 'maxauthtries', 'logingracetime', 'clientaliveinterval', 'clientalivecountmax', 'authorizedkeysfile', 'permitemptypasswords', 'match', 'chrootdirectory', 'forcecommand', 'permittunnel', 'allowtcpforwarding', 'gatewayports', 'loglevel', 'banner', 'usedns', 'maxsessions']
const SSHD_SIMNAO = ['pubkeyauthentication', 'passwordauthentication', 'kbdinteractiveauthentication', 'challengeresponseauthentication', 'usepam', 'x11forwarding', 'printmotd', 'permitemptypasswords', 'usedns', 'gatewayports']
const APPS_UFW: Record<string, string> = { OpenSSH: '22/tcp', 'Nginx Full': '80,443/tcp', 'Nginx HTTP': '80/tcp', 'Nginx HTTPS': '443/tcp', ssh: '22/tcp', http: '80/tcp', https: '443/tcp', postgresql: '5432/tcp' }
const SERVICOS_FWD: Record<string, string> = { ssh: '22/tcp', http: '80/tcp', https: '443/tcp', mysql: '3306/tcp', postgresql: '5432/tcp', dns: '53/udp', ntp: '123/udp', nfs: '2049/tcp', samba: '445/tcp', smtp: '25/tcp', cockpit: '9090/tcp', 'dhcpv6-client': '546/udp' }

interface RegraUfw { acao: 'ALLOW' | 'DENY' | 'REJECT' | 'LIMIT'; para: string; de: string; porta?: string }
interface ZonaFwd { servicos: string[]; portas: string[]; ricas: string[] }

const ip2n = (ip: string) => ip.split('.').reduce((s, o) => s * 256 + Number(o), 0)
export const naRede = (ip: string, cidr: string) => {
  const [base, p] = cidr.split('/')
  const bits = Number(p)
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0
  return ((ip2n(ip) & mask) >>> 0) === ((ip2n(base) & mask) >>> 0)
}
const redeDe = (cidr: string) => {
  const [ip, p] = cidr.split('/')
  const bits = Number(p)
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0
  const n = (ip2n(ip) & mask) >>> 0
  return `${[24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.')}/${bits}`
}
const ehIp = (x: string) => /^\d+\.\d+\.\d+\.\d+$/.test(x)

export class ShellRede extends ShellSistema {
  gw?: string
  mundo: Record<string, Maquina>
  zonas: Record<string, Registro>
  escutando: Escuta[]
  dhcp?: OpcoesRede['dhcp']
  conexoes: Conexao[]
  clock?: { atraso: number; fuso: string }
  autorizadas = new Set<string>()
  remotos: Record<string, Record<string, string>> = {}
  tuneis: Record<number, { ip?: string; porta: number; ok: boolean }> = {}
  fw?: { tipo: 'ufw' | 'firewalld'; ativo: boolean; padraoIn: string; padraoOut: string; regras: RegraUfw[]; runtime: ZonaFwd; permanente: ZonaFwd }
  clienteSsh: string

  constructor(o: OpcoesRede = {}) {
    super(o)
    if (o.interfaces) this.ifaces = [{ nome: 'lo', ip: '127.0.0.1/8', mac: '00:00:00:00:00:00' }, ...o.interfaces]
    this.gw = o.gateway ?? '10.0.2.2'
    this.mundo = { '10.0.2.2': { nome: 'gateway', ms: 0.4 }, '8.8.8.8': { nome: 'dns.google', ms: 12.3, dns: true, portas: [53] }, '1.1.1.1': { nome: 'one.one.one.one', ms: 9.8, dns: true, portas: [53] }, ...(o.mundo ?? {}) }
    this.zonas = o.zonas ?? {}
    this.escutando = o.escutando ?? [{ proto: 'tcp', addr: '0.0.0.0', porta: 22, processo: 'sshd' }, { proto: 'udp', addr: '127.0.0.54', porta: 53, processo: 'systemd-resolve' }]
    this.dhcp = o.dhcp
    this.conexoes = o.conexoes ?? this.ifaces.filter((f) => f.nome !== 'lo').map((f) => ({ nome: f.nome, dispositivo: f.nome, metodo: 'auto' as const, ip: f.ip, gw: this.gw, dns: [] }))
    this.colocar('/etc/resolv.conf', { t: 'f', c: (o.resolv ?? ['nameserver 8.8.8.8']).join('\n') + '\n', dono: 'root', modo: 0o644 })
    this.colocar('/etc/hosts', { t: 'f', c: o.hosts ?? `127.0.0.1\tlocalhost\n127.0.1.1\t${this.host}\n`, dono: 'root', modo: 0o644 })
    this.colocar('/etc/hostname', { t: 'f', c: this.host + '\n', dono: 'root', modo: 0o644 })
    this.clienteSsh = o.clienteSsh ?? '10.0.2.100'
    if (o.relogio) {
      this.clock = { atraso: o.relogio.atraso ?? 0, fuso: o.relogio.fuso ?? 'America/Sao_Paulo' }
      const deb = this.familia === 'debian'
      this.servicos[this.chrony()] = { descricao: 'chrony, an NTP client/server', ativo: !!o.relogio.ntp, habilitado: !!o.relogio.ntp }
      this.colocar(this.confChrony(), { t: 'f', c: o.relogio.conf ?? `# Use ${deb ? 'Debian vendor zone' : 'public servers from the pool.ntp.org project'}.\npool 2.${deb ? 'debian' : 'rocky'}.pool.ntp.org iburst\n\n# This directive specifies the location of the file containing ID/key pairs.\nkeyfile /etc/chrony${deb ? '/chrony' : ''}.keys\n\ndriftfile /var/lib/chrony/${deb ? 'chrony.drift' : 'drift'}\n\n# Step the system clock instead of slewing it if the adjustment is larger than\n# one second, but only in the first three clock updates.\nmakestep 1 3\n\nrtcsync\n`, dono: 'root', modo: 0o644 })
      if (deb) this.colocar('/etc/timezone', { t: 'f', c: this.clock.fuso + '\n', dono: 'root', modo: 0o644 })
      this.sincronizarNtp()
    }
    if (o.sshdConfig !== undefined) {
      const unit = this.familia === 'debian' ? 'ssh' : 'sshd'
      this.servicos[unit] ??= { descricao: 'OpenBSD Secure Shell server', ativo: true, habilitado: true }
      this.colocar('/etc/ssh/sshd_config', { t: 'f', c: o.sshdConfig, dono: 'root', modo: 0o644 })
    }
    if (o.firewall) {
      const zona = (): ZonaFwd => ({ servicos: ['cockpit', 'dhcpv6-client', 'ssh'], portas: [], ricas: [] })
      this.fw = { tipo: o.firewall.tipo, ativo: o.firewall.ativo ?? o.firewall.tipo === 'firewalld', padraoIn: 'deny', padraoOut: 'allow', regras: [], runtime: zona(), permanente: zona() }
      this.servicos[o.firewall.tipo] = { descricao: o.firewall.tipo === 'ufw' ? 'Uncomplicated firewall' : 'firewalld - dynamic firewall daemon', ativo: true, habilitado: true }
    }
  }

  // ---------- hora ----------

  private chrony() { return this.familia === 'debian' ? 'chrony' : 'chronyd' }
  private confChrony() { return this.familia === 'debian' ? '/etc/chrony/chrony.conf' : '/etc/chrony.conf' }

  private fontesNtp() {
    const linhas = (this.ler(this.confChrony()) ?? '').split('\n')
    return linhas.map((l) => l.match(/^\s*(server|pool)\s+(\S+)/)).filter(Boolean).map((m) => {
      const ip = this.resolver(m![2])
      const ipOk = ip && ip !== 'timeout' ? ip : undefined
      return { nome: m![2], ip: ipOk, ok: !!ipOk && this.alcanca(ipOk) && !!this.mundo[ipOk]?.ntp }
    })
  }

  private sincronizado() { return !!this.clock && !!this.servicos[this.chrony()]?.ativo && this.fontesNtp().some((f) => f.ok) }

  private sincronizarNtp() {
    if (!this.clock || !this.sincronizado()) return
    const f = this.fontesNtp().find((x) => x.ok)!
    this.registrarJ(this.chrony(), 6, `Selected source ${f.ip} (${f.nome})`)
    if (Math.abs(this.clock.atraso) > 1) {
      this.registrarJ(this.chrony(), 4, `System clock wrong by ${this.clock.atraso.toFixed(6)} seconds`)
      this.registrarJ(this.chrony(), 4, `System clock was stepped by ${this.clock.atraso.toFixed(6)} seconds`)
    }
    this.clock.atraso = 0
  }

  private dataTexto(utc = false, estilo: 'date' | 'timedatectl' = 'date') {
    const r = this.clock!
    const h = utc ? 0 : FUSOS[r.fuso] ?? 0
    const d = new Date(AGORA - r.atraso * 1000 + h * 3600e3)
    const hora = `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`
    if (estilo === 'timedatectl') return `${DIAS[d.getUTCDay()]} ${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${hora} ${abrevFuso(h)}`
    return `${DIAS[d.getUTCDay()]} ${MESES[d.getUTCMonth()]} ${p2(d.getUTCDate())} ${hora} ${abrevFuso(h)} ${d.getUTCFullYear()}`
  }

  // ---------- ssh ----------

  private sshConfig(alias: string) {
    const cfg: Record<string, string> = {}
    let vale = false
    for (const l of (this.ler(this.vars.HOME + '/.ssh/config') ?? '').split('\n')) {
      const m = l.replace(/#.*/, '').trim().match(/^(\S+)\s*=?\s*(.+)$/)
      if (!m) continue
      const k = m[1].toLowerCase()
      if (k === 'host') { vale = m[2].split(/\s+/).some((p) => p === '*' || p === alias); continue }
      if (vale && !(k in cfg)) cfg[k] = m[2].trim()
    }
    return cfg
  }

  private alvoSsh(dest: string, op: { p?: string; i?: string; J?: string; l?: string } = {}) {
    const [u, h] = dest.includes('@') ? dest.split('@') : [undefined, dest]
    const c = this.sshConfig(h)
    const host = c.hostname ?? h
    const chaveCfg = (op.i ?? c.identityfile)?.replace(/^~/, this.vars.HOME)
    return { alias: h, host, user: u ?? op.l ?? c.user ?? this.user, porta: Number(op.p ?? c.port ?? 22), jump: op.J ?? c.proxyjump, chave: chaveCfg ? this.abs(chaveCfg) : undefined, temCfg: Object.keys(c).length > 0 }
  }

  private chavePadrao(): string | undefined {
    return ['id_ed25519', 'id_ecdsa', 'id_rsa'].map((n) => `${this.vars.HOME}/.ssh/${n}`).find((c) => this.ler(c) !== undefined)
  }

  /** Tenta abrir a conexão SSH. Devolve o IP e a máquina, ou o erro como o ssh mostra. */
  private conectarSsh(alvo: ReturnType<ShellRede['alvoSsh']>, autenticar = true): { ip: string; m: Maquina } | { erro: string } {
    if (alvo.jump) {
      const j = this.conectarSsh(this.alvoSsh(alvo.jump))
      if ('erro' in j) return j
    }
    const ip = this.resolver(alvo.host)
    if (!ip || ip === 'timeout') return { erro: `ssh: Could not resolve hostname ${alvo.host}: ${ip === 'timeout' ? 'Temporary failure in name resolution' : 'Name or service not known'}` }
    const m = this.mundo[ip]
    const chega = alvo.jump ? !!m : this.alcanca(ip)
    if (!chega) return { erro: `ssh: connect to host ${alvo.host} port ${alvo.porta}: Connection timed out` }
    const portas = m.portas ?? (m.ssh ? [22] : [])
    if (!portas.includes(alvo.porta) && !(m.ssh && alvo.porta === 22 && !m.portas)) return { erro: `ssh: connect to host ${alvo.host} port ${alvo.porta}: Connection refused` }
    if (!m.ssh) return { erro: `kex_exchange_identification: read: Connection reset by peer\nConnection reset by ${ip} port ${alvo.porta}` }
    if (!autenticar) return { ip, m }
    const chave = alvo.chave ?? this.chavePadrao()
    const pode = m.ssh.usuarios.includes(alvo.user) && !!chave && this.ler(chave) !== undefined && this.autorizadas.has(`${alvo.user}@${ip}`)
    if (!pode) return { erro: `${alvo.user}@${alvo.host}: Permission denied (publickey${m.ssh.senha ? ',password' : ''}).` }
    return { ip, m }
  }

  private opcoesSsh(a: string[], comArg: string[]) {
    const op: Record<string, string> = {}
    const flags = new Set<string>()
    const resto: string[] = []
    for (let i = 0; i < a.length; i++) {
      const x = a[i]
      if (resto.length) { resto.push(x); continue }
      if (x.startsWith('-') && x.length > 1) {
        const letras = x.slice(1)
        for (let k = 0; k < letras.length; k++) {
          const L = letras[k]
          if (comArg.includes(L)) { op[L] = letras.slice(k + 1) || a[++i]; break }
          flags.add(L)
        }
      } else resto.push(x)
    }
    return { op, flags, resto }
  }

  private validarSshd(): string | undefined {
    const linhas = (this.ler('/etc/ssh/sshd_config') ?? '').split('\n')
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i].replace(/#.*/, '').trim()
      if (!l) continue
      const [k, ...v] = l.split(/\s+/)
      const kl = k.toLowerCase()
      if (!SSHD_CHAVES.includes(kl)) return `/etc/ssh/sshd_config: line ${i + 1}: Bad configuration option: ${k}\n/etc/ssh/sshd_config: terminating, 1 bad configuration options`
      if (SSHD_SIMNAO.includes(kl) && !['yes', 'no'].includes(v[0])) return `/etc/ssh/sshd_config line ${i + 1}: unsupported option "${v[0] ?? ''}".`
      if (kl === 'permitrootlogin' && !['yes', 'no', 'prohibit-password', 'without-password', 'forced-commands-only'].includes(v[0])) return `/etc/ssh/sshd_config line ${i + 1}: unsupported option "${v[0] ?? ''}".`
      if (kl === 'port' && !(Number(v[0]) > 0 && Number(v[0]) < 65536)) return `/etc/ssh/sshd_config line ${i + 1}: Badly formatted port number.`
    }
    return undefined
  }

  private sshdEfetivo() {
    const v: Record<string, string> = { port: '22', permitrootlogin: 'without-password', pubkeyauthentication: 'yes', passwordauthentication: 'yes', kbdinteractiveauthentication: 'no', maxauthtries: '6', x11forwarding: 'yes', allowtcpforwarding: 'yes', usepam: 'yes' }
    const vistos = new Set<string>()
    for (const l of (this.ler('/etc/ssh/sshd_config') ?? '').split('\n')) {
      const m = l.replace(/#.*/, '').trim().match(/^(\S+)\s+(.+)$/)
      if (!m) continue
      const k = m[1].toLowerCase()
      if (k === 'include' || vistos.has(k)) continue
      vistos.add(k)
      v[k] = m[2].trim().toLowerCase() === 'prohibit-password' ? 'without-password' : m[2].trim()
    }
    return v
  }

  // ---------- firewall ----------

  private sshLiberado() {
    const f = this.fw!
    if (f.tipo === 'firewalld') return f.runtime.servicos.includes('ssh') || f.runtime.portas.includes('22/tcp') || f.runtime.ricas.some((r) => /service name="ssh"|port="22"/.test(r) && /accept/.test(r) && (!/source address="([^"]+)"/.test(r) || naRede(this.clienteSsh, r.match(/source address="([^"]+)"/)![1])))
    if (f.padraoIn === 'allow') return true
    return f.regras.some((r) => (r.acao === 'ALLOW' || r.acao === 'LIMIT') && (r.porta ?? '').split('/')[0].split(',').includes('22') && (r.de === 'Anywhere' || naRede(this.clienteSsh, r.de.includes('/') ? r.de : r.de + '/32')))
  }

  private textoTrancado() { return `client_loop: send disconnect: Broken pipe\n\n(Sua sessão SSH caiu: a porta 22 ficou bloqueada para ${this.clienteSsh}. Num servidor de verdade, agora só pelo console da nuvem. Aqui o terminal continua, para você consertar.)` }

  private ufw(a: string[], ehRoot: boolean) {
    const f = this.fw!
    const ok = (out: string) => ({ out: out + '\n', err: '', cod: 0 })
    if (!ehRoot) return { out: '', err: 'ERROR: You need to be root to run this script\n', cod: 1 }
    const [acao, ...r] = a
    const linhaRegra = (x: RegraUfw) => `${x.para.padEnd(27)}${x.acao}`
    if (acao === 'status') {
      if (!f.ativo) return ok('Status: inactive')
      if (r[0] === 'numbered') return ok(['Status: active', '', '     To                         Action      From', '     --                         ------      ----', ...f.regras.map((x, i) => `[${String(i + 1).padStart(2)}] ${x.para.padEnd(27)}${(x.acao + ' IN').padEnd(12)}${x.de}`)].join('\n'))
      return ok(['Status: active', ...(r[0] === 'verbose' ? ['Logging: on (low)', `Default: ${f.padraoIn} (incoming), ${f.padraoOut} (outgoing), disabled (routed)`, 'New profiles: skip'] : []), '', 'To                         Action      From', '--                         ------      ----', ...f.regras.map((x) => `${linhaRegra(x).padEnd(39)}${x.de}`)].join('\n'))
    }
    if (acao === 'default') {
      const pol = r[0]
      const dir = r[1] === 'outgoing' ? 'outgoing' : 'incoming'
      if (!['allow', 'deny', 'reject'].includes(pol)) return { out: '', err: `ERROR: Invalid syntax\n`, cod: 1 }
      if (dir === 'incoming') f.padraoIn = pol; else f.padraoOut = pol
      const out = `Default ${dir} policy changed to '${pol}'\n(be sure to update your rules accordingly)`
      return f.ativo && dir === 'incoming' && pol !== 'allow' && !this.sshLiberado() ? ok(out + '\n' + this.textoTrancado()) : ok(out)
    }
    if (['allow', 'deny', 'reject', 'limit'].includes(acao)) {
      let de = 'Anywhere'
      let porta: string | undefined
      let proto: string | undefined
      const toks = [...r].filter((x) => x !== 'in')
      for (let i = 0; i < toks.length; i++) {
        const x = toks[i]
        if (x === 'from') de = toks[++i] === 'any' ? 'Anywhere' : toks[i]
        else if (x === 'to') i++
        else if (x === 'port') porta = toks[++i]
        else if (x === 'proto') proto = toks[++i]
        else if (APPS_UFW[x]) porta = x
        else if (/^\d+(:\d+)?(,\d+)*(\/(tcp|udp))?$/.test(x)) porta = x
        else return { out: '', err: `ERROR: Could not find a profile matching '${x}'\n`, cod: 1 }
      }
      const para = porta ? (APPS_UFW[porta] && /^[A-Z]/.test(porta) ? porta : porta + (proto && !porta.includes('/') ? '/' + proto : '')) : 'Anywhere'
      const portaReal = porta ? APPS_UFW[porta] ?? para : undefined
      const nova: RegraUfw = { acao: acao.toUpperCase() as RegraUfw['acao'], para: de !== 'Anywhere' && porta && !APPS_UFW[porta] ? `${para.split('/')[0]}${para.includes('/') ? '/' + para.split('/')[1] : ''}` : para, de, porta: portaReal }
      if (f.regras.some((x) => x.para === nova.para && x.de === nova.de && x.acao === nova.acao)) return ok('Skipping adding existing rule')
      f.regras.push(nova)
      return ok('Rules updated')
    }
    if (acao === 'delete') {
      let i = -1
      if (/^\d+$/.test(r[0] ?? '')) i = Number(r[0]) - 1
      else i = f.regras.findIndex((x) => x.acao === (r[0] ?? '').toUpperCase() && (x.para === r[1] || x.porta === r[1]))
      const x = f.regras[i]
      if (!x) return { out: '', err: 'ERROR: Could not delete non-existent rule\n', cod: 1 }
      f.regras.splice(i, 1)
      const out = `Deleting:\n ${x.acao.toLowerCase()} ${x.de !== 'Anywhere' ? `from ${x.de} to any port ${x.para}` : x.para}\nProceed with operation (y|n)? y\nRule deleted`
      return f.ativo && !this.sshLiberado() ? ok(out + '\n' + this.textoTrancado()) : ok(out)
    }
    if (acao === 'enable') {
      f.ativo = true
      const out = 'Command may disrupt existing ssh connections. Proceed with operation (y|n)? y\nFirewall is active and enabled on system startup'
      return this.sshLiberado() ? ok(out) : ok(out + '\n' + this.textoTrancado())
    }
    if (acao === 'disable') { f.ativo = false; return ok('Firewall stopped and disabled on system startup') }
    if (acao === 'reload') return ok(f.ativo ? 'Firewall reloaded' : 'Firewall not enabled (skipping reload)')
    if (acao === 'app' && r[0] === 'list') return ok(['Available applications:', ...(this.escutando.some((e) => /nginx/.test(e.processo)) ? ['  Nginx Full', '  Nginx HTTP', '  Nginx HTTPS'] : []), '  OpenSSH'].join('\n'))
    if (acao === 'app' && r[0] === 'info') { const n = r.slice(1).join(' '); return APPS_UFW[n] ? ok(`Profile: ${n}\nTitle: ${n}\n\nPorts:\n  ${APPS_UFW[n].replace('/tcp', '/tcp').split('/')[0].split(',').join('/tcp\n  ')}/tcp`) : { out: '', err: `ERROR: Could not find a profile matching '${n}'\n`, cod: 1 } }
    return { out: '', err: `ERROR: Invalid syntax\n\nUsage: ufw COMMAND\n`, cod: 1 }
  }

  private firewallCmd(a: string[], ehRoot: boolean) {
    const f = this.fw!
    const ok = (out: string) => ({ out: out + '\n', err: '', cod: 0 })
    if (a.includes('--state')) return f.ativo ? ok('running') : { out: '', err: 'not running\n', cod: 252 }
    if (!f.ativo) return { out: '', err: 'FirewallD is not running\n', cod: 252 }
    if (!ehRoot && a.some((x) => /^--(add|remove|reload|runtime-to-permanent)/.test(x))) return { out: '', err: 'Authorization failed.\n    Make sure polkit agent is running or run the application as superuser.\n', cod: 1 }
    const perm = a.includes('--permanent')
    const z = perm ? f.permanente : f.runtime
    const iface = this.ifaces.find((i) => i.nome !== 'lo')?.nome ?? 'eth0'
    for (const x of a) {
      const [k, v] = x.includes('=') ? [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)] : [x, '']
      if (k === '--get-default-zone') return ok('public')
      if (k === '--get-active-zones') return ok(`public\n  interfaces: ${iface}`)
      if (k === '--list-services') return ok(z.servicos.join(' '))
      if (k === '--list-ports') return ok(z.portas.join(' '))
      if (k === '--list-rich-rules') return ok(z.ricas.join('\n'))
      if (k === '--list-all') return ok([`public${perm ? '' : ' (active)'}`, '  target: default', '  icmp-block-inversion: no', `  interfaces: ${iface}`, '  sources: ', `  services: ${z.servicos.join(' ')}`, `  ports: ${z.portas.join(' ')}`, '  protocols: ', '  forward: yes', '  masquerade: no', '  forward-ports: ', '  source-ports: ', '  icmp-blocks: ', `  rich rules: ${z.ricas.map((r) => '\n\t' + r).join('')}`].join('\n'))
      if (k === '--add-service' || k === '--remove-service') {
        if (!SERVICOS_FWD[v]) return { out: '', err: `Error: INVALID_SERVICE: '${v}' not among existing services\n`, cod: 101 }
        if (k === '--add-service') { if (z.servicos.includes(v)) return { out: '', err: `Warning: ALREADY_ENABLED: ${v}\nsuccess\n`, cod: 0 }; z.servicos.push(v); z.servicos.sort() } else z.servicos = z.servicos.filter((s) => s !== v)
        return !perm && !this.sshLiberado() ? ok('success\n' + this.textoTrancado()) : ok('success')
      }
      if (k === '--add-port' || k === '--remove-port') {
        if (!/^\d+(-\d+)?\/(tcp|udp)$/.test(v)) return { out: '', err: `Error: INVALID_PORT: ${v}\n`, cod: 102 }
        if (k === '--add-port') { if (!z.portas.includes(v)) z.portas.push(v) } else z.portas = z.portas.filter((p) => p !== v)
        return ok('success')
      }
      if (k === '--add-rich-rule' || k === '--remove-rich-rule') {
        if (!/^rule /.test(v)) return { out: '', err: `Error: INVALID_RULE: ${v}\n`, cod: 133 }
        if (k === '--add-rich-rule') z.ricas.push(v); else z.ricas = z.ricas.filter((r) => r !== v)
        return ok('success')
      }
      if (k === '--reload') { f.runtime = JSON.parse(JSON.stringify(f.permanente)); return this.sshLiberado() ? ok('success') : ok('success\n' + this.textoTrancado()) }
      if (k === '--runtime-to-permanent') { f.permanente = JSON.parse(JSON.stringify(f.runtime)); return ok('success') }
    }
    return { out: '', err: 'usage: see firewall-cmd man page\n', cod: 2 }
  }

  private nft() {
    const f = this.fw
    const cab = ['# (resumido: o ufw e o firewalld criam muitas outras cadeias; aqui fica só o que decide a entrada)', 'table inet filter {', '\tchain input {']
    if (!f || !f.ativo) return [...cab, '\t\ttype filter hook input priority filter; policy accept;', '\t}', '}'].join('\n')
    const regras: string[] = ['\t\tct state established,related accept', '\t\tiif "lo" accept']
    const porta = (p: string) => { const [n, pr] = p.split('/'); return `${pr ?? 'tcp'} dport ${n.includes(',') ? `{ ${n.split(',').join(', ')} }` : n.replace(':', '-')}` }
    if (f.tipo === 'ufw') {
      for (const r of f.regras) regras.push(`\t\t${r.de !== 'Anywhere' ? `ip saddr ${r.de} ` : ''}${r.porta ? porta(r.porta) + ' ' : ''}${r.acao === 'ALLOW' ? 'accept' : r.acao === 'LIMIT' ? 'limit rate 6/minute accept' : r.acao === 'REJECT' ? 'reject' : 'drop'}`)
      return [...cab, `\t\ttype filter hook input priority filter; policy ${f.padraoIn === 'allow' ? 'accept' : 'drop'};`, ...regras, '\t}', '}'].join('\n')
    }
    for (const s of f.runtime.servicos) regras.push(`\t\t${porta(SERVICOS_FWD[s])} accept   # ${s}`)
    for (const p of f.runtime.portas) regras.push(`\t\t${porta(p)} accept`)
    for (const r of f.runtime.ricas) { const src = r.match(/source address="([^"]+)"/)?.[1]; const pt = r.match(/port port="(\d+)" protocol="(\w+)"/); regras.push(`\t\t${src ? `ip saddr ${src} ` : ''}${pt ? `${pt[2]} dport ${pt[1]} ` : ''}${/accept/.test(r) ? 'accept' : 'drop'}`) }
    return [...cab, '\t\ttype filter hook input priority filter; policy accept;', ...regras, '\t\treject with icmpx admin-prohibited', '\t}', '}'].join('\n')
  }

  // ---------- rotas e alcance ----------

  private rotas() {
    const r: { dest: string; via?: string; dev: string; src?: string }[] = []
    for (const f of this.ifaces) if (f.ip && f.nome !== 'lo') r.push({ dest: redeDe(f.ip), dev: f.nome, src: f.ip.split('/')[0] })
    const devGw = this.gw && this.ifaces.find((f) => f.ip && f.nome !== 'lo' && naRede(this.gw!, f.ip))
    if (this.gw && devGw) r.unshift({ dest: 'default', via: this.gw, dev: devGw.nome })
    return r
  }

  /** Por onde sai um pacote para este IP (ou undefined: sem rota). */
  private rotaPara(ip: string) {
    if (ip.startsWith('127.')) return { dest: '127.0.0.0/8', dev: 'lo' }
    const rs = this.rotas()
    return rs.find((r) => r.dest !== 'default' && naRede(ip, r.dest)) ?? rs.find((r) => r.dest === 'default')
  }

  private alcanca(ip: string) {
    if (ip.startsWith('127.') || this.ifaces.some((f) => f.ip?.split('/')[0] === ip)) return true
    const r = this.rotaPara(ip)
    if (!r) return false
    if (r.via && !this.mundo[r.via]) return false
    return !!this.mundo[ip] && !this.mundo[ip].interna
  }

  // ---------- DNS ----------

  private nameservers() { return (this.ler('/etc/resolv.conf') ?? '').split('\n').map((l) => l.match(/^\s*nameserver\s+(\S+)/)?.[1]).filter(Boolean) as string[] }

  private consultar(nome: string, tipo = 'A', servidor?: string): { ok: true; regs: { nome: string; tipo: string; v: string; ttl: number }[]; srv: string } | { ok: false; erro: 'timeout' | 'nxdomain'; srv: string } {
    const srv = servidor ?? this.nameservers()[0] ?? '127.0.0.53'
    if (!(srv.startsWith('127.') ? true : this.alcanca(srv) && this.mundo[srv]?.dns)) return { ok: false, erro: 'timeout', srv }
    const regs: { nome: string; tipo: string; v: string; ttl: number }[] = []
    let atual = nome.replace(/\.$/, '')
    for (let i = 0; i < 5; i++) {
      const z = this.zonas[atual]
      if (!z) break
      const ttl = z.ttl ?? 300
      if (z.CNAME && tipo !== 'CNAME') { regs.push({ nome: atual, tipo: 'CNAME', v: z.CNAME + '.', ttl }); atual = z.CNAME; continue }
      const lista = (z as Record<string, unknown>)[tipo] as string[] | string | undefined
      if (lista) (Array.isArray(lista) ? lista : [lista]).forEach((v) => regs.push({ nome: atual, tipo, v: tipo === 'TXT' ? `"${v}"` : tipo === 'MX' || tipo === 'NS' || tipo === 'CNAME' ? v + '.' : v, ttl }))
      break
    }
    if (!regs.length && !this.zonas[nome.replace(/\.$/, '')]) return { ok: false, erro: 'nxdomain', srv }
    return { ok: true, regs, srv }
  }

  /** Resolução como a de um programa: /etc/hosts primeiro, depois o DNS. */
  private resolver(nome: string): string | undefined | 'timeout' {
    if (ehIp(nome)) return nome
    for (const l of (this.ler('/etc/hosts') ?? '').split('\n')) {
      const p = l.replace(/#.*/, '').trim().split(/\s+/)
      if (p.length > 1 && p.slice(1).includes(nome)) return p[0]
    }
    const r = this.consultar(nome, 'A')
    if (!r.ok) return r.erro === 'timeout' ? 'timeout' : undefined
    return r.regs.find((x) => x.tipo === 'A')?.v
  }

  // ---------- comandos ----------

  protected override comando(args: string[], entrada?: string): { out: string; err: string; cod: number } {
    const [cmd, ...a] = args
    const ok = (out: string) => ({ out: out && !out.endsWith('\n') ? out + '\n' : out, err: '', cod: 0 })
    const falha = (e: string, cod = 1) => ({ out: '', err: e.endsWith('\n') ? e : e + '\n', cod })
    const naoOp = a.filter((x) => !x.startsWith('-'))
    const ehRoot = this.user === 'root'

    switch (cmd) {
      case 'ip': {
        const obj = naoOp[0]
        if (obj === 'route' || obj === 'r') {
          if (naoOp[1] === 'get') { const r = this.rotaPara(naoOp[2]); return r ? ok(`${naoOp[2]} ${r.via ? `via ${r.via} ` : ''}dev ${r.dev} src ${this.ifaces.find((f) => f.nome === r.dev)?.ip?.split('/')[0] ?? '127.0.0.1'} uid 1000`) : falha('RTNETLINK answers: Network is unreachable', 2) }
          return ok(this.rotas().map((r) => (r.dest === 'default' ? `default via ${r.via} dev ${r.dev} proto ${this.conexoes.find((c) => c.dispositivo === r.dev)?.metodo === 'manual' ? 'static' : 'dhcp'} metric 100` : `${r.dest} dev ${r.dev} proto kernel scope link src ${r.src} metric 100`)).join('\n'))
        }
        if (obj === 'a' || obj === 'addr' || obj === 'address') {
          if (a.includes('-br')) break
          return ok(this.ifaces.map((f, i) => `${i + 1}: ${f.nome}: <${f.nome === 'lo' ? 'LOOPBACK,UP,LOWER_UP' : 'BROADCAST,MULTICAST,UP,LOWER_UP'}> mtu ${f.nome === 'lo' ? 65536 : 1500} state ${f.nome === 'lo' ? 'UNKNOWN' : 'UP'}\n    link/${f.nome === 'lo' ? 'loopback' : 'ether'} ${f.mac} brd ${f.nome === 'lo' ? '00:00:00:00:00:00' : 'ff:ff:ff:ff:ff:ff'}${f.ip ? `\n    inet ${f.ip} ${f.nome === 'lo' ? 'scope host lo' : `brd ${redeDe(f.ip).replace(/\.0\/\d+$/, '.255')} scope global ${this.conexoes.find((c) => c.dispositivo === f.nome)?.metodo === 'auto' ? 'dynamic ' : ''}${f.nome}`}` : ''}`).join('\n'))
        }
        break
      }
      case 'ping': {
        const alvo = naoOp.find((x) => !/^\d+$/.test(x) || ehIp(x)) ?? ''
        const n = Number(a[a.indexOf('-c') + 1]) || 4
        const ip = this.resolver(alvo)
        if (ip === 'timeout') return falha(`ping: ${alvo}: Temporary failure in name resolution`, 2)
        if (!ip) return falha(`ping: ${alvo}: Name or service not known`, 2)
        if (!this.rotaPara(ip)) return falha('ping: connect: Network is unreachable', 2)
        const m = this.mundo[ip]
        const cab = `PING ${alvo} (${ip}) 56(84) bytes of data.`
        if (!this.alcanca(ip)) return { out: `${cab}\n\n--- ${alvo} ping statistics ---\n${n} packets transmitted, 0 received, 100% packet loss, time ${n * 1000 - 1000}ms\n`, err: '', cod: 1 }
        const ms = ip.startsWith('127.') ? 0.04 : m?.ms ?? 0.5
        return ok([cab, ...Array.from({ length: n }, (_, i) => `64 bytes from ${m?.nome && !ehIp(alvo) ? `${m.nome} (${ip})` : ip}: icmp_seq=${i + 1} ttl=${ms > 5 ? 117 : 64} time=${(ms + (i % 3) * 0.13).toFixed(ms < 1 ? 3 : 1)} ms`), '', `--- ${alvo} ping statistics ---`, `${n} packets transmitted, ${n} received, 0% packet loss, time ${n * 1000 - 1000}ms`].join('\n'))
      }
      case 'traceroute':
      case 'tracepath': {
        const alvo = naoOp[0]
        const ip = this.resolver(alvo)
        if (!ip || ip === 'timeout') return falha(`${alvo}: Name or service not known`, 2)
        const m = this.mundo[ip]
        const saltos = [this.gw ?? '', ...(m?.caminho ?? [])]
        if (!this.alcanca(ip)) return ok([`traceroute to ${alvo} (${ip}), 30 hops max, 60 byte packets`, ...saltos.filter((s) => this.mundo[s]).map((s, i) => ` ${i + 1}  ${s}  ${(0.4 + i * 3.1).toFixed(3)} ms`), ...[1, 2, 3].map((i) => ` ${saltos.length + i}  * * *`)].join('\n'))
        return ok([`traceroute to ${alvo} (${ip}), 30 hops max, 60 byte packets`, ...[...saltos, ip].map((s, i) => ` ${i + 1}  ${this.mundo[s]?.nome && i ? `${this.mundo[s].nome} (${s})` : s}  ${(i === saltos.length ? m?.ms ?? 1 : 0.4 + i * 2.7).toFixed(3)} ms`)].join('\n'))
      }
      case 'ss':
      case 'netstat': {
        const l = this.escutando.filter((e) => (a.some((x) => x.includes('t')) && e.proto === 'tcp') || (a.some((x) => x.includes('u')) && e.proto === 'udp') || !a.some((x) => /[tu]/.test(x)))
        const comP = a.some((x) => x.includes('p')) && ehRoot
        return ok(['Netid State  Recv-Q Send-Q  Local Address:Port  Peer Address:Port Process', ...l.map((e) => `${e.proto.padEnd(5)} ${(e.proto === 'tcp' ? 'LISTEN' : 'UNCONN').padEnd(6)} 0      ${e.proto === 'tcp' ? 4096 : 0}`.padEnd(30) + `${(e.addr + ':' + e.porta).padStart(20)}  ${(e.addr.includes(':') ? '[::]:*' : '0.0.0.0:*').padStart(17)} ${comP ? `users:(("${e.processo}",pid=${700 + e.porta % 300},fd=6))` : ''}`)].join('\n') + (a.some((x) => x.includes('p')) && !ehRoot ? '\n(sem sudo, a coluna Process só mostra os seus processos)' : ''))
      }
      case 'curl': {
        const url = naoOp[0] ?? ''
        const m = url.match(/^(https?):\/\/([^/:]+)(?::(\d+))?/)
        if (!m) return falha(`curl: (3) URL using bad/illegal format or missing URL`, 3)
        const porta = Number(m[3] ?? (m[1] === 'https' ? 443 : 80))
        const ip = this.resolver(m[2])
        if (ip === 'timeout' || !ip) return falha(`curl: (6) Could not resolve host: ${m[2]}`, 6)
        const local = ip.startsWith('127.') || this.ifaces.some((f) => f.ip?.split('/')[0] === ip)
        const aberto = local ? this.escutando.some((e) => e.proto === 'tcp' && e.porta === porta && (e.addr === '0.0.0.0' || e.addr === '*' || e.addr === ip || (ip.startsWith('127.') && e.addr.startsWith('127.')))) : this.alcanca(ip) && (this.mundo[ip]?.portas ?? []).includes(porta)
        if (!local && !this.alcanca(ip)) return falha(`curl: (28) Failed to connect to ${m[2]} port ${porta} after 10001 ms: Timeout was reached`, 28)
        if (!aberto) return falha(`curl: (7) Failed to connect to ${m[2]} port ${porta} after 0 ms: Couldn't connect to server`, 7)
        return ok(a.includes('-I') ? `HTTP/1.1 200 OK\nServer: nginx\nContent-Type: text/html` : '<!doctype html><title>ok</title>')
      }
      case 'nc': {
        const [host, porta] = naoOp
        const ip = this.resolver(host)
        if (!ip || ip === 'timeout') return falha(`nc: getaddrinfo for host "${host}" port ${porta}: Name or service not known`)
        const t = ip.startsWith('127.') ? this.tuneis[Number(porta)] : undefined
        if (t && !t.ok) return falha(`channel 2: open failed: connect failed: Connection refused\nConnection to ${host} (${ip}) ${porta} port [tcp/*] succeeded!`)
        if (this.mundo[ip]?.filtradas?.includes(Number(porta))) return falha(`nc: connect to ${host} (${ip}) port ${porta} (tcp) timed out: Operation now in progress`)
        const aberto = this.alcanca(ip) && ((this.mundo[ip]?.portas ?? []).includes(Number(porta)) || (ip.startsWith('127.') && this.escutando.some((e) => e.porta === Number(porta))))
        return aberto ? { out: '', err: `Connection to ${host} (${ip}) ${porta} port [tcp/*] succeeded!\n`, cod: 0 } : falha(this.alcanca(ip) ? `nc: connect to ${host} (${ip}) port ${porta} (tcp) failed: Connection refused` : `nc: connect to ${host} (${ip}) port ${porta} (tcp) timed out: Operation now in progress`)
      }
      case 'dig':
      case 'host':
      case 'nslookup': {
        const srv = a.find((x) => x.startsWith('@'))?.slice(1) ?? (cmd !== 'dig' ? naoOp[1] : undefined)
        const tipos = ['A', 'AAAA', 'MX', 'CNAME', 'TXT', 'NS']
        const tipo = (cmd === 'host' ? (a.includes('-t') ? a[a.indexOf('-t') + 1] : undefined) : naoOp.find((x) => tipos.includes(x.toUpperCase())))?.toUpperCase() ?? 'A'
        const nome = naoOp.find((x) => !x.startsWith('@') && !x.startsWith('+') && !tipos.includes(x.toUpperCase()) && x !== srv) ?? ''
        const r = this.consultar(nome, tipo, srv)
        if (cmd === 'host') {
          if (!r.ok) return falha(r.erro === 'timeout' ? `;; connection timed out; no servers could be reached` : `Host ${nome} not found: 3(NXDOMAIN)`)
          return ok(r.regs.map((x) => (x.tipo === 'A' ? `${x.nome} has address ${x.v}` : x.tipo === 'CNAME' ? `${x.nome} is an alias for ${x.v}` : x.tipo === 'MX' ? `${x.nome} mail is handled by ${x.v}` : `${x.nome} descriptive text ${x.v}`)).join('\n'))
        }
        if (a.includes('+short')) return r.ok ? ok(r.regs.map((x) => x.v).join('\n')) : r.erro === 'timeout' ? falha(';; communications error to ' + r.srv + '#53: timed out\n;; no servers could be reached') : ok('')
        if (!r.ok && r.erro === 'timeout') return falha(`;; communications error to ${r.srv}#53: timed out\n;; communications error to ${r.srv}#53: timed out\n\n; <<>> DiG 9.18.28 <<>> ${nome}\n;; global options: +cmd\n;; no servers could be reached`, 9)
        return ok([`; <<>> DiG 9.18.28 <<>> ${a.join(' ')}`, `;; ->>HEADER<<- opcode: QUERY, status: ${r.ok ? 'NOERROR' : 'NXDOMAIN'}, id: 41877`, '', ';; QUESTION SECTION:', `;${nome}.\t\t\tIN\t${tipo}`, ...(r.ok && r.regs.length ? ['', ';; ANSWER SECTION:', ...r.regs.map((x) => `${x.nome}.\t\t${x.ttl}\tIN\t${x.tipo}\t${x.v}`)] : []), '', `;; Query time: ${this.mundo[r.srv]?.ms ? Math.round(this.mundo[r.srv].ms! * 2) : 0} msec`, `;; SERVER: ${r.srv}#53(${r.srv}) (UDP)`].join('\n'))
      }
      case 'getent': {
        if (naoOp[0] === 'hosts') { const ip = this.resolver(naoOp[1]); return ip && ip !== 'timeout' ? ok(`${ip.padEnd(15)} ${naoOp[1]}`) : { out: '', err: '', cod: 2 } }
        break
      }
      case 'resolvectl': return ok(`Global\n       Protocols: +LLMNR -mDNS -DNSOverTLS DNSSEC=no/unsupported\nresolv.conf mode: uplink\n\nLink 2 (${this.ifaces[1]?.nome})\n    Current Scopes: DNS\nCurrent DNS Server: ${this.nameservers()[0] ?? ''}\n       DNS Servers: ${this.nameservers().join(' ')}`)
      case 'hostnamectl': {
        if (naoOp[0] === 'set-hostname') { if (!ehRoot) return falha('Could not set static hostname: Access denied'); this.host = naoOp[1]; this.colocar('/etc/hostname', { t: 'f', c: naoOp[1] + '\n', dono: 'root', modo: 0o644 }); return ok('') }
        return ok(` Static hostname: ${this.host}\n       Icon name: computer-vm\n Operating System: ${this.familia === 'debian' ? 'Debian GNU/Linux 12 (bookworm)' : 'Rocky Linux 9.5 (Blue Onyx)'}\n          Kernel: Linux 6.1.0-28-amd64`)
      }
      case 'dhclient': {
        if (!ehRoot) return falha('dhclient: must be root')
        const dev = naoOp[0] ?? this.ifaces[1]?.nome
        const f = this.ifaces.find((x) => x.nome === dev)
        if (!f) return falha(`Cannot find device "${dev}"`)
        if (a.includes('-r')) { const antes = f.ip?.split('/')[0] ?? '…'; f.ip = undefined; return ok(`Killed old client process\nDHCPRELEASE of ${antes} on ${dev} to ${this.dhcp?.servidor ?? '…'} port 67`) }
        if (!this.dhcp) { f.ip = `169.254.${(f.mac.length * 7) % 255}.${(f.mac.length * 13) % 255}/16`; return ok(`DHCPDISCOVER on ${dev} to 255.255.255.255 port 67 interval 3\nDHCPDISCOVER on ${dev} to 255.255.255.255 port 67 interval 8\nDHCPDISCOVER on ${dev} to 255.255.255.255 port 67 interval 14\nNo DHCPOFFERS received.\nNo working leases in persistent database - sleeping.`) }
        const d = this.dhcp
        f.ip = d.oferece
        this.gw = d.gw
        this.mundo[d.gw] ??= { nome: 'gateway', ms: 0.4 }
        this.colocar('/etc/resolv.conf', { t: 'f', c: d.dns.map((x) => `nameserver ${x}`).join('\n') + '\n', dono: 'root', modo: 0o644 })
        this.colocar(`/var/lib/dhcp/dhclient.${dev}.leases`, { t: 'f', c: `lease {\n  interface "${dev}";\n  fixed-address ${d.oferece.split('/')[0]};\n  option subnet-mask 255.255.255.0;\n  option routers ${d.gw};\n  option domain-name-servers ${d.dns.join(',')};\n  option dhcp-lease-time ${d.lease};\n  option dhcp-server-identifier ${d.servidor};\n  renew 6 2026/12/12 ${String(9 + Math.floor(d.lease / 7200)).padStart(2, '0')}:20:00;\n  expire 6 2026/12/12 ${String(9 + Math.floor(d.lease / 3600)).padStart(2, '0')}:20:00;\n}\n`, dono: 'root', modo: 0o644 })
        return ok(`DHCPDISCOVER on ${dev} to 255.255.255.255 port 67 interval 3\nDHCPOFFER of ${d.oferece.split('/')[0]} from ${d.servidor}\nDHCPREQUEST for ${d.oferece.split('/')[0]} on ${dev} to 255.255.255.255 port 67\nDHCPACK of ${d.oferece.split('/')[0]} from ${d.servidor}\nbound to ${d.oferece.split('/')[0]} -- renewal in ${Math.round(d.lease / 2)} seconds.`)
      }
      case 'nmcli': {
        const [obj, acao, ...resto] = naoOp
        const c = (nome: string) => this.conexoes.find((x) => x.nome === nome)
        if (obj === 'device' || obj === 'dev' || obj === 'd') return ok(['DEVICE  TYPE      STATE                   CONNECTION', ...this.ifaces.filter((f) => f.nome !== 'lo').map((f) => `${f.nome.padEnd(7)} ethernet  ${(f.ip ? 'connected' : 'disconnected').padEnd(23)} ${this.conexoes.find((x) => x.dispositivo === f.nome)?.nome ?? '--'}`), 'lo      loopback  connected (externally)  lo'].join('\n'))
        if ((obj === 'con' || obj === 'connection' || obj === 'c') && (!acao || acao === 'show')) {
          if (resto[0]) { const x = c(resto.join(' ')); return x ? ok(`connection.id:                          ${x.nome}\nconnection.interface-name:              ${x.dispositivo}\nipv4.method:                            ${x.metodo}\nipv4.dns:                               ${(x.dns ?? []).join(',') || '--'}\nipv4.addresses:                         ${x.metodo === 'manual' ? x.ip : '--'}\nipv4.gateway:                           ${x.metodo === 'manual' ? x.gw : '--'}`) : falha(`Error: ${resto.join(' ')} - no such connection profile.`, 10) }
          return ok(['NAME     UUID                                  TYPE      DEVICE', ...this.conexoes.map((x) => `${x.nome.padEnd(8)} 5fb06bd0-0bb0-7ffb-45f1-d6edd65f3e03  ethernet  ${x.dispositivo}`)].join('\n'))
        }
        if ((obj === 'con' || obj === 'connection' || obj === 'c') && (acao === 'mod' || acao === 'modify')) {
          if (!ehRoot) return falha('Error: Failed to modify connection: Insufficient privileges', 1)
          const nome = resto[0]
          const x = c(nome)
          if (!x) return falha(`Error: unknown connection '${nome}'.`, 10)
          const pares = a.slice(a.indexOf(nome) + 1)
          for (let i = 0; i < pares.length; i += 2) {
            const [k, v] = [pares[i], pares[i + 1]]
            if (k === 'ipv4.method') x.metodo = v === 'manual' ? 'manual' : 'auto'
            if (k === 'ipv4.addresses') x.ip = v
            if (k === 'ipv4.gateway') x.gw = v
            if (k === 'ipv4.dns') x.dns = v.split(/[ ,]+/)
          }
          return ok('')
        }
        if ((obj === 'con' || obj === 'connection' || obj === 'c') && acao === 'up') {
          if (!ehRoot) return falha('Error: Connection activation failed: Not authorized to control networking.', 4)
          const x = c(resto[0])
          if (!x) return falha(`Error: unknown connection '${resto[0]}'.`, 10)
          const f = this.ifaces.find((i) => i.nome === x.dispositivo)!
          if (x.metodo === 'manual') {
            if (!x.ip) return falha("Error: Connection activation failed: ipv4.addresses: this property cannot be empty for 'method=manual'", 4)
            f.ip = x.ip
            this.gw = x.gw
            if (x.dns?.length) this.colocar('/etc/resolv.conf', { t: 'f', c: '# Generated by NetworkManager\n' + x.dns.map((d) => `nameserver ${d}`).join('\n') + '\n', dono: 'root', modo: 0o644 })
          } else if (this.dhcp) { f.ip = this.dhcp.oferece; this.gw = this.dhcp.gw }
          return ok(`Connection successfully activated (D-Bus active path: /org/freedesktop/NetworkManager/ActiveConnection/${3 + this.conexoes.indexOf(x)})`)
        }
        return falha(`Error: argument '${obj}' not understood. Try passing --help instead.`, 2)
      }
      case 'date': {
        if (!this.clock || naoOp.some((x) => x.startsWith('+'))) break
        return ok(this.dataTexto(a.includes('-u')))
      }
      case 'timedatectl': {
        if (!this.clock) break
        const r = this.clock
        const acao = naoOp[0] ?? 'status'
        if (acao === 'status') {
          const h = FUSOS[r.fuso] ?? 0
          return ok([`               Local time: ${this.dataTexto(false, 'timedatectl')}`, `           Universal time: ${this.dataTexto(true, 'timedatectl')}`, `                 RTC time: ${this.dataTexto(true, 'timedatectl').replace(/ UTC$/, '')}`, `                Time zone: ${r.fuso} (${abrevFuso(h)}, ${h < 0 ? '-' : '+'}${p2(Math.abs(h))}00)`, `System clock synchronized: ${this.sincronizado() ? 'yes' : 'no'}`, `              NTP service: ${this.servicos[this.chrony()]?.ativo ? 'active' : 'inactive'}`, '          RTC in local TZ: no'].join('\n'))
        }
        if (acao === 'list-timezones') return ok(Object.keys(FUSOS).concat(['America/Belem', 'America/Recife', 'America/Bahia', 'America/Cuiaba', 'America/Porto_Velho', 'Europe/London', 'Asia/Tokyo']).sort().join('\n'))
        if (!ehRoot) return falha(`Failed to ${acao === 'set-ntp' ? 'set ntp' : 'set time zone'}: Access denied`)
        if (acao === 'set-timezone') {
          const z = naoOp[1]
          if (!(z in FUSOS) && !['America/Belem', 'America/Recife', 'America/Bahia', 'America/Cuiaba', 'America/Porto_Velho', 'Europe/London', 'Asia/Tokyo'].includes(z)) return falha(`Failed to set time zone: Invalid or not installed time zone '${z ?? ''}'`)
          FUSOS[z] ??= z === 'America/Cuiaba' || z === 'America/Porto_Velho' ? -4 : z === 'Asia/Tokyo' ? 9 : z === 'Europe/London' ? 0 : -3
          r.fuso = z
          if (this.familia === 'debian') this.colocar('/etc/timezone', { t: 'f', c: z + '\n', dono: 'root', modo: 0o644 })
          return ok('')
        }
        if (acao === 'set-ntp') {
          const liga = ['true', 'yes', '1', 'on'].includes(naoOp[1])
          const s = this.servicos[this.chrony()]
          s.ativo = liga
          s.habilitado = liga
          if (liga) this.sincronizarNtp()
          return ok('')
        }
        break
      }
      case 'chronyc': {
        if (!this.clock) break
        if (!this.servicos[this.chrony()]?.ativo) return falha('506 Cannot talk to daemon')
        const acao = naoOp[0] ?? 'tracking'
        const fs = this.fontesNtp()
        const sel = fs.find((f) => f.ok)
        if (acao === 'tracking') {
          if (!sel) return ok(['Reference ID    : 00000000 ()', 'Stratum         : 0', 'Ref time (UTC)  : Thu Jan 01 00:00:00 1970', 'System time     : 0.000000000 seconds fast of NTP time', 'Last offset     : +0.000000000 seconds', 'RMS offset      : 0.000000000 seconds', 'Frequency       : 0.000 ppm slow', 'Residual freq   : +0.000 ppm', 'Skew            : 0.000 ppm', 'Root delay      : 1.000000000 seconds', 'Root dispersion : 1.000000000 seconds', 'Update interval : 0.0 seconds', 'Leap status     : Not synchronised'].join('\n'))
          const hex = sel.ip!.split('.').map((o) => Number(o).toString(16).padStart(2, '0').toUpperCase()).join('')
          return ok([`Reference ID    : ${hex} (${sel.nome})`, 'Stratum         : 3', `Ref time (UTC)  : Sat Dec 12 12:20:17 2026`, 'System time     : 0.000012417 seconds fast of NTP time', 'Last offset     : +0.000008211 seconds', 'RMS offset      : 0.000021604 seconds', 'Frequency       : 4.112 ppm slow', 'Residual freq   : +0.001 ppm', 'Skew            : 0.032 ppm', 'Root delay      : 0.001234 seconds', 'Root dispersion : 0.000421 seconds', 'Update interval : 64.2 seconds', 'Leap status     : Normal'].join('\n'))
        }
        if (acao === 'sources') {
          return ok(['MS Name/IP address         Stratum Poll Reach LastRx Last sample', '===============================================================================', ...fs.map((f, i) => (f.ok ? `^${f === sel ? '*' : '+'} ${f.nome.padEnd(27)} 2   6   377    ${String(14 + i * 9).padStart(2)}   +12us[  +15us] +/-  ${1 + i}ms` : `^? ${(f.ip ?? f.nome).padEnd(27)} 0   6     0     -     +0ns[   +0ns] +/-    0ns`))].join('\n'))
        }
        if (acao === 'makestep') { if (!ehRoot) return falha('501 Not authorised'); this.sincronizarNtp(); return ok('200 OK') }
        if (acao === 'activity') return ok(`200 OK\n${fs.filter((f) => f.ok).length} sources online\n0 sources offline\n0 sources doing burst (return to online)\n0 sources doing burst (return to offline)\n${fs.filter((f) => !f.ok).length} sources with unknown address`)
        break
      }
      case 'systemctl': {
        const acaoS = naoOp[0]
        const nomeS = (naoOp[1] ?? '').replace(/\.service$/, '')
        const unitSsh = this.familia === 'debian' ? 'ssh' : 'sshd'
        if ((nomeS === unitSsh || nomeS === 'ssh' || nomeS === 'sshd') && ['restart', 'reload'].includes(acaoS) && ehRoot && this.ler('/etc/ssh/sshd_config') !== undefined) {
          const erro = this.validarSshd()
          if (erro) {
            this.registrarJ(unitSsh, 3, erro.split('\n')[0])
            if (acaoS === 'restart') { this.servicos[unitSsh].ativo = false; this.registrarJ(unitSsh, 3, `${unitSsh}.service: Control process exited, code=exited, status=255/EXCEPTION`) }
            return falha(`Job for ${unitSsh}.service failed because the control process exited with error code.\nSee "systemctl status ${unitSsh}.service" and "journalctl -xeu ${unitSsh}.service" for details.`)
          }
        }
        const r = super.comando(args, entrada)
        if (this.clock && nomeS === this.chrony() && ['start', 'restart', 'enable'].includes(acaoS) && r.cod === 0) this.sincronizarNtp()
        if (this.fw && nomeS === this.fw.tipo && ['stop', 'disable'].includes(acaoS) && r.cod === 0 && a.includes('--now') || (this.fw && nomeS === this.fw.tipo && acaoS === 'stop' && r.cod === 0)) this.fw.ativo = false
        return r
      }
      case 'ssh-keygen': {
        const { op, flags } = this.opcoesSsh(a, ['t', 'f', 'N', 'C', 'b'])
        if (flags.has('l')) { const c = this.ler(op.f ?? ''); return c === undefined ? falha(`${op.f}: No such file or directory`) : ok(`256 SHA256:Xk3vQ9mT1pHf7aLr2wYc8NbE5uJdZo0sKiG4qVhR6eA ${c.trim().split(' ')[2] ?? ''} (ED25519)`) }
        const tipo = op.t ?? 'rsa'
        const arq = this.abs((op.f ?? `~/.ssh/id_${tipo}`).replace(/^~/, this.vars.HOME))
        if (this.ler(arq) !== undefined) return falha(`${arq} already exists.\nOverwrite (y/n)? n`)
        const dir = arq.slice(0, arq.lastIndexOf('/'))
        if (!this.no(dir)) this.colocar(dir, { t: 'd', f: {}, dono: this.user, modo: 0o700 })
        const comentario = op.C ?? `${this.user}@${this.host}`
        const pub = `ssh-${tipo === 'rsa' ? 'rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQC7vbqajDhA' : 'ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOk8mZ2pL3r9wQx1'}${this.user.length}h4Tq ${comentario}`
        this.colocar(arq, { t: 'f', c: `-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW\n-----END OPENSSH PRIVATE KEY-----\n`, dono: this.user, modo: 0o600 })
        this.colocar(arq + '.pub', { t: 'f', c: pub + '\n', dono: this.user, modo: 0o644 })
        const bits = tipo === 'rsa' ? 'RSA 3072' : 'ED25519 256'
        return ok([`Generating public/private ${tipo} key pair.`, `Enter passphrase (empty for no passphrase): `, 'Enter same passphrase again: ', `Your identification has been saved in ${arq}`, `Your public key has been saved in ${arq}.pub`, 'The key fingerprint is:', `SHA256:Xk3vQ9mT1pHf7aLr2wYc8NbE5uJdZo0sKiG4qVhR6eA ${comentario}`, "The key's randomart image is:", `+--[${bits}]--+`.padEnd(19, '-').replace(/-+\+$/, (m) => m), '|      .o+=*o.    |', '|     . oB*.o     |', '|      o=+B. .    |', '|     . oE.+.     |', '|      . S=o.     |', '|       o.oo+ .   |', '|      . o.=.+    |', '|       . =oo.    |', '|        o+=.     |', '+----[SHA256]-----+'].join('\n'))
      }
      case 'ssh-copy-id': {
        const { op, resto } = this.opcoesSsh(a, ['i', 'p'])
        const alvo = this.alvoSsh(resto[0] ?? '', { p: op.p })
        const pubArq = op.i ? this.abs(op.i.replace(/^~/, this.vars.HOME).replace(/(\.pub)?$/, '.pub')) : (this.chavePadrao() ? this.chavePadrao() + '.pub' : undefined)
        if (!pubArq || this.ler(pubArq) === undefined) return falha('/usr/bin/ssh-copy-id: ERROR: No identities found')
        const c = this.conectarSsh(alvo, false)
        if ('erro' in c) return falha(`/usr/bin/ssh-copy-id: ERROR: ${c.erro}`)
        const cab = `/usr/bin/ssh-copy-id: INFO: Source of key(s) to be installed: "${pubArq}"\n/usr/bin/ssh-copy-id: INFO: attempting to log in with the new key(s), to filter out any that are already installed`
        if (this.autorizadas.has(`${alvo.user}@${c.ip}`)) return ok(`${cab}\n\n/usr/bin/ssh-copy-id: WARNING: All keys were skipped because they already exist on the remote system.\n\t\t(if you think this is a mistake, you may want to use -f option)`)
        if (!c.m.ssh!.senha || !c.m.ssh!.usuarios.includes(alvo.user)) return falha(`${cab}\n/usr/bin/ssh-copy-id: INFO: 1 key(s) remain to be installed -- if you are prompted now it is to install the new keys\n${alvo.user}@${alvo.host}: Permission denied (publickey).`)
        this.autorizadas.add(`${alvo.user}@${c.ip}`)
        return ok(`${cab}\n/usr/bin/ssh-copy-id: INFO: 1 key(s) remain to be installed -- if you are prompted now it is to install the new keys\n${alvo.user}@${alvo.host}'s password: \n\nNumber of key(s) added: 1\n\nNow try logging into the machine, with:   "ssh '${alvo.user}@${alvo.host}'"\nand check to make sure that only the key(s) you wanted were added.`)
      }
      case 'ssh': {
        const { op, flags, resto } = this.opcoesSsh(a, ['p', 'i', 'l', 'L', 'R', 'D', 'J', 'o', 'F', 'W'])
        if (!resto[0]) return falha('usage: ssh [-46AaCfGgKkMNnqsTtVvXxYy] [-B bind_interface] [-b bind_address]\n           [-c cipher_spec] [-D [bind_address:]port] [-E log_file]\n           [-L address] [-l login_name] [-p port] [-R address] destination [command [argument ...]]', 255)
        const alvo = this.alvoSsh(resto[0], op)
        const debug = flags.has('v') ? [`debug1: OpenSSH_9.2p1 Debian-2+deb12u3, OpenSSL 3.0.15 3 Sep 2024`, ...(alvo.temCfg ? [`debug1: Reading configuration data ${this.vars.HOME}/.ssh/config`, `debug1: ${this.vars.HOME}/.ssh/config line 1: Applying options for ${alvo.alias}`] : []), ...(alvo.jump ? [`debug1: Setting implicit ProxyCommand from ProxyJump: ssh -W '[%h]:%p' ${alvo.jump}`] : []), `debug1: Connecting to ${alvo.host} port ${alvo.porta}.`] : []
        const c = this.conectarSsh(alvo)
        if ('erro' in c) {
          const extra = flags.has('v') && /Permission denied/.test(c.erro) ? ['debug1: Connection established.', `debug1: Authenticating to ${alvo.host}:${alvo.porta} as '${alvo.user}'`, ...(alvo.chave ?? this.chavePadrao() ? [`debug1: Offering public key: ${alvo.chave ?? this.chavePadrao()} ED25519 SHA256:Xk3vQ9mT1pHf7aLr2wYc8NbE5uJdZo0sKiG4qVhR6eA`] : [`debug1: Will attempt key: ${this.vars.HOME}/.ssh/id_rsa`, `debug1: Will attempt key: ${this.vars.HOME}/.ssh/id_ed25519`]), 'debug1: Authentications that can continue: publickey' + (this.mundo[this.resolver(alvo.host) as string]?.ssh?.senha ? ',password' : ''), 'debug1: No more authentication methods to try.'] : []
          return falha([...debug, ...extra, c.erro].join('\n'), 255)
        }
        const dbgOk = flags.has('v') ? [...debug, 'debug1: Connection established.', `debug1: Authenticating to ${alvo.host}:${alvo.porta} as '${alvo.user}'`, `debug1: Offering public key: ${alvo.chave ?? this.chavePadrao()} ED25519 SHA256:Xk3vQ9mT1pHf7aLr2wYc8NbE5uJdZo0sKiG4qVhR6eA`, 'debug1: Server accepts key: ' + (alvo.chave ?? this.chavePadrao()), `Authenticated to ${alvo.host} ([${c.ip}]:${alvo.porta}) using "publickey".`].join('\n') + '\n' : ''
        const tun: string[] = []
        for (const [L, spec] of [['L', op.L], ['D', op.D]] as const) {
          if (!spec) continue
          const ps = spec.split(':')
          const lport = Number(L === 'D' ? ps[ps.length - 1] : ps.length === 4 ? ps[1] : ps[0])
          if (this.escutando.some((e) => e.porta === lport && e.proto === 'tcp')) return falha(`bind [127.0.0.1]:${lport}: Address already in use\nchannel_setup_fwd_listener_tcpip: cannot listen to port: ${lport}\nCould not request local forwarding.`, 255)
          this.escutando.push({ proto: 'tcp', addr: '127.0.0.1', porta: lport, processo: 'ssh' })
          if (L === 'L') {
            const destHost = ps.length === 4 ? ps[2] : ps[1]
            const dport = Number(ps.length === 4 ? ps[3] : ps[2])
            const dip = /^(localhost|127\.)/.test(destHost) ? c.ip : (this.resolver(destHost) as string)
            this.tuneis[lport] = { ip: dip, porta: dport, ok: !!dip && (this.mundo[dip]?.portas ?? []).includes(dport) }
            tun.push(`127.0.0.1:${lport} → (por ${alvo.alias}) → ${destHost}:${dport}`)
          } else { this.tuneis[lport] = { porta: 0, ok: true }; tun.push(`proxy SOCKS em 127.0.0.1:${lport}, saindo por ${alvo.alias}`) }
        }
        if (op.R) tun.push(`porta ${op.R.split(':')[0]} lá em ${alvo.alias} → ${op.R.split(':').slice(1).join(':')} aqui`)
        if (flags.has('N')) return { out: flags.has('f') ? '' : `(túnel aberto: ${tun.join('; ')}. Num terminal de verdade o comando fica parado aqui até o Ctrl+C; com -f ele vai para o fundo.)\n`, err: dbgOk, cod: 0 }
        const cmdR = resto.slice(1).join(' ')
        const nomeR = c.m.nome ?? alvo.host
        if (!cmdR) return { out: `Linux ${nomeR} 6.1.0-28-amd64 #1 SMP PREEMPT_DYNAMIC Debian 6.1.119-1 x86_64\n\nLast login: Sat Dec 12 08:41:07 2026 from ${this.ifaces.find((f) => f.nome !== 'lo' && f.ip)?.ip?.split('/')[0] ?? '10.0.2.15'}\n(sessão remota simulada: para rodar algo lá, use  ssh ${resto[0]} comando)\n`, err: dbgOk, cod: 0 }
        const arqs = { ...(c.m.arquivos ?? {}), ...(this.remotos[c.ip] ?? {}) }
        const [rc, ...ra] = cmdR.split(/\s+/)
        let saida = ''
        if (rc === 'hostname') saida = nomeR
        else if (rc === 'whoami') saida = alvo.user
        else if (rc === 'uptime') saida = ' 09:20:41 up 12 days,  3:02,  1 user,  load average: 0.08, 0.05, 0.01'
        else if (rc === 'ls') { const d = (ra.find((x) => !x.startsWith('-')) ?? `/home/${alvo.user}`).replace(/\/$/, ''); saida = Object.keys(arqs).filter((k) => k.slice(0, k.lastIndexOf('/')) === d).map((k) => k.slice(k.lastIndexOf('/') + 1)).join('\n') }
        else if (rc === 'cat') saida = arqs[ra[0]] ?? ''
        else if (rc === 'tail' || rc === 'head') { const f = ra.filter((x) => !x.startsWith('-') && !/^\d+$/.test(x))[0]; const n = Number(ra[ra.indexOf('-n') + 1]) || Number((ra.find((x) => /^-\d+$/.test(x)) ?? '-10').slice(1)); const ls = (arqs[f] ?? '').replace(/\n$/, '').split('\n'); saida = (rc === 'tail' ? ls.slice(-n) : ls.slice(0, n)).join('\n') }
        else if (rc === 'grep') { const [padrao, f] = ra.filter((x) => !x.startsWith('-')).map((x) => x.replace(/^['"]|['"]$/g, '')); saida = (arqs[f] ?? '').split('\n').filter((l) => l.includes(padrao)).join('\n') }
        else if (rc === 'df') saida = 'Filesystem      Size  Used Avail Use% Mounted on\n/dev/sda1        40G   12G   26G  32% /'
        return { out: saida ? saida + '\n' : '', err: dbgOk, cod: 0 }
      }
      case 'scp': {
        const { op, resto } = this.opcoesSsh(a, ['P', 'i', 'J'])
        const [orig, dest] = resto
        if (!orig || !dest) return falha('usage: scp [-346ABCOpqRrsTv] [-c cipher] [-D sftp_server_path] [-F ssh_config] [-i identity_file] [-J destination] [-l limit] [-o ssh_option] [-P port] [-S program] [-X sftp_option] source ... target', 1)
        const remoto = (x: string) => /^[^/]*:/.test(x)
        const r = remoto(dest) ? dest : orig
        const [hp, caminhoR] = [r.slice(0, r.indexOf(':')), r.slice(r.indexOf(':') + 1)]
        const alvo = this.alvoSsh(hp, { p: op.P, i: op.i, J: op.J })
        const c = this.conectarSsh(alvo)
        if ('erro' in c) return falha(c.erro, 255)
        if (remoto(dest)) {
          const conteudo = this.ler(orig)
          if (conteudo === undefined) return falha(`scp: stat local "${orig}": No such file or directory`)
          const nome = orig.slice(orig.lastIndexOf('/') + 1)
          const alvoArq = !caminhoR ? `/home/${alvo.user}/${nome}` : caminhoR.endsWith('/') ? caminhoR + nome : caminhoR
          ;(this.remotos[c.ip] ??= {})[alvoArq.replace(/^~/, `/home/${alvo.user}`)] = conteudo
          const tam = conteudo.length
          return ok(`${nome.padEnd(46)}100% ${String(tam).padStart(5)}    ${(tam / 1024 / 0.9).toFixed(1)}KB/s   00:00`)
        }
        const arqs = { ...(c.m.arquivos ?? {}), ...(this.remotos[c.ip] ?? {}) }
        const conteudo = arqs[caminhoR]
        if (conteudo === undefined) return falha(`scp: ${caminhoR}: No such file or directory`)
        const nome = caminhoR.slice(caminhoR.lastIndexOf('/') + 1)
        const local = this.no(this.abs(dest))?.t === 'd' ? `${this.abs(dest)}/${nome}` : this.abs(dest)
        this.escrever(local, conteudo)
        return ok(`${nome.padEnd(46)}100% ${String(conteudo.length).padStart(5)}    ${(conteudo.length / 1024 / 0.9).toFixed(1)}KB/s   00:00`)
      }
      case 'sshd': {
        if (this.ler('/etc/ssh/sshd_config') === undefined) break
        if (!ehRoot) return falha('sshd: no hostkeys available -- exiting.')
        if (a.includes('-t')) { const e = this.validarSshd(); return e ? falha(e, 255) : ok('') }
        if (a.includes('-T')) { const e = this.validarSshd(); if (e) return falha(e, 255); return ok(Object.entries(this.sshdEfetivo()).map(([k, v]) => `${k} ${v}`).join('\n')) }
        break
      }
      case 'ufw': if (this.fw?.tipo === 'ufw') return this.ufw(a, ehRoot); break
      case 'firewall-cmd': if (this.fw?.tipo === 'firewalld') return this.firewallCmd(a, ehRoot); break
      case 'nft': {
        if (!this.fw) break
        if (!ehRoot) return falha('Operation not permitted (you must be root)')
        if (naoOp[0] === 'list' && naoOp[1] === 'ruleset') return ok(this.nft())
        break
      }
    }
    return super.comando(args, entrada)
  }
}
