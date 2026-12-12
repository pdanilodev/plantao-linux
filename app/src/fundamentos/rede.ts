import { ShellSistema, type OpcoesSistema } from './sistema'

/**
 * Um servidor numa rede: endereços, rotas, um "mundo" de máquinas alcançáveis,
 * DNS de verdade (com /etc/hosts e /etc/resolv.conf valendo), portas escutando,
 * DHCP e o NetworkManager. As respostas saem do estado: errar o gateway derruba
 * o ping para fora; apontar o resolv.conf para um DNS morto derruba os nomes.
 */

export interface Maquina { nome?: string; portas?: number[]; ms?: number; dns?: boolean; caminho?: string[] }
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
}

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
    return !!this.mundo[ip]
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
    }
    return super.comando(args, entrada)
  }
}
