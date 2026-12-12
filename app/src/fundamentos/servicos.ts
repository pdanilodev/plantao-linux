import { ShellAuto, type OpcoesAuto } from './automacao'
import { naRede } from './rede'
import type { No } from './shell'

/**
 * Os serviços de rede do módulo 9, cada um com o seu jeito de quebrar: nginx com
 * nginx -t e virtual hosts; NFS com root_squash; Samba com testparm e smbclient;
 * Postfix com fila e relayhost; LDAP com ldapsearch e SSSD; rsyslog encaminhando
 * para um servidor central; Squid com ACLs em ordem; SFTP com chroot; podman.
 */

type R = { out: string; err: string; cod: number }

export interface EntradaLdap { dn: string; attrs: Record<string, string | string[]> }
export interface Exportacao { clientes: string; opcoes: string; arquivos: Record<string, { c?: string; dono?: string; dir?: boolean; modo?: number }> }
export interface Mensagem { id: string; tam: number; de: string; para: string; dominio: string; mx?: string }
export interface Container { id: string; nome: string; imagem: string; portas: [number, number][]; volumes: [string, string][]; ativo: boolean; logs: string[]; camada: Record<string, string> }

export interface OpcoesServicos extends OpcoesAuto {
  nginx?: boolean
  /** Aplicações atrás do proxy reverso: porta → serviço do systemd que a abre, e a resposta. */
  apps?: Record<number, { servico: string; resposta: string }>
  nfs?: Record<string, Record<string, Exportacao>>
  samba?: { usuarios?: string[] }
  postfix?: { fila: Mensagem[]; relay?: string }
  ldap?: { uri: string; base: string; entradas: EntradaLdap[]; sssdAtivo?: boolean }
  rsyslog?: boolean
  squid?: boolean
  podman?: boolean
}

// ---------- syslog: facility.severidade ----------

export const SEVERIDADES = ['emerg', 'alert', 'crit', 'err', 'warning', 'notice', 'info', 'debug']
export const FACILIDADES = ['kern', 'user', 'mail', 'daemon', 'auth', 'syslog', 'lpr', 'news', 'uucp', 'cron', 'authpriv', 'ftp', 'local0', 'local1', 'local2', 'local3', 'local4', 'local5', 'local6', 'local7']

/** "auth,authpriv.*;mail.none" casa com esta mensagem? */
export function seletorCasa(seletor: string, fac: string, sev: string) {
  let casa = false
  for (const parte of seletor.split(';')) {
    const [fs, s] = parte.trim().split('.')
    if (!fs || s === undefined) continue
    const temFac = fs === '*' || fs.split(',').includes(fac)
    if (!temFac) continue
    if (s === 'none') { casa = false; continue }
    const ns = SEVERIDADES.indexOf(sev)
    if (s === '*') casa = true
    else if (s.startsWith('=')) casa = s.slice(1) === sev
    else if (s.startsWith('!')) casa = ns > SEVERIDADES.indexOf(s.slice(1))
    else casa = ns <= SEVERIDADES.indexOf(s === 'warn' ? 'warning' : s === 'error' ? 'err' : s)
  }
  return casa
}

export function casaFiltro(f: string, e: EntradaLdap): boolean {
  f = f.trim()
  if (f.startsWith('(') && f.endsWith(')')) f = f.slice(1, -1)
  const op = f[0]
  if (op === '&' || op === '|' || op === '!') {
    const partes: string[] = []
    let prof = 0, ini = -1
    for (let i = 1; i < f.length; i++) { if (f[i] === '(') { if (prof === 0) ini = i; prof++ } else if (f[i] === ')') { prof--; if (prof === 0) partes.push(f.slice(ini, i + 1)) } }
    if (op === '!') return !casaFiltro(partes[0] ?? '', e)
    return op === '&' ? partes.every((p) => casaFiltro(p, e)) : partes.some((p) => casaFiltro(p, e))
  }
  const m = f.match(/^([\w-]+)=(.*)$/)
  if (!m) return false
  const vals = ([] as string[]).concat(e.attrs[m[1]] ?? (m[1] === 'dn' ? e.dn : []))
  const re = new RegExp('^' + m[2].replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$', 'i')
  return vals.some((v) => re.test(v))
}


// ---------- nginx: leitura da configuração ----------

interface Local { prefixo: string; proxy?: string; root?: string; ret?: [number, string] }
interface Servidor { portas: number[]; nomes: string[]; padrao: boolean; root?: string; index: string[]; locais: Local[]; ret?: [number, string]; arquivo: string; accessLog?: string }

const DIRETIVAS_NGINX = ['user', 'worker_processes', 'pid', 'include', 'events', 'worker_connections', 'http', 'sendfile', 'tcp_nopush', 'types_hash_max_size', 'default_type', 'ssl_protocols', 'ssl_prefer_server_ciphers', 'access_log', 'error_log', 'gzip', 'server', 'listen', 'server_name', 'root', 'index', 'location', 'proxy_pass', 'proxy_set_header', 'proxy_read_timeout', 'try_files', 'return', 'rewrite', 'alias', 'autoindex', 'client_max_body_size', 'add_header', 'ssl_certificate', 'ssl_certificate_key', 'upstream', 'keepalive_timeout', 'allow', 'deny', 'expires', 'charset', 'error_page', 'modules', 'load_module', 'types', 'limit_req', 'limit_req_zone']

// ---------- squid ----------

interface Acl { nome: string; tipo: string; valores: string[] }
interface ConfSquid { acls: Record<string, Acl>; regras: { allow: boolean; acls: string[]; linha: number }[] }

// ---------- podman ----------

const REGISTRO: Record<string, { id: string; tam: string; mb: number; os: string }> = {
  'docker.io/library/nginx:1.27': { id: '4b2a6dd2e1f9', tam: '196 MB', mb: 196, os: 'PRETTY_NAME="Debian GNU/Linux 12 (bookworm)"\nNAME="Debian GNU/Linux"' },
  'docker.io/library/alpine:3.20': { id: '91ef0af61f39', tam: '8.1 MB', mb: 8.1, os: 'NAME="Alpine Linux"\nID=alpine' },
  'docker.io/library/postgres:16': { id: 'f23dc7cd74bd', tam: '445 MB', mb: 445, os: 'PRETTY_NAME="Debian GNU/Linux 12 (bookworm)"\nNAME="Debian GNU/Linux"' },
  'docker.io/library/httpd:2.4': { id: '7a0e1f2d33c1', tam: '152 MB', mb: 152, os: 'PRETTY_NAME="Debian GNU/Linux 12 (bookworm)"\nNAME="Debian GNU/Linux"' },
}
const nomeCompleto = (img: string) => {
  const [repo, tag] = img.includes(':') ? img.split(':') : [img, 'latest']
  const r = repo.includes('/') ? (repo.split('/').length === 2 && !repo.includes('.') ? `docker.io/${repo}` : repo) : `docker.io/library/${repo}`
  return `${r}:${tag}`
}

const DATA_LOG = '[12/Dec/2026:09:20:41 -0300]'

export class ShellServicos extends ShellAuto {
  nginxCarregado?: Servidor[]
  apps: NonNullable<OpcoesServicos['apps']>
  nfs: NonNullable<OpcoesServicos['nfs']>
  montagens: { origem: string; alvo: string; ip: string; squash: boolean; nos: Set<No> }[] = []
  sambaUsuarios: Set<string>
  sambaCarregado?: Record<string, Record<string, string>>
  fila: Mensagem[]
  ldap?: OpcoesServicos['ldap']
  rsyslogRegras: { seletor: string; alvo: string; tcp: boolean; porta: number }[] = []
  squidCarregado?: ConfSquid
  squidCache = new Set<string>()
  imagens: string[] = []
  containers: Container[] = []

  constructor(o: OpcoesServicos = {}) {
    super(o)
    const deb = this.familia === 'debian'
    this.apps = o.apps ?? {}
    for (const [porta, app] of Object.entries(this.apps)) {
      this.servicos[app.servico] ??= { descricao: `${app.servico} (aplicação)`, ativo: false, habilitado: true }
      if (this.servicos[app.servico].ativo) this.escutando.push({ proto: 'tcp', addr: '127.0.0.1', porta: Number(porta), processo: app.servico })
    }
    if (o.nginx) {
      this.servicos.nginx ??= { descricao: 'A high performance web server and a reverse proxy server', ativo: true, habilitado: true }
      if (!this.ler('/etc/nginx/nginx.conf')) this.colocar('/etc/nginx/nginx.conf', { t: 'f', c: `user ${deb ? 'www-data' : 'nginx'};\nworker_processes auto;\npid /run/nginx.pid;\n\nevents {\n\tworker_connections 768;\n}\n\nhttp {\n\tsendfile on;\n\tinclude /etc/nginx/mime.types;\n\tdefault_type application/octet-stream;\n\n\taccess_log /var/log/nginx/access.log;\n\terror_log /var/log/nginx/error.log;\n\n\tinclude /etc/nginx/conf.d/*.conf;\n${deb ? '\tinclude /etc/nginx/sites-enabled/*;\n' : ''}}\n`, dono: 'root', modo: 0o644 })
      if (!this.no('/etc/nginx/conf.d')) this.colocar('/etc/nginx/conf.d', { t: 'd', f: {}, dono: 'root', modo: 0o755 })
      if (deb) {
        if (!this.no('/etc/nginx/sites-available/default')) this.colocar('/etc/nginx/sites-available/default', { t: 'f', c: 'server {\n\tlisten 80 default_server;\n\troot /var/www/html;\n\tindex index.html;\n\tserver_name _;\n\n\tlocation / {\n\t\ttry_files $uri $uri/ =404;\n\t}\n}\n', dono: 'root', modo: 0o644 })
        if (!this.no('/etc/nginx/sites-enabled')) this.colocar('/etc/nginx/sites-enabled', { t: 'd', f: {}, dono: 'root', modo: 0o755 })
        if (!this.no('/etc/nginx/sites-enabled/default', false)) this.colocar('/etc/nginx/sites-enabled/default', { t: 'l', alvo: '/etc/nginx/sites-available/default' })
        if (!this.no('/var/www/html/index.html')) this.colocar('/var/www/html/index.html', { t: 'f', c: '<h1>Welcome to nginx!</h1>\n', dono: 'root', modo: 0o644 })
      }
      for (const f of ['access.log', 'error.log']) if (!this.no(`/var/log/nginx/${f}`)) this.colocar(`/var/log/nginx/${f}`, { t: 'f', c: '', dono: deb ? 'www-data' : 'root', modo: 0o640 })
      this.escutando.push({ proto: 'tcp', addr: '0.0.0.0', porta: 80, processo: 'nginx' })
      this.nginxCarregado = this.lerNginx().servidores
    }
    this.nfs = o.nfs ?? {}
    for (const ip of Object.keys(this.nfs)) { const m = (this.mundo[ip] ??= { nome: 'nfs', ms: 0.5 }); m.portas = [...new Set([...(m.portas ?? []), 2049, 111])] }
    this.sambaUsuarios = new Set(o.samba?.usuarios ?? [])
    if (o.samba) {
      this.servicos.smbd ??= { descricao: 'Samba SMB Daemon', ativo: true, habilitado: true }
      if (!this.ler('/etc/samba/smb.conf')) this.colocar('/etc/samba/smb.conf', { t: 'f', c: '[global]\n   workgroup = ACME\n   server string = %h (Samba)\n   server role = standalone server\n   log file = /var/log/samba/log.%m\n   max log size = 1000\n   map to guest = bad user\n\n[homes]\n   comment = Pastas pessoais\n   browseable = no\n   read only = yes\n   valid users = %S\n', dono: 'root', modo: 0o644 })
      this.sambaCarregado = this.lerSamba().secoes
      this.escutando.push({ proto: 'tcp', addr: '0.0.0.0', porta: 445, processo: 'smbd' })
    }
    this.fila = o.postfix?.fila ?? []
    if (o.postfix) {
      this.servicos.postfix ??= { descricao: 'Postfix Mail Transport Agent', ativo: true, habilitado: true }
      if (!this.ler('/etc/postfix/main.cf')) this.colocar('/etc/postfix/main.cf', { t: 'f', c: `smtpd_banner = $myhostname ESMTP\nbiff = no\nappend_dot_mydomain = no\nmyhostname = ${this.host}.acme.cloud\nmydomain = acme.cloud\nmyorigin = $mydomain\ninet_interfaces = loopback-only\nmydestination = $myhostname, localhost\nrelayhost = ${o.postfix.relay ?? ''}\nmynetworks = 127.0.0.0/8\n`, dono: 'root', modo: 0o644 })
      this.escutando.push({ proto: 'tcp', addr: '127.0.0.1', porta: 25, processo: 'master' })
    }
    if (o.ldap) {
      this.ldap = o.ldap
      this.servicos.sssd ??= { descricao: 'System Security Services Daemon', ativo: !!o.ldap.sssdAtivo, habilitado: true }
    }
    if (o.rsyslog) {
      this.servicos.rsyslog ??= { descricao: 'System Logging Service', ativo: true, habilitado: true }
      if (!this.ler('/etc/rsyslog.conf')) this.colocar('/etc/rsyslog.conf', { t: 'f', c: '# /etc/rsyslog.conf\nmodule(load="imuxsock")\nmodule(load="imjournal")\n\n$IncludeConfig /etc/rsyslog.d/*.conf\n\n*.*;auth,authpriv.none\t\t-/var/log/syslog\nauth,authpriv.*\t\t\t/var/log/auth.log\nmail.*\t\t\t\t-/var/log/mail.log\n*.emerg\t\t\t\t:omusrmsg:*\n', dono: 'root', modo: 0o644 })
      if (!this.no('/etc/rsyslog.d')) this.colocar('/etc/rsyslog.d', { t: 'd', f: {}, dono: 'root', modo: 0o755 })
      this.carregarRsyslog()
    }
    if (o.squid) {
      this.servicos.squid ??= { descricao: 'Squid caching proxy', ativo: true, habilitado: true }
      this.escutando.push({ proto: 'tcp', addr: '*', porta: 3128, processo: 'squid' })
      if (!this.ler('/var/log/squid/access.log')) this.colocar('/var/log/squid/access.log', { t: 'f', c: '', dono: 'squid', modo: 0o640 })
      this.squidCarregado = this.lerSquid().conf
    }
    if (o.podman) this.imagens = []
  }

  // ---------- NFS: root_squash ----------

  override pode(n: No, bit: 'r' | 'w' | 'x', u = this.user): boolean {
    if (u === 'root' && this.montagens.some((m) => m.squash && m.nos.has(n))) return n.t !== 'l' && ((('modo' in n ? n.modo : undefined) ?? (n.t === 'd' ? 0o755 : 0o644)) & { r: 4, w: 2, x: 1 }[bit]) !== 0
    return super.pode(n, bit, u)
  }

  // ---------- nginx ----------

  private arquivosNginx() {
    const out: string[] = ['/etc/nginx/nginx.conf']
    for (const d of ['/etc/nginx/conf.d', '/etc/nginx/sites-enabled']) {
      const n = this.no(d)
      if (n?.t !== 'd') continue
      for (const k of Object.keys(n.f).sort()) if (d.endsWith('sites-enabled') || k.endsWith('.conf')) out.push(`${d}/${k}`)
    }
    return out
  }

  lerNginx(): { erro?: string; aviso?: string; servidores: Servidor[] } {
    const servidores: Servidor[] = []
    const avisos: string[] = []
    for (const arq of this.arquivosNginx()) {
      const n = this.no(arq)
      if (!n) { if (this.no(arq, false)) return { erro: `nginx: [emerg] open() "${arq}" failed (2: No such file or directory) in /etc/nginx/nginx.conf:${this.familia === 'debian' ? 23 : 21}`, servidores } ; continue }
      if (n.t !== 'f') continue
      const linhas = n.c.split('\n')
      let prof = 0
      let srv: Servidor | null = null
      let loc: Local | null = null
      let pendente: { dir: string; n: number } | null = null
      for (let i = 0; i < linhas.length; i++) {
        const l = linhas[i].replace(/#.*/, '').trim()
        if (!l) continue
        if (pendente && !l.endsWith('}')) return { erro: `nginx: [emerg] invalid number of arguments in "${pendente.dir}" directive in ${arq}:${i + 1}`, servidores }
        pendente = null
        if (l === '}') {
          prof--
          if (prof < 0) return { erro: `nginx: [emerg] unexpected "}" in ${arq}:${i + 1}`, servidores }
          if (loc) loc = null
          else if (srv && (arq === '/etc/nginx/nginx.conf' ? prof === 1 : prof === 0)) { servidores.push(srv); srv = null }
          continue
        }
        const pal = l.split(/\s+/)[0]
        if (!DIRETIVAS_NGINX.includes(pal)) return { erro: `nginx: [emerg] unknown directive "${pal}" in ${arq}:${i + 1}`, servidores }
        if (l.endsWith('{')) {
          prof++
          if (pal === 'server') srv = { portas: [], nomes: [], padrao: false, index: ['index.html'], locais: [], arquivo: arq }
          if (pal === 'location' && srv) { loc = { prefixo: l.split(/\s+/).slice(1, -1).pop() ?? '/' }; srv.locais.push(loc) }
          continue
        }
        if (!l.endsWith(';')) { pendente = { dir: pal, n: i + 1 }; continue }
        const args = l.slice(0, -1).trim().split(/\s+/).slice(1)
        if (srv) {
          if (pal === 'listen') { srv.portas.push(Number((args[0] ?? '80').split(':').pop())); if (args.includes('default_server')) srv.padrao = true }
          if (pal === 'server_name') srv.nomes.push(...args)
          if (pal === 'root') { if (loc) loc.root = args[0]; else srv.root = args[0] }
          if (pal === 'index') srv.index = args
          if (pal === 'proxy_pass' && loc) loc.proxy = args[0]
          if (pal === 'return') { const r: [number, string] = [Number(args[0]), args[1] ?? '']; if (loc) loc.ret = r; else srv.ret = r }
          if (pal === 'access_log') srv.accessLog = args[0]
        }
      }
      if (pendente) return { erro: `nginx: [emerg] unexpected end of file, expecting ";" or "}" in ${arq}:${linhas.length}`, servidores }
      if (prof > 0) return { erro: `nginx: [emerg] unexpected end of file, expecting "}" in ${arq}:${linhas.length}`, servidores }
    }
    const vistos = new Map<string, Servidor>()
    for (const s of servidores) for (const p of s.portas) for (const nome of s.nomes) {
      const k = `${nome}:${p}`
      if (nome !== '_' && vistos.has(k)) avisos.push(`nginx: [warn] conflicting server name "${nome}" on 0.0.0.0:${p}, ignored`)
      vistos.set(k, s)
    }
    return { servidores, aviso: avisos.join('\n') || undefined }
  }

  private curlNginx(a: string[], m: RegExpMatchArray): R {
    const ok = (out: string) => ({ out: out.endsWith('\n') ? out : out + '\n', err: '', cod: 0 })
    const porta = Number(m[3] ?? 80)
    const caminho = m[4] || '/'
    const hHost = a.find((x, i) => a[i - 1] === '-H' && /^host:/i.test(x))?.split(':')[1]?.trim()
    const host = hHost ?? m[2]
    const servs = (this.nginxCarregado ?? []).filter((s) => (s.portas.length ? s.portas : [80]).includes(porta))
    if (!servs.length) return { out: '', err: `curl: (7) Failed to connect to ${m[2]} port ${porta} after 0 ms: Couldn't connect to server\n`, cod: 7 }
    const s = servs.find((x) => x.nomes.includes(host)) ?? servs.find((x) => x.padrao) ?? servs[0]
    const cab = (cod: string, extra = '') => `HTTP/1.1 ${cod}\nServer: nginx/${this.familia === 'debian' ? '1.22.1' : '1.20.1'}\nDate: Sat, 12 Dec 2026 12:20:41 GMT\nContent-Type: text/html\n${extra}Connection: keep-alive`
    const pagina = (cod: string) => `<html>\n<head><title>${cod}</title></head>\n<body>\n<center><h1>${cod}</h1></center>\n<hr><center>nginx</center>\n</body>\n</html>`
    const logar = (cod: number, tam: number) => {
      const arq = s.accessLog && s.accessLog !== 'off' ? s.accessLog : '/var/log/nginx/access.log'
      const n = this.no(arq)
      const linha = `127.0.0.1 - - ${DATA_LOG} "${a.includes('-I') ? 'HEAD' : 'GET'} ${caminho} HTTP/1.1" ${cod} ${tam} "-" "curl/7.88.1"\n`
      if (n?.t === 'f') n.c += linha; else this.colocar(arq, { t: 'f', c: linha, dono: 'root', modo: 0o640 })
    }
    const erroLog = (txt: string) => { const n = this.no('/var/log/nginx/error.log'); const l = `2026/12/12 09:20:41 [error] 2201#2201: *${17 + (n?.t === 'f' ? n.c.split('\n').length : 0)} ${txt}, client: 127.0.0.1, server: ${s.nomes[0] ?? '_'}, request: "GET ${caminho} HTTP/1.1", host: "${host}"\n`; if (n?.t === 'f') n.c += l }
    const responder = (cod: number, texto: string, corpo: string, extra = '') => { logar(cod, corpo.length); return ok(a.includes('-I') ? cab(`${cod} ${texto}`, extra) : a.includes('-i') ? `${cab(`${cod} ${texto}`, extra)}\n\n${corpo}` : corpo) }
    if (s.ret) return responder(s.ret[0], s.ret[0] === 301 ? 'Moved Permanently' : 'Found', pagina(`${s.ret[0]} Moved Permanently`), `Location: ${s.ret[1].replace('$host', host).replace('$request_uri', caminho)}\n`)
    const loc = [...s.locais].filter((l) => caminho.startsWith(l.prefixo.replace(/^=\s*/, ''))).sort((x, y) => y.prefixo.length - x.prefixo.length)[0]
    if (loc?.ret) return responder(loc.ret[0], 'Moved', pagina(`${loc.ret[0]}`), `Location: ${loc.ret[1]}\n`)
    if (loc?.proxy) {
      const pm = loc.proxy.match(/^https?:\/\/([^:/]+)(?::(\d+))?/)
      const up = Number(pm?.[2] ?? 80)
      const app = this.apps[up]
      const vivo = this.escutando.some((e) => e.porta === up && e.proto === 'tcp')
      if (!vivo) { erroLog(`connect() failed (111: Connection refused) while connecting to upstream, upstream: "${loc.proxy.replace(/\/$/, '')}${caminho}"`); return responder(502, 'Bad Gateway', pagina('502 Bad Gateway')) }
      return responder(200, 'OK', app?.resposta ?? '{"status":"ok"}', 'Content-Type: application/json\n')
    }
    const raiz = loc?.root ?? s.root ?? '/usr/share/nginx/html'
    let cam = `${raiz}${caminho}`
    let n = this.no(cam)
    if (n?.t === 'd' || caminho.endsWith('/')) { const idx = s.index.map((x) => `${cam.replace(/\/$/, '')}/${x}`).find((x) => this.no(x)?.t === 'f'); if (!idx) { if (n?.t === 'd') { erroLog(`directory index of "${cam.replace(/\/?$/, '/')}" is forbidden`); return responder(403, 'Forbidden', pagina('403 Forbidden')) } } else { cam = idx; n = this.no(idx) } }
    if (!n || n.t !== 'f') { erroLog(`open() "${cam}" failed (2: No such file or directory)`); return responder(404, 'Not Found', pagina('404 Not Found')) }
    if (!this.pode(n, 'r', this.familia === 'debian' ? 'www-data' : 'nginx')) { erroLog(`open() "${cam}" failed (13: Permission denied)`); return responder(403, 'Forbidden', pagina('403 Forbidden')) }
    return responder(200, 'OK', n.c)
  }

  // ---------- Samba ----------

  lerSamba() {
    const secoes: Record<string, Record<string, string>> = {}
    const avisos: string[] = []
    let atual: Record<string, string> | null = null
    const conhecidos = ['workgroup', 'server string', 'server role', 'log file', 'max log size', 'map to guest', 'comment', 'browseable', 'browsable', 'read only', 'writable', 'writeable', 'valid users', 'path', 'create mask', 'directory mask', 'force group', 'force user', 'guest ok', 'write list', 'read list', 'hosts allow', 'hosts deny', 'inherit permissions', 'veto files', 'printable', 'security', 'passdb backend']
    for (const bruta of (this.ler('/etc/samba/smb.conf') ?? '').split('\n')) {
      const l = bruta.replace(/[#;].*/, '').trim()
      if (!l) continue
      const sec = l.match(/^\[(.+)\]$/)
      if (sec) { atual = secoes[sec[1]] = {}; continue }
      const kv = l.match(/^([^=]+?)\s*=\s*(.*)$/)
      if (!kv || !atual) { avisos.push(`Ignoring badly formed line in configuration file: ${l}`); continue }
      const k = kv[1].toLowerCase()
      if (!conhecidos.includes(k)) { avisos.push(`WARNING: Ignoring unknown parameter "${kv[1]}"`); continue }
      atual[k] = kv[2]
    }
    return { secoes, avisos }
  }

  private compartilhamentos() { return Object.entries(this.sambaCarregado ?? {}).filter(([k, v]) => k !== 'global' && k !== 'homes' && v['browseable'] !== 'no') }

  private smbclient(a: string[], entrada?: string): R {
    const falha = (e: string, cod = 1) => ({ out: '', err: e + '\n', cod })
    if (!this.servicos.smbd?.ativo) return falha('do_connect: Connection to localhost failed (Error NT_STATUS_CONNECTION_REFUSED)')
    const uIdx = a.indexOf('-U')
    const user = uIdx >= 0 ? a[uIdx + 1].split('%')[0] : undefined
    const anon = a.includes('-N') || !user
    if (!anon && !this.sambaUsuarios.has(user!)) return falha('session setup failed: NT_STATUS_LOGON_FAILURE')
    if (a.includes('-L')) {
      if (anon) return falha('Anonymous login successful\n\n\tSharename       Type      Comment\n\t---------       ----      -------\n\tIPC$            IPC       IPC Service (Samba 4.17.12-Debian)\nSMB1 disabled -- no workgroup available')
      return { out: ['', '\tSharename       Type      Comment', '\t---------       ----      -------', ...this.compartilhamentos().map(([k, v]) => `\t${k.padEnd(16)}Disk      ${v.comment ?? ''}`), '\tIPC$            IPC       IPC Service (Samba 4.17.12-Debian)', `\t${user!.padEnd(16)}Disk      Pastas pessoais`, 'SMB1 disabled -- no workgroup available', ''].join('\n'), err: '', cod: 0 }
    }
    const alvo = a.find((x) => x.startsWith('//'))
    if (!alvo) return falha('usage: smbclient //servidor/compartilhamento -U usuario -c "comandos"')
    const nome = alvo.split('/')[3]
    const sec = this.sambaCarregado?.[nome]
    if (!sec || anon) return falha(`tree connect failed: ${sec ? 'NT_STATUS_ACCESS_DENIED' : 'NT_STATUS_BAD_NETWORK_NAME'}`)
    const validos = (sec['valid users'] ?? '').split(/[\s,]+/).filter(Boolean)
    if (validos.length && !validos.some((v) => (v.startsWith('@') ? this.gruposDe(user!).includes(v.slice(1)) : v === user))) return falha('tree connect failed: NT_STATUS_ACCESS_DENIED')
    const path = sec.path
    const cmds = (a.includes('-c') ? a[a.indexOf('-c') + 1] : entrada ?? '').split(/[;\n]/).map((x) => x.trim()).filter(Boolean)
    const out: string[] = []
    const pasta = this.no(path)
    if (pasta?.t !== 'd') return falha(`tree connect failed: NT_STATUS_BAD_NETWORK_NAME`)
    const soLeitura = (sec['read only'] ?? 'yes') !== 'no' && !['yes'].includes(sec['writable'] ?? sec['writeable'] ?? 'no')
    for (const c of cmds) {
      const [cmd, ...ar] = c.split(/\s+/)
      if (cmd === 'ls' || cmd === 'dir') {
        if (!this.pode(pasta, 'r', user) || !this.pode(pasta, 'x', user)) { out.push('NT_STATUS_ACCESS_DENIED listing \\*'); continue }
        out.push(`  .                                   D        0  Sat Dec 12 09:20:41 2026`, `  ..                                  D        0  Sat Dec 12 09:20:41 2026`, ...Object.entries(pasta.f).map(([k, v]) => `  ${k.padEnd(36)}${v.t === 'd' ? 'D' : 'A'}${String(v.t === 'f' ? v.c.length : 0).padStart(9)}  Sat Dec 12 09:20:41 2026`), '', '\t\t102687672 blocks of size 1024. 61264212 blocks available')
      } else if (cmd === 'put') {
        const local = ar[0]
        const conteudo = this.ler(local)
        if (conteudo === undefined) { out.push(`${local} does not exist`); continue }
        if (soLeitura || !this.pode(pasta, 'w', user) || !this.pode(pasta, 'x', user)) { out.push(`NT_STATUS_ACCESS_DENIED opening remote file \\${ar[1] ?? local.split('/').pop()}`); continue }
        const nomeR = ar[1] ?? local.split('/').pop()!
        const grupo = (pasta.modo ?? 0) & 0o2000 ? pasta.grupo : this.usuarios[user!]?.grupo ?? user
        this.colocar(`${path}/${nomeR}`, { t: 'f', c: conteudo, dono: user, grupo, modo: 0o664 })
        out.push(`putting file ${local} as \\${nomeR} (${(conteudo.length / 1024 / 0.2).toFixed(1)} kb/s) (average ${(conteudo.length / 1024 / 0.2).toFixed(1)} kb/s)`)
      } else if (cmd === 'get') {
        const f = pasta.f[ar[0]]
        if (f?.t !== 'f') { out.push(`NT_STATUS_OBJECT_NAME_NOT_FOUND opening remote file \\${ar[0]}`); continue }
        this.escrever(ar[1] ?? ar[0], f.c)
        out.push(`getting file \\${ar[0]} of size ${f.c.length} as ${ar[1] ?? ar[0]} (12.4 KiloBytes/sec) (average 12.4 KiloBytes/sec)`)
      } else out.push(`${cmd}: command not found`)
    }
    return { out: out.join('\n') + '\n', err: '', cod: 0 }
  }

  // ---------- Postfix ----------

  private mainCf() {
    const v: Record<string, string> = {}
    for (const l of (this.ler('/etc/postfix/main.cf') ?? '').split('\n')) { const m = l.match(/^\s*([a-z_]+)\s*=\s*(.*)$/); if (m) v[m[1]] = m[2].trim() }
    return v
  }

  private entregarFila() {
    const relay = this.mainCf().relayhost
    const log: string[] = []
    const ficam: Mensagem[] = []
    for (const msg of this.fila) {
      let ok = false
      let motivo = ''
      if (relay) {
        const m = relay.match(/^\[?([^\]:]+)\]?(?::(\d+))?$/)
        const ip = m ? (this as unknown as { resolver: (n: string) => string | undefined }).resolver(m[1]) : undefined
        const porta = Number(m?.[2] ?? 25)
        const maq = ip ? this.mundo[ip] : undefined
        ok = !!maq && !maq.filtradas?.includes(porta) && (maq.portas ?? []).includes(porta)
        motivo = ok ? '' : `connect to ${m?.[1]}[${ip ?? '?'}]:${porta}: Connection timed out`
        if (ok) log.push(`Dec 12 09:20:41 ${this.host} postfix/smtp[5521]: ${msg.id}: to=<${msg.para}>, relay=${m![1]}[${ip}]:${porta}, delay=2311, delays=2309/0.02/0.6/1.4, dsn=2.0.0, status=sent (250 2.0.0 Ok: queued as ${msg.id.slice(0, 6)}F2)`)
      } else {
        motivo = `connect to ${msg.mx ?? `mx.${msg.dominio}[203.0.113.25]`}:25: Connection timed out`
      }
      if (!ok) { log.push(`Dec 12 09:20:41 ${this.host} postfix/smtp[5521]: ${msg.id}: to=<${msg.para}>, relay=none, delay=2311, delays=2280/0.01/30/0, dsn=4.4.1, status=deferred (${motivo})`); ficam.push(msg) }
      else log.push(`Dec 12 09:20:41 ${this.host} postfix/qmgr[812]: ${msg.id}: removed`)
    }
    this.fila = ficam
    const n = this.no('/var/log/mail.log')
    if (n?.t === 'f') n.c += log.join('\n') + '\n'
  }

  // ---------- LDAP ----------

  private usuarioLdap(nome: string) {
    if (!this.ldap || !this.servicos.sssd?.ativo) return undefined
    const e = this.ldap.entradas.find((x) => ([] as string[]).concat(x.attrs.uid ?? []).includes(nome) && ([] as string[]).concat(x.attrs.objectClass ?? []).includes('posixAccount'))
    if (!e) return undefined
    const grupos = this.ldap.entradas.filter((g) => ([] as string[]).concat(g.attrs.memberUid ?? []).includes(nome))
    const prim = this.ldap.entradas.find((g) => g.attrs.gidNumber === e.attrs.gidNumber && ([] as string[]).concat(g.attrs.objectClass ?? []).includes('posixGroup'))
    return { e, grupos, prim }
  }

  // ---------- rsyslog ----------

  private carregarRsyslog() {
    this.rsyslogRegras = []
    const textos = [this.ler('/etc/rsyslog.conf') ?? '']
    const d = this.no('/etc/rsyslog.d')
    if (d?.t === 'd') for (const k of Object.keys(d.f).sort()) if (k.endsWith('.conf') && d.f[k].t === 'f') textos.push((d.f[k] as { c: string }).c)
    for (const t of textos) for (const l of t.split('\n')) {
      const m = l.replace(/#.*/, '').trim().match(/^(\S+)\s+(@@?)\(?([^:\s)]+)(?::(\d+))?\)?$/)
      if (m) this.rsyslogRegras.push({ seletor: m[1], alvo: m[3], tcp: m[2] === '@@', porta: Number(m[4] ?? 514) })
    }
  }

  private validarRsyslog() {
    const textos: [string, string][] = [['/etc/rsyslog.conf', this.ler('/etc/rsyslog.conf') ?? '']]
    const d = this.no('/etc/rsyslog.d')
    if (d?.t === 'd') for (const k of Object.keys(d.f).sort()) if (k.endsWith('.conf') && d.f[k].t === 'f') textos.push([`/etc/rsyslog.d/${k}`, (d.f[k] as { c: string }).c])
    for (const [arq, t] of textos) {
      const ls = t.split('\n')
      for (let i = 0; i < ls.length; i++) {
        const l = ls[i].replace(/#.*/, '').trim()
        if (!l || l.startsWith('$') || l.startsWith('module(') || l.startsWith('input(') || l.startsWith('template(')) continue
        const sel = l.split(/\s+/)[0]
        const ok = sel.split(';').every((p) => { const [f, s] = p.split('.'); return !!s && (f === '*' || f.split(',').every((x) => FACILIDADES.includes(x))) && (s === '*' || s === 'none' || SEVERIDADES.includes(s.replace(/^[=!]/, '')) || ['warn', 'error'].includes(s)) })
        if (!ok) return `rsyslogd: invalid or yet-unknown config file command '${sel}' - have you forgotten to load a module? [v8.2302.0 try https://www.rsyslog.com/e/3003 ]\nrsyslogd: error during parsing file ${arq}, on or before line ${i + 1}: errors occured in file '${arq}' around line ${i + 1} [v8.2302.0 try https://www.rsyslog.com/e/2207 ]`
        if (l.split(/\s+/).length < 2) return `rsyslogd: error during parsing file ${arq}, on or before line ${i + 1}: syntax error [v8.2302.0]`
      }
    }
    return undefined
  }

  // ---------- Squid ----------

  lerSquid(): { conf: ConfSquid; erro?: string } {
    const conf: ConfSquid = { acls: { all: { nome: 'all', tipo: 'src', valores: ['0.0.0.0/0'] }, localhost: { nome: 'localhost', tipo: 'src', valores: ['127.0.0.1/32'] } }, regras: [] }
    const ls = (this.ler('/etc/squid/squid.conf') ?? '').split('\n')
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i].replace(/#.*/, '').trim()
      if (!l) continue
      const p = l.split(/\s+/)
      if (p[0] === 'acl') {
        if (!['src', 'dst', 'dstdomain', 'port', 'method', 'time', 'url_regex'].includes(p[2])) return { conf, erro: `2026/12/12 09:20:41| FATAL: Invalid ACL type '${p[2]}'\n2026/12/12 09:20:41| FATAL: Bungled /etc/squid/squid.conf line ${i + 1}: ${l}` }
        const a = (conf.acls[p[1]] ??= { nome: p[1], tipo: p[2], valores: [] })
        a.valores.push(...p.slice(3))
      } else if (p[0] === 'http_access') {
        for (const n of p.slice(2)) if (!conf.acls[n.replace(/^!/, '')]) return { conf, erro: `2026/12/12 09:20:41| ERROR: No such access list '${n.replace(/^!/, '')}'\n2026/12/12 09:20:41| FATAL: Bungled /etc/squid/squid.conf line ${i + 1}: ${l}` }
        if (p[1] !== 'allow' && p[1] !== 'deny') return { conf, erro: `2026/12/12 09:20:41| FATAL: Bungled /etc/squid/squid.conf line ${i + 1}: ${l}` }
        conf.regras.push({ allow: p[1] === 'allow', acls: p.slice(2), linha: i + 1 })
      } else if (!['http_port', 'coredump_dir', 'refresh_pattern', 'cache_dir', 'visible_hostname', 'cache_mem', 'access_log'].includes(p[0])) return { conf, erro: `2026/12/12 09:20:41| ERROR: unrecognized: '${p[0]}'` }
    }
    return { conf }
  }

  private aclCasa(a: Acl, src: string, dominio: string, porta: number) {
    if (a.tipo === 'src') return a.valores.some((v) => naRede(src, v.includes('/') ? v : v + '/32'))
    if (a.tipo === 'dstdomain') return a.valores.some((v) => (v.startsWith('.') ? dominio === v.slice(1) || dominio.endsWith(v) : dominio === v))
    if (a.tipo === 'port') return a.valores.some((v) => (v.includes('-') ? porta >= +v.split('-')[0] && porta <= +v.split('-')[1] : +v === porta))
    if (a.tipo === 'method') return a.valores.includes(porta === 443 ? 'CONNECT' : 'GET')
    return false
  }

  // ---------- comandos ----------

  protected override comando(args: string[], entrada?: string): R {
    const [cmd, ...a] = args
    const ok = (out: string) => ({ out: out && !out.endsWith('\n') ? out + '\n' : out, err: '', cod: 0 })
    const falha = (e: string, cod = 1) => ({ out: '', err: e.endsWith('\n') ? e : e + '\n', cod })
    const naoOp = a.filter((x) => !x.startsWith('-'))
    const ehRoot = this.user === 'root'
    const deb = this.familia === 'debian'

    switch (cmd) {
      // ---------- nginx ----------
      case 'nginx': {
        if (!this.nginxCarregado) break
        if (a.includes('-t') || a.includes('-T')) {
          if (!ehRoot) return falha('nginx: [alert] could not open error log file: open() "/var/log/nginx/error.log" failed (13: Permission denied)\n2026/12/12 09:20:41 [emerg] 4410#4410: open() "/run/nginx.pid" failed (13: Permission denied)\nnginx: configuration file /etc/nginx/nginx.conf test failed')
          const r = this.lerNginx()
          if (r.erro) return falha(`${r.erro}\nnginx: configuration file /etc/nginx/nginx.conf test failed`)
          const dump = a.includes('-T') ? '\n' + this.arquivosNginx().map((f) => `# configuration file ${f}:\n${this.ler(f) ?? ''}`).join('\n') : ''
          return { out: dump, err: `${r.aviso ? r.aviso + '\n' : ''}nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful\n`, cod: 0 }
        }
        if (a.includes('-v')) return falha(`nginx version: nginx/${deb ? '1.22.1' : '1.20.1'}`, 0)
        break
      }
      case 'certbot': return falha('(o certbot precisa falar com a Let\'s Encrypt pela internet; aqui, veja a seção de HTTPS da aula)')

      // ---------- NFS ----------
      case 'showmount': {
        const host = naoOp[0]
        const ip = (this as unknown as { resolver: (n: string) => string | undefined }).resolver(host ?? '')
        if (!ip || !this.nfs[ip] || !this.alcanca2(ip)) return falha(`clnt_create: RPC: ${ip ? 'Unable to receive' : 'Unknown host'}`)
        return ok([`Export list for ${host}:`, ...Object.entries(this.nfs[ip]).map(([k, v]) => `${k.padEnd(20)}${v.clientes}`)].join('\n'))
      }
      case 'mount': {
        if (!naoOp.length && !a.includes('-a')) return ok(['sysfs on /sys type sysfs (rw,nosuid,nodev,noexec,relatime)', 'proc on /proc type proc (rw,nosuid,nodev,noexec,relatime)', '/dev/sda1 on / type ext4 (rw,relatime,errors=remount-ro)', ...this.montagens.map((m) => `${m.origem} on ${m.alvo} type nfs4 (rw,relatime,vers=4.2,rsize=1048576,wsize=1048576,namlen=255,hard,proto=tcp,timeo=600,retrans=2,sec=sys,clientaddr=${this.ipLocal()},local_lock=none,addr=${m.ip})`)].join('\n'))
        if (!ehRoot) return falha('mount: only root can do that')
        if (a.includes('-a')) {
          const out: string[] = []
          for (const l of (this.ler('/etc/fstab') ?? '').split('\n')) {
            const p = l.replace(/#.*/, '').trim().split(/\s+/)
            if (p.length < 3 || !p[2].startsWith('nfs') || this.montagens.some((m) => m.alvo === p[1])) continue
            const r = this.montar(p[0], p[1], p[3] ?? '')
            if (r.cod) out.push(r.err.trim())
          }
          return out.length ? falha(out.join('\n'), 32) : ok('')
        }
        const tipo = a.includes('-t') ? a[a.indexOf('-t') + 1] : undefined
        const ps = naoOp.filter((x) => x !== tipo && !(a.includes('-o') && x === a[a.indexOf('-o') + 1]))
        if (ps.length === 1) {
          const l = (this.ler('/etc/fstab') ?? '').split('\n').map((x) => x.trim().split(/\s+/)).find((p) => p[1] === this.abs(ps[0]) || p[0] === ps[0])
          if (!l) return falha(`mount: ${ps[0]}: can't find in /etc/fstab.`)
          return this.montar(l[0], l[1], l[3] ?? '')
        }
        if (!ps[0]?.includes(':')) break
        return this.montar(ps[0], ps[1], a.includes('-o') ? a[a.indexOf('-o') + 1] : '')
      }
      case 'umount': {
        if (!ehRoot) return falha('umount: only root can do that')
        const alvo = this.abs(naoOp[0] ?? '')
        const m = this.montagens.find((x) => x.alvo === alvo || x.origem === naoOp[0])
        if (!m) return falha(`umount: ${naoOp[0]}: not mounted.`, 32)
        if (this.cwd === m.alvo || this.cwd.startsWith(m.alvo + '/')) return falha(`umount: ${m.alvo}: target is busy.`, 32)
        const n = this.no(m.alvo)
        if (n?.t === 'd') { n.f = {}; n.dono = 'root'; n.modo = 0o755 }
        this.montagens = this.montagens.filter((x) => x !== m)
        return ok('')
      }
      case 'findmnt': {
        const ms = this.montagens.filter((m) => !naoOp[0] || m.alvo === this.abs(naoOp[0]))
        if (naoOp[0] && !ms.length) return { out: '', err: '', cod: 1 }
        return ok(['TARGET' + ' '.repeat(16) + 'SOURCE' + ' '.repeat(24) + 'FSTYPE OPTIONS', ...ms.map((m) => `${m.alvo.padEnd(22)}${m.origem.padEnd(30)}nfs4   rw,relatime,vers=4.2,hard,proto=tcp,sec=sys`)].join('\n'))
      }
      case 'df': {
        if (!this.montagens.length) break
        const base = super.comando(['df', ...a.filter((x) => x.startsWith('-'))], entrada).out.replace(/\n$/, '').split('\n')
        const linhas = [...base, ...this.montagens.map((m) => `${m.origem}  200G   61G  140G  31% ${m.alvo}`)]
        if (naoOp[0]) { const alvo = this.abs(naoOp[0]); const m = this.montagens.find((x) => alvo === x.alvo || alvo.startsWith(x.alvo + '/')); return ok([linhas[0], m ? `${m.origem}  200G   61G  140G  31% ${m.alvo}` : linhas[1]].join('\n')) }
        return ok(linhas.join('\n'))
      }

      // ---------- Samba ----------
      case 'testparm': {
        if (!this.sambaCarregado) break
        const r = this.lerSamba()
        const dump = Object.entries(r.secoes).map(([k, v]) => `[${k}]\n${Object.entries(v).map(([x, y]) => `\t${x} = ${y}`).join('\n')}`).join('\n\n')
        return { out: `# Global parameters\n${dump}\n`, err: `Load smb config files from /etc/samba/smb.conf\n${r.avisos.map((x) => x + '\n').join('')}Loaded services file OK.\nWeak crypto is allowed by GnuTLS (e.g. NTLM as a compatibility fallback)\n\nServer role: ROLE_STANDALONE\n\n${a.includes('-s') ? '' : 'Press enter to see a dump of your service definitions\n\n'}`, cod: 0 }
      }
      case 'smbpasswd': {
        if (!this.sambaCarregado) break
        if (!ehRoot) return falha('smbpasswd: only root can add users')
        const u = naoOp[0]
        if (a.includes('-x')) { this.sambaUsuarios.delete(u); return ok(`Deleted user ${u}.`) }
        if (!this.usuarios[u]) return ok(`New SMB password:\nRetype new SMB password:\nFailed to add entry for user ${u}.`)
        this.sambaUsuarios.add(u)
        return ok(`New SMB password:\nRetype new SMB password:\nAdded user ${u}.`)
      }
      case 'pdbedit': {
        if (!this.sambaCarregado) break
        if (!ehRoot) return falha('Failed to open passdb backend: Permission denied')
        return ok([...this.sambaUsuarios].map((u) => `${u}:${this.usuarios[u]?.uid ?? 1001}:${this.usuarios[u]?.nome ?? ''}`).join('\n'))
      }
      case 'smbclient': if (this.sambaCarregado) return this.smbclient(a, entrada); break

      // ---------- Postfix ----------
      case 'mailq':
      case 'postqueue': {
        if (!this.servicos.postfix) break
        if (cmd === 'postqueue' && a.includes('-f')) { if (!ehRoot) return falha('postqueue: fatal: flush: Permission denied'); this.entregarFila(); return ok('') }
        if (!this.fila.length) return ok('Mail queue is empty')
        const relay = this.mainCf().relayhost
        return ok(['-Queue ID-  --Size-- ----Arrival Time---- -Sender/Recipient-------', ...this.fila.flatMap((m) => [`${m.id}    ${String(m.tam).padStart(4)} Sat Dec 12 08:${String(10 + (m.tam % 40)).padStart(2, '0')}:07  ${m.de}`, `(connect to ${relay ? relay.replace(/[[\]]/g, '') : `${m.mx ?? `mx.${m.dominio}[203.0.113.25]`}:25`}: Connection timed out)`, `                                         ${m.para}`, '']), `-- ${Math.ceil(this.fila.reduce((s, m) => s + m.tam, 0) / 1024)} Kbytes in ${this.fila.length} Requests.`].join('\n'))
      }
      case 'postconf': {
        if (!this.servicos.postfix) break
        const v = this.mainCf()
        if (a.includes('-e')) {
          if (!ehRoot) return falha('postconf: fatal: open /etc/postfix/main.cf for writing: Permission denied')
          let texto = this.ler('/etc/postfix/main.cf') ?? ''
          for (const par of naoOp) {
            const m = par.match(/^\s*([a-z_]+)\s*=\s*(.*)$/)
            if (!m) return falha(`postconf: fatal: invalid parameter assignment: ${par}`)
            const re = new RegExp(`^${m[1]}\\s*=.*$`, 'm')
            texto = re.test(texto) ? texto.replace(re, `${m[1]} = ${m[2]}`) : texto + `${m[1]} = ${m[2]}\n`
          }
          this.escrever('/etc/postfix/main.cf', texto)
          return ok('')
        }
        if (a.includes('-n')) return ok(Object.entries(v).map(([k, x]) => `${k} = ${x}`).join('\n'))
        if (naoOp.length) return ok(naoOp.map((k) => (k in v ? `${k} = ${v[k]}` : `postconf: warning: ${k}: unknown parameter`)).join('\n'))
        break
      }
      case 'postsuper': {
        if (!this.servicos.postfix) break
        if (!ehRoot) return falha('postsuper: fatal: use of this command is reserved for the superuser')
        if (a.includes('-d')) { const alvo = a[a.indexOf('-d') + 1]; const n = alvo === 'ALL' ? this.fila.length : this.fila.filter((m) => m.id === alvo).length; this.fila = alvo === 'ALL' ? [] : this.fila.filter((m) => m.id !== alvo); return { out: '', err: `postsuper: Deleted: ${n} message${n === 1 ? '' : 's'}\n`, cod: 0 } }
        break
      }
      case 'mail': {
        if (!this.servicos.postfix) break
        const para = naoOp.filter((x) => x !== a[a.indexOf('-s') + 1])[0]
        if (!para) return falha('No recipients specified')
        this.fila.push({ id: `${(0x7a10 + this.fila.length).toString(16).toUpperCase()}1E0C4`, tam: 412 + (entrada ?? '').length, de: `${this.user}@acme.cloud`, para, dominio: para.split('@')[1] ?? 'acme.cloud' })
        this.entregarFila()
        return ok('')
      }

      // ---------- LDAP ----------
      case 'ldapsearch': {
        if (!this.ldap) break
        if (!a.includes('-x')) return falha('SASL/GSSAPI authentication started\nldap_sasl_interactive_bind: Local error (-2)\n\tadditional info: SASL(-1): generic failure: GSSAPI Error: An invalid name was supplied (Credentials cache file \'/tmp/krb5cc_1000\' not found)', 254)
        const uri = a.includes('-H') ? a[a.indexOf('-H') + 1] : this.ldap.uri
        const host = uri.replace(/^ldaps?:\/\//, '').split(/[:/]/)[0]
        const ip = (this as unknown as { resolver: (n: string) => string | undefined }).resolver(host)
        if (!ip || !this.alcanca2(ip) || !(this.mundo[ip]?.portas ?? []).includes(389)) return falha(`ldap_sasl_bind(SIMPLE): Can't contact LDAP server (-1)`, 255)
        const base = a.includes('-b') ? a[a.indexOf('-b') + 1] : this.ldap.base
        const resto = naoOp.filter((x) => x !== uri && x !== base && !(a.includes('-D') && x === a[a.indexOf('-D') + 1]))
        const filtro = resto.find((x) => x.startsWith('(')) ?? '(objectClass=*)'
        const atributos = resto.filter((x) => !x.startsWith('('))
        if (!this.ldap.entradas.some((e) => e.dn.toLowerCase().endsWith(base.toLowerCase()))) return falha(`# extended LDIF\n#\n# LDAPv3\n# base <${base}> with scope subtree\n# filter: ${filtro}\n# requesting: ALL\n#\n\n# search result\nsearch: 2\nresult: 32 No such object\n\n# numResponses: 1`, 32)
        const achou = this.ldap.entradas.filter((e) => e.dn.toLowerCase().endsWith(base.toLowerCase()) && casaFiltro(filtro, e))
        const ldif = achou.map((e) => [`${a.includes('-LLL') ? '' : `# ${e.dn.split(',').slice(0, 2).map((x) => x.split('=')[1]).join(', ')}\n`}dn: ${e.dn}`, ...Object.entries(e.attrs).filter(([k]) => !atributos.length || atributos.includes(k)).flatMap(([k, v]) => ([] as string[]).concat(v).map((x) => `${k}: ${x}`))].join('\n')).join('\n\n')
        if (a.includes('-LLL')) return ok(ldif ? ldif + '\n' : '')
        return ok(`# extended LDIF\n#\n# LDAPv3\n# base <${base}> with scope subtree\n# filter: ${filtro}\n# requesting: ${atributos.join(' ') || 'ALL'}\n#\n\n${ldif}${ldif ? '\n\n' : ''}# search result\nsearch: 2\nresult: 0 Success\n\n# numResponses: ${achou.length + 1}\n# numEntries: ${achou.length}`)
      }
      case 'getent': {
        if (!this.ldap || (naoOp[0] !== 'passwd' && naoOp[0] !== 'group') || !naoOp[1] || this.usuarios[naoOp[1]] || this.grupos[naoOp[1]]) break
        if (naoOp[0] === 'passwd') { const u = this.usuarioLdap(naoOp[1]); if (!u) return { out: '', err: '', cod: 2 }; const at = u.e.attrs as Record<string, string>; return ok(`${at.uid}:*:${at.uidNumber}:${at.gidNumber}:${at.cn}:${at.homeDirectory}:${at.loginShell ?? '/bin/bash'}`) }
        const g = this.servicos.sssd?.ativo ? this.ldap.entradas.find((e) => e.attrs.cn === naoOp[1] && ([] as string[]).concat(e.attrs.objectClass ?? []).includes('posixGroup')) : undefined
        return g ? ok(`${g.attrs.cn}:*:${g.attrs.gidNumber}:${([] as string[]).concat(g.attrs.memberUid ?? []).join(',')}`) : { out: '', err: '', cod: 2 }
      }
      case 'id': {
        if (!this.ldap || !naoOp[0] || this.usuarios[naoOp[0]]) break
        const u = this.usuarioLdap(naoOp[0])
        if (!u) return falha(`id: '${naoOp[0]}': no such user`)
        const at = u.e.attrs as Record<string, string>
        const gs = [u.prim, ...u.grupos.filter((g) => g !== u.prim)].filter(Boolean).map((g) => `${g!.attrs.gidNumber}(${g!.attrs.cn})`)
        return ok(`uid=${at.uidNumber}(${at.uid}) gid=${at.gidNumber}(${u.prim?.attrs.cn ?? at.gidNumber}) groups=${gs.join(',')}`)
      }
      case 'sss_cache': if (!this.ldap) break; return ehRoot ? ok('') : falha('sss_cache must be run as root')
      case 'sssctl': {
        if (!this.ldap) break
        if (!ehRoot) return falha('sssctl must be run as root')
        if (naoOp[0] === 'config-check') { const n = this.no('/etc/sssd/sssd.conf'); const modo = n && 'modo' in n ? n.modo ?? 0o644 : 0o644; return modo !== 0o600 ? falha(`File ownership and permissions check failed. Expected root:root and 0600.\nFailed to read '/etc/sssd/sssd.conf': File ownership and permissions check failed`) : ok('Issues identified by validators: 0\n\nMessages generated during configuration merging: 0\n\nUsed configuration snippet files: 0') }
        if (naoOp[0] === 'domain-status') return ok(`Online status: ${this.servicos.sssd?.ativo ? 'Online' : 'Offline'}\n\nActive servers:\nLDAP: ${this.ldap.uri.replace(/^ldap:\/\//, '')}`)
        break
      }

      // ---------- rsyslog ----------
      case 'rsyslogd': {
        if (!this.servicos.rsyslog) break
        if (!a.some((x) => x.startsWith('-N'))) break
        if (!ehRoot) return falha('rsyslogd: could not open config file /etc/rsyslog.conf: Permission denied')
        const e = this.validarRsyslog()
        return e ? falha(`rsyslogd: version 8.2302.0, config validation run (level 1), master config /etc/rsyslog.conf\n${e}`) : { out: '', err: 'rsyslogd: version 8.2302.0, config validation run (level 1), master config /etc/rsyslog.conf\nrsyslogd: End of config validation run. Bye.\n', cod: 0 }
      }
      case 'logger': {
        if (!this.servicos.rsyslog) break
        const p = a.includes('-p') ? a[a.indexOf('-p') + 1] : 'user.notice'
        const tag = a.includes('-t') ? a[a.indexOf('-t') + 1] : this.user
        const msg = naoOp.filter((x) => x !== p && x !== tag).join(' ')
        const [fac, sev] = p.split('.')
        const linha = `Dec 12 09:20:41 ${this.host} ${tag}: ${msg}`
        const local = this.no('/var/log/syslog')
        if (local?.t === 'f') local.c += linha + '\n'; else this.colocar('/var/log/syslog', { t: 'f', c: linha + '\n', dono: 'root', modo: 0o640 })
        this.registrarJ(tag, SEVERIDADES.indexOf(sev), msg)
        for (const r of this.rsyslogRegras) {
          if (!seletorCasa(r.seletor, fac, sev)) continue
          const ip = (this as unknown as { resolver: (n: string) => string | undefined }).resolver(r.alvo)
          const m = ip ? this.mundo[ip] : undefined
          const chega = !!ip && this.alcanca2(ip) && !m?.filtradas?.includes(r.porta) && (r.tcp ? (m?.portas ?? []).includes(r.porta) : (m?.portas ?? []).includes(r.porta) || true)
          if (chega && (m?.portas ?? []).includes(r.porta)) { const lado = (this.remotos[ip!] ??= {}); const arq = `/var/log/remoto/${this.host}.log`; lado[arq] = (lado[arq] ?? '') + linha + '\n' }
          else if (r.tcp) this.registrarJ('rsyslog', 4, `omfwd: TCPSendBuf error -2027, destruct TCP Connection to ${r.alvo}:${r.porta} [v8.2302.0 try https://www.rsyslog.com/e/2027 ]`)
        }
        return ok('')
      }

      // ---------- Squid ----------
      case 'squid': {
        if (!this.squidCarregado) break
        if (!ehRoot) return falha('2026/12/12 09:20:41| FATAL: failed to open /run/squid.pid: (13) Permission denied')
        if (a.includes('-k') && a[a.indexOf('-k') + 1] === 'parse') { const r = this.lerSquid(); return r.erro ? falha(r.erro) : { out: '', err: `2026/12/12 09:20:41| Processing Configuration File: /etc/squid/squid.conf (depth 0)\n${(this.ler('/etc/squid/squid.conf') ?? '').split('\n').filter((l) => /^\s*(acl|http_access)\s/.test(l)).map((l) => `2026/12/12 09:20:41| Processing: ${l.trim()}`).join('\n')}\n`, cod: 0 } }
        if (a.includes('-k') && a[a.indexOf('-k') + 1] === 'reconfigure') { const r = this.lerSquid(); if (r.erro) return falha(r.erro); this.squidCarregado = r.conf; return ok('') }
        break
      }

      // ---------- SFTP ----------
      case 'sftp': return this.sftp(a, entrada)

      // ---------- podman / docker ----------
      case 'docker':
      case 'podman': return this.podman(cmd, a)

      // ---------- systemctl: o que cada serviço faz ao subir ----------
      case 'systemctl': {
        const acao = naoOp[0]
        const nome = (naoOp[1] ?? '').replace(/\.service$/, '')
        if (!ehRoot || !['start', 'restart', 'reload', 'stop'].includes(acao)) break
        if (nome === 'nginx' && this.nginxCarregado && acao !== 'stop') {
          const r = this.lerNginx()
          if (r.erro) {
            this.registrarJ('nginx', 3, r.erro.replace(/^nginx: /, ''))
            if (acao === 'reload') { const n = this.no('/var/log/nginx/error.log'); if (n?.t === 'f') n.c += `2026/12/12 09:20:41 ${r.erro.replace(/^nginx: /, '')}\n`; return ok('') }
            this.servicos.nginx.ativo = false
            this.escutando = this.escutando.filter((e) => e.processo !== 'nginx')
            this.registrarJ('nginx', 3, 'nginx.service: Control process exited, code=exited, status=1/FAILURE')
            return falha('Job for nginx.service failed because the control process exited with error code.\nSee "systemctl status nginx.service" and "journalctl -xeu nginx.service" for details.')
          }
          this.nginxCarregado = r.servidores
          if (!this.escutando.some((e) => e.processo === 'nginx')) this.escutando.push({ proto: 'tcp', addr: '0.0.0.0', porta: 80, processo: 'nginx' })
        }
        if (nome === 'sssd' && this.ldap && acao !== 'stop') {
          const n = this.no('/etc/sssd/sssd.conf')
          const modo = n && 'modo' in n ? n.modo ?? 0o644 : 0o644
          if (modo !== 0o600) {
            this.servicos.sssd.ativo = false
            this.registrarJ('sssd', 3, 'File ownership and permissions check failed. Expected root:root and 0600.')
            this.registrarJ('sssd', 3, `Cannot read config file /etc/sssd/sssd.conf. Please check that the file is accessible only by the owner and owned by root.root.`)
            this.registrarJ('sssd', 3, 'sssd.service: Main process exited, code=exited, status=4/NOPERMISSION')
            return falha('Job for sssd.service failed because the control process exited with error code.\nSee "systemctl status sssd.service" and "journalctl -xeu sssd.service" for details.')
          }
        }
        if (['smbd', 'samba'].includes(nome) && this.sambaCarregado && acao !== 'stop') this.sambaCarregado = this.lerSamba().secoes
        if (nome === 'rsyslog' && this.servicos.rsyslog && acao !== 'stop') { if (this.validarRsyslog()) { this.registrarJ('rsyslog', 3, this.validarRsyslog()!.split('\n')[0]) } this.carregarRsyslog() }
        if (nome === 'squid' && this.squidCarregado && acao !== 'stop') { const r = this.lerSquid(); if (r.erro) return falha('Job for squid.service failed because the control process exited with error code.\nSee "systemctl status squid.service" and "journalctl -xeu squid.service" for details.'); this.squidCarregado = r.conf }
        const r = super.comando(args, entrada)
        const app = Object.entries(this.apps).find(([, x]) => x.servico === nome)
        if (app && r.cod === 0) {
          this.escutando = this.escutando.filter((e) => e.porta !== Number(app[0]))
          if (acao !== 'stop') this.escutando.push({ proto: 'tcp', addr: '127.0.0.1', porta: Number(app[0]), processo: nome })
        }
        return r
      }

      case 'curl': {
        const url = naoOp.find((x) => /^https?:\/\//.test(x) && !(a.includes('-x') && x === a[a.indexOf('-x') + 1]) && !(a.includes('-H') && x === a[a.indexOf('-H') + 1])) ?? ''
        if (a.includes('-x') && this.squidCarregado) return this.curlSquid(a, url)
        const m = url.match(/^(https?):\/\/([^/:]+)(?::(\d+))?(\/[^\s?]*)?/)
        if (!m) break
        const ip = (this as unknown as { resolver: (n: string) => string | undefined }).resolver(m[2])
        const local = m[2] === 'localhost' || ip?.startsWith('127.') || this.ifaces.some((f) => f.ip?.split('/')[0] === ip)
        if (!local) break
        const porta = Number(m[3] ?? (m[1] === 'https' ? 443 : 80))
        const ct = this.containers.find((c) => c.ativo && c.portas.some(([h]) => h === porta))
        if (ct) return this.curlContainer(ct, a, m[4] || '/')
        if (this.nginxCarregado && this.servicos.nginx?.ativo && this.escutando.some((e) => e.processo === 'nginx' && e.porta === porta || (porta === 80 && e.processo === 'nginx'))) return this.curlNginx(a, m)
        break
      }
    }
    return super.comando(args, entrada)
  }

  private alcanca2(ip: string) { return (this as unknown as { alcanca: (x: string) => boolean }).alcanca(ip) }
  private ipLocal() { return this.ifaces.find((f) => f.nome !== 'lo' && f.ip)?.ip?.split('/')[0] ?? '10.0.2.15' }

  private montar(origem: string, alvoBruto: string, opcoes: string): R {
    const falha = (e: string, cod = 32) => ({ out: '', err: e + '\n', cod })
    const [host, exp] = origem.split(':')
    const alvo = this.abs(alvoBruto)
    const ip = (this as unknown as { resolver: (n: string) => string | undefined }).resolver(host)
    if (!ip) return falha(`mount.nfs: Failed to resolve server ${host}: Name or service not known`)
    if (!this.alcanca2(ip) || !this.nfs[ip]) return falha(`mount.nfs: Connection timed out for ${origem} on ${alvo}`)
    const n = this.no(alvo)
    if (n?.t !== 'd') return falha(`mount.nfs: mount point ${alvoBruto} does not exist`)
    if (this.montagens.some((m) => m.alvo === alvo)) return falha(`mount.nfs: ${origem} is already mounted on ${alvo}`)
    const e = this.nfs[ip][exp.replace(/\/$/, '')]
    if (!e || !e.clientes.split(/\s+/).some((c) => c === '*' || naRede(this.ipLocal(), c.replace(/\(.*$/, '').includes('/') ? c.replace(/\(.*$/, '') : c.replace(/\(.*$/, '') + '/32'))) return falha(`mount.nfs: access denied by server while mounting ${origem}`)
    const nos = new Set<No>([n])
    n.f = {}
    n.dono = 'root'
    n.modo = 0o755
    for (const [rel, f] of Object.entries(e.arquivos)) {
      if (rel === '.') { n.dono = f.dono ?? 'root'; n.modo = f.modo ?? 0o755; continue }
      const no: No = f.dir ? { t: 'd', f: {}, dono: f.dono ?? 'root', modo: f.modo ?? 0o755 } : { t: 'f', c: f.c ?? '', dono: f.dono ?? 'root', modo: f.modo ?? 0o644 }
      this.colocar(`${alvo}/${rel}`, no)
    }
    this.andar(alvo, (_, x) => nos.add(x))
    this.montagens.push({ origem, alvo, ip, squash: !/no_root_squash/.test(e.opcoes), nos })
    void opcoes
    return { out: '', err: '', cod: 0 }
  }

  private curlSquid(a: string[], url: string): R {
    const proxy = a[a.indexOf('-x') + 1]
    const pm = proxy.match(/^(?:https?:\/\/)?([^:/]+):(\d+)/)
    const ip = pm ? (this as unknown as { resolver: (n: string) => string | undefined }).resolver(pm[1]) : undefined
    if (!pm || !this.servicos.squid?.ativo || Number(pm[2]) !== 3128) return { out: '', err: `curl: (7) Failed to connect to ${pm?.[1]} port ${pm?.[2]} after 0 ms: Couldn't connect to server\n`, cod: 7 }
    const src = ip?.startsWith('127.') ? '127.0.0.1' : ip ?? '127.0.0.1'
    const um = url.match(/^(https?):\/\/([^/:]+)/)
    const dominio = um?.[2] ?? ''
    const porta = um?.[1] === 'https' ? 443 : 80
    const conf = this.squidCarregado!
    let decisao: boolean | undefined
    for (const r of conf.regras) {
      if (r.acls.every((n) => { const neg = n.startsWith('!'); const acl = conf.acls[n.replace(/^!/, '')]; const c = !!acl && this.aclCasa(acl, src, dominio, porta); return neg ? !c : c })) { decisao = r.allow; break }
    }
    if (decisao === undefined) decisao = !(conf.regras[conf.regras.length - 1]?.allow ?? true)
    const hit = decisao && this.squidCache.has(url)
    if (decisao) this.squidCache.add(url)
    const codigo = decisao ? (hit ? 'TCP_MEM_HIT/200' : 'TCP_MISS/200') : 'TCP_DENIED/403'
    const metodo = porta === 443 ? 'CONNECT' : a.includes('-I') ? 'HEAD' : 'GET'
    const linha = `1797118841.${233 + this.squidCache.size}    ${decisao ? (hit ? 0 : 184) : 0} ${src} ${codigo} ${decisao ? 18321 : 3919} ${metodo} ${porta === 443 ? `${dominio}:443` : url} - ${decisao ? (hit ? 'HIER_NONE/-' : `HIER_DIRECT/${dominio}`) : 'HIER_NONE/-'} text/html\n`
    const log = this.no('/var/log/squid/access.log')
    if (log?.t === 'f') log.c += linha
    if (!decisao) {
      if (porta === 443) return { out: '', err: 'curl: (56) CONNECT tunnel failed, response 403\n', cod: 56 }
      return { out: a.includes('-I') ? `HTTP/1.1 403 Forbidden\nServer: squid/5.5\nX-Squid-Error: ERR_ACCESS_DENIED 0\nX-Cache: MISS from ${this.host}\nVia: 1.1 ${this.host} (squid/5.5)\n` : '<h1>ERROR</h1><h2>The requested URL could not be retrieved</h2><p>Access control configuration prevents your request from being allowed at this time.</p>\n', err: '', cod: 0 }
    }
    if (porta === 443) return { out: a.includes('-I') ? 'HTTP/1.1 200 Connection established\n\nHTTP/2 200\ncontent-type: text/html\n' : '<!doctype html><title>ok</title>\n', err: '', cod: 0 }
    return { out: a.includes('-I') ? `HTTP/1.1 200 OK\nContent-Type: text/html\nX-Cache: ${hit ? 'HIT' : 'MISS'} from ${this.host}\nVia: 1.1 ${this.host} (squid/5.5)\n` : '<!doctype html><title>ok</title>\n', err: '', cod: 0 }
  }

  private sftp(a: string[], entrada?: string): R {
    const alvo = a.filter((x) => !x.startsWith('-'))[0] ?? ''
    const [u, h] = alvo.includes('@') ? alvo.split('@') : [this.user, alvo]
    if (!['localhost', '127.0.0.1', this.host].includes(h)) return { out: '', err: `ssh: connect to host ${h} port 22: Connection timed out\nConnection closed\n`, cod: 255 }
    const usr = this.usuarios[u]
    if (!usr) return { out: '', err: `${u}@${h}: Permission denied (publickey,password).\nConnection closed\n`, cod: 255 }
    const unit = this.familia === 'debian' ? 'ssh' : 'sshd'
    // Match Group/User do sshd_config
    let chroot: string | undefined
    let vale = false
    for (const l of (this.ler('/etc/ssh/sshd_config') ?? '').split('\n')) {
      const t = l.replace(/#.*/, '').trim()
      const m = t.match(/^Match\s+(Group|User)\s+(\S+)/i)
      if (m) { vale = m[1].toLowerCase() === 'user' ? m[2].split(',').includes(u) : m[2].split(',').some((g) => this.gruposDe(u).includes(g)); continue }
      const c = t.match(/^ChrootDirectory\s+(\S+)/i)
      if (c && vale) chroot = c[1].replace('%u', u).replace('%h', usr.home)
    }
    const fora = (txt: string) => { this.registrarJ(unit, 2, txt); return { out: '', err: 'Connection closed\n', cod: 255 } }
    if (chroot) {
      const partes = chroot.split('/').filter(Boolean)
      for (let i = 0; i <= partes.length; i++) {
        const cam = '/' + partes.slice(0, i).join('/')
        const n = this.no(cam)
        if (!n || n.t !== 'd') return fora(`fatal: chroot("${chroot}"): No such file or directory [postauth]`)
        const modo = n.modo ?? 0o755
        if ((n.dono ?? 'root') !== 'root' || (modo & 0o022)) return fora(`fatal: bad ownership or modes for chroot directory${i === partes.length ? '' : ' component'} "${cam === '/' ? '/' : cam + (i === partes.length ? '' : '/')}" [postauth]`)
      }
    }
    const raiz = chroot ?? '/'
    let atual = chroot ? '/' : usr.home
    const real = (p: string) => this.abs((raiz === '/' ? '' : raiz) + (p.startsWith('/') ? p : `${atual === '/' ? '' : atual}/${p}`))
    const out = ['Connected to localhost.']
    for (const linha of (entrada ?? '').split('\n').map((x) => x.trim()).filter(Boolean)) {
      out.push(`sftp> ${linha}`)
      const [c, ...ar] = linha.split(/\s+/)
      if (c === 'pwd') out.push(`Remote working directory: ${atual}`)
      else if (c === 'ls') { const n = this.no(real(ar[0] ?? '.')); if (n?.t !== 'd') { out.push(`Can't ls: "${ar[0] ?? atual}" not found`); continue } if (!this.pode(n, 'r', u)) { out.push(`remote readdir("${atual}"): Permission denied`); continue } out.push(Object.keys(n.f).filter((k) => !k.startsWith('.')).join('  ')) }
      else if (c === 'cd') { const alvoC = ar[0]?.startsWith('/') ? ar[0] : `${atual === '/' ? '' : atual}/${ar[0] ?? ''}`; const n = this.no(real(alvoC)); if (n?.t !== 'd') out.push(`stat remote: No such file or directory`); else atual = alvoC.replace(/\/+$/, '') || '/' }
      else if (c === 'put') {
        const conteudo = this.ler(ar[0])
        if (conteudo === undefined) { out.push(`stat ${ar[0]}: No such file or directory`); continue }
        const nomeR = ar[1] ?? ar[0].split('/').pop()!
        const destino = real(nomeR)
        const pai = this.no(destino.slice(0, destino.lastIndexOf('/')) || '/')
        out.push(`Uploading ${ar[0]} to ${atual === '/' ? '' : atual}/${nomeR}`)
        if (!pai || !this.pode(pai, 'w', u) || !this.pode(pai, 'x', u)) { out.push(`dest open "${atual === '/' ? '' : atual}/${nomeR}": Permission denied`); continue }
        this.colocar(destino, { t: 'f', c: conteudo, dono: u, grupo: usr.grupo, modo: 0o644 })
      } else if (c === 'mkdir') { const d = real(ar[0]); const pai = this.no(d.slice(0, d.lastIndexOf('/')) || '/'); if (!pai || !this.pode(pai, 'w', u)) out.push(`remote mkdir "${ar[0]}": Permission denied`); else this.colocar(d, { t: 'd', f: {}, dono: u, modo: 0o755 }) }
      else if (c === 'bye' || c === 'exit' || c === 'quit') break
      else out.push(`Invalid command.`)
    }
    return { out: out.join('\n') + '\n', err: '', cod: 0 }
  }

  // ---------- podman ----------

  private podman(cmd: string, a: string[]): R {
    const ok = (out: string) => ({ out: out && !out.endsWith('\n') ? out + '\n' : out, err: '', cod: 0 })
    const falha = (e: string, cod = 125) => ({ out: '', err: e + '\n', cod })
    if (cmd === 'docker' && !this.servicos.docker) return falha(this.familia === 'debian' ? 'bash: docker: command not found' : 'Emulate Docker CLI using podman. Create /etc/containers/nodocker to quiet msg.\n(use o podman diretamente)', 127)
    const sub = a[0]
    const r = a.slice(1)
    const op = (f: string) => { const i = r.indexOf(f); return i >= 0 ? r[i + 1] : undefined }
    const todos = (f: string) => r.flatMap((x, i) => (r[i - 1] === f ? [x] : []))
    const achar = (n: string) => this.containers.find((c) => c.nome === n || c.id.startsWith(n))
    const baixar = (img: string) => {
      const nc = nomeCompleto(img)
      if (!REGISTRO[nc]) return { erro: `Error: initializing source docker://${nc}: reading manifest ${nc.split(':')[1]} in ${nc.split(':')[0]}: manifest unknown` }
      const log = this.imagens.includes(nc) ? [] : [`Trying to pull ${nc}...`, 'Getting image source signatures', `Copying blob ${REGISTRO[nc].id}a1 done   | `, `Copying blob 2c6d21737d83 done   | `, 'Copying config 7a0e1f2d33 done   | ', 'Writing manifest to image destination', `${REGISTRO[nc].id}${'0d9c1f2a8b3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5'.slice(0, 52)}`]
      if (!this.imagens.includes(nc)) this.imagens.push(nc)
      return { nc, log }
    }
    switch (sub) {
      case 'pull': { const b = baixar(r.filter((x) => !x.startsWith('-'))[0] ?? ''); return 'erro' in b ? falha(b.erro!) : ok(b.log.join('\n')) }
      case 'images': return ok(['REPOSITORY                TAG         IMAGE ID      CREATED      SIZE', ...this.imagens.map((i) => { const [rp, t] = i.split(':'); return `${rp.padEnd(26)}${t.padEnd(12)}${REGISTRO[i].id}  2 weeks ago  ${REGISTRO[i].tam}` })].join('\n'))
      case 'run': {
        const nome = op('--name') ?? ['frosty', 'eager', 'quirky'][this.containers.length % 3] + '_' + ['turing', 'hopper', 'lovelace'][this.containers.length % 3]
        if (achar(nome)) return falha(`Error: creating container storage: the container name "${nome}" is already in use by ${achar(nome)!.id}0c1d2e3f. You have to remove that container to be able to reuse that name: that name is already in use`)
        const valor = new Set(['--name', '-p', '-v', '-e', '--publish', '--volume', '--env', '-w', '--restart'])
        const pos = r.filter((x, i) => !x.startsWith('-') && !valor.has(r[i - 1]))
        const img = pos[0]
        if (!img) return falha('Error: requires at least 1 arg(s), only received 0')
        const portas = [...todos('-p'), ...todos('--publish')].map((p) => p.split(':').map(Number).slice(-2) as [number, number])
        const priv = portas.find(([h]) => h < 1024)
        if (priv && this.user !== 'root') return falha(`Error: rootlessport cannot expose privileged port ${priv[0]}, you can add 'net.ipv4.ip_unprivileged_port_start=${priv[0]}' to /etc/sysctl.conf (currently 1024), or choose a larger port number (>= 1024): listen tcp 0.0.0.0:${priv[0]}: bind: permission denied`)
        const ocupada = portas.find(([h]) => this.escutando.some((e) => e.porta === h))
        if (ocupada) return falha(`Error: rootlessport listen tcp 0.0.0.0:${ocupada[0]}: bind: address already in use`)
        const b = baixar(img)
        if ('erro' in b) return falha(b.erro!)
        const volumes = [...todos('-v'), ...todos('--volume')].map((v) => { const [h, c] = v.split(':'); return [this.abs(h), c] as [string, string] })
        for (const [h] of volumes) if (!this.no(h)) return falha(`Error: statfs ${h}: no such file or directory`)
        const id = (0xa1f3c9 + this.containers.length * 0x1111).toString(16) + 'd2e4b7c1'
        const ct: Container = { id, nome, imagem: b.nc!, portas, volumes, ativo: !r.includes('--rm') || r.includes('-d'), logs: b.nc!.includes('nginx') ? ['/docker-entrypoint.sh: Configuration complete; ready for start up', `2026/12/12 12:20:41 [notice] 1#1: nginx/1.27.3`, '2026/12/12 12:20:41 [notice] 1#1: start worker processes'] : [], camada: {} }
        if (!r.includes('-d')) { if (b.nc!.includes('alpine')) return ok([...b.log, pos.slice(1).join(' ') === 'cat /etc/os-release' ? REGISTRO[b.nc!].os : ''].join('\n')); }
        this.containers.push(ct)
        for (const [h] of portas) this.escutando.push({ proto: 'tcp', addr: '0.0.0.0', porta: h, processo: 'rootlessport' })
        return ok([...b.log, `${id}${'5f0a2b9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1'.slice(0, 50)}`].join('\n'))
      }
      case 'ps': {
        const lista = this.containers.filter((c) => c.ativo || r.includes('-a'))
        return ok(['CONTAINER ID  IMAGE                                  COMMAND               CREATED         STATUS                     PORTS                 NAMES', ...lista.map((c) => `${c.id.slice(0, 12)}  ${c.imagem.padEnd(39)}${(c.imagem.includes('nginx') ? 'nginx -g daemon o...' : 'postgres').padEnd(22)}2 minutes ago   ${(c.ativo ? 'Up 2 minutes' : 'Exited (0) 5 seconds ago').padEnd(27)}${c.portas.map(([h, p]) => `0.0.0.0:${h}->${p}/tcp`).join(', ').padEnd(22)}${c.nome}`)].join('\n'))
      }
      case 'logs': { const c = achar(r.filter((x) => !x.startsWith('-'))[0] ?? ''); return c ? ok(c.logs.join('\n')) : falha(`Error: no container with name or ID "${r[0]}" found: no such container`) }
      case 'exec': {
        const pos = r.filter((x) => !x.startsWith('-'))
        const c = achar(pos[0] ?? '')
        if (!c) return falha(`Error: no container with name or ID "${pos[0]}" found: no such container`)
        if (!c.ativo) return falha(`Error: can only create exec sessions on running containers: container state improper`)
        const [cc, ...ca] = pos.slice(1)
        const arq = (p: string) => { const v = c.volumes.find(([, d]) => p.startsWith(d + '/')); if (v) return this.ler(v[0] + p.slice(v[1].length)); if (c.camada[p] !== undefined) return c.camada[p]; if (p === '/etc/os-release') return REGISTRO[c.imagem].os + '\n'; if (p === '/usr/share/nginx/html/index.html') return '<!DOCTYPE html>\n<title>Welcome to nginx!</title>\n<h1>Welcome to nginx!</h1>\n'; return undefined }
        if (cc === 'cat') { const t = arq(ca[0]); return t === undefined ? falha(`cat: ${ca[0]}: No such file or directory`, 1) : ok(t) }
        if (cc === 'hostname') return ok(c.id.slice(0, 12))
        if (cc === 'ls') { const d = ca[0] ?? '/'; const v = c.volumes.find(([, x]) => x === d.replace(/\/$/, '')); if (v) { const n = this.no(v[0]); return ok(n?.t === 'd' ? Object.keys(n.f).join('\n') : '') } return ok(d.includes('html') ? '50x.html\nindex.html' : 'bin   dev  etc   lib    media  opt   root  sbin  sys  usr\nboot  docker-entrypoint.sh  home  lib64  mnt    proc  run   srv   tmp  var') }
        if (cc === 'sh' && ca[0] === '-c') { const m = ca.slice(1).join(' ').match(/^echo\s+(.+?)\s*>\s*(\S+)$/); if (m) { c.camada[m[2]] = m[1].replace(/^['"]|['"]$/g, '') + '\n'; return ok('') } }
        return ok('')
      }
      case 'stop': { const c = achar(r[0] ?? ''); if (!c) return falha(`Error: no container with name or ID "${r[0]}" found: no such container`); c.ativo = false; this.escutando = this.escutando.filter((e) => !c.portas.some(([h]) => h === e.porta)); return ok(c.nome) }
      case 'start': { const c = achar(r[0] ?? ''); if (!c) return falha(`Error: no container with name or ID "${r[0]}" found: no such container`); c.ativo = true; for (const [h] of c.portas) this.escutando.push({ proto: 'tcp', addr: '0.0.0.0', porta: h, processo: 'rootlessport' }); return ok(c.nome) }
      case 'rm': {
        const nomes = r.filter((x) => !x.startsWith('-'))
        const saida: string[] = []
        for (const n of nomes) {
          const c = achar(n)
          if (!c) return falha(`Error: no container with name or ID "${n}" found: no such container`)
          if (c.ativo && !r.includes('-f')) return falha(`Error: cannot remove container ${c.id} as it is running - running or paused containers cannot be removed without force: container state improper`, 2)
          this.containers = this.containers.filter((x) => x !== c)
          this.escutando = this.escutando.filter((e) => !c.portas.some(([h]) => h === e.porta))
          saida.push(c.nome)
        }
        return ok(saida.join('\n'))
      }
      case 'rmi': { const nc = nomeCompleto(r[0] ?? ''); if (this.containers.some((c) => c.imagem === nc)) return falha(`Error: image used by ${this.containers.find((c) => c.imagem === nc)!.id}: image is in use by a container: consider listing external containers and force-removing image`, 2); this.imagens = this.imagens.filter((i) => i !== nc); return ok(`Untagged: ${nc}\nDeleted: ${REGISTRO[nc]?.id ?? ''}`) }
      case 'port': { const c = achar(r[0] ?? ''); return c ? ok(c.portas.map(([h, p]) => `${p}/tcp -> 0.0.0.0:${h}`).join('\n')) : falha('Error: no such container') }
      case 'system': {
        if (r[0] !== 'df') break
        const usadas = new Set(this.containers.map((c) => c.imagem))
        const total = this.imagens.reduce((s, i) => s + REGISTRO[i].mb, 0)
        const livre = this.imagens.filter((i) => !usadas.has(i)).reduce((s, i) => s + REGISTRO[i].mb, 0)
        return ok(`TYPE           TOTAL       ACTIVE      SIZE        RECLAIMABLE\nImages         ${String(this.imagens.length).padEnd(12)}${String(usadas.size).padEnd(12)}${(total.toFixed(1) + 'MB').padEnd(12)}${livre.toFixed(1)}MB (${total ? Math.round((livre / total) * 100) : 0}%)\nContainers     ${String(this.containers.length).padEnd(12)}${String(this.containers.filter((c) => c.ativo).length).padEnd(12)}${(this.containers.length * 1.1).toFixed(1)}kB       0B (0%)\nLocal Volumes  0           0           0B          0B (0%)`)
      }
      case 'image': {
        if (r[0] !== 'prune') break
        const usadas = new Set(this.containers.map((c) => c.imagem))
        const fora = r.includes('-a') ? this.imagens.filter((i) => !usadas.has(i)) : []
        this.imagens = this.imagens.filter((i) => !fora.includes(i))
        return ok(fora.map((i) => REGISTRO[i].id + 'e9c1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9').join('\n'))
      }
      case 'inspect': { const c = achar(r.filter((x) => !x.startsWith('-'))[0] ?? ''); if (!c) return falha('Error: no such object'); return ok(JSON.stringify([{ Id: c.id, Name: c.nome, Image: c.imagem, State: { Running: c.ativo }, Mounts: c.volumes.map(([s, d]) => ({ Type: 'bind', Source: s, Destination: d })) }], null, 4)) }
      case 'version': return ok('Client:       Podman Engine\nVersion:      5.2.2\nAPI Version:  5.2.2\nGo Version:   go1.22.7\nOS/Arch:      linux/amd64')
    }
    return falha(`Error: unrecognized command \`${cmd} ${sub ?? ''}\`\nTry '${cmd} --help' for more information`)
  }

  private curlContainer(c: Container, a: string[], caminho: string): R {
    const v = c.volumes.find(([, d]) => d === '/usr/share/nginx/html' || d === '/usr/local/apache2/htdocs')
    const arq = caminho === '/' ? '/index.html' : caminho
    const corpo = v ? this.ler(v[0] + arq) : arq === '/index.html' ? '<!DOCTYPE html>\n<title>Welcome to nginx!</title>\n<h1>Welcome to nginx!</h1>\n' : undefined
    const cod = corpo === undefined ? 404 : 200
    c.logs.push(`10.88.0.1 - - ${DATA_LOG} "${a.includes('-I') ? 'HEAD' : 'GET'} ${caminho} HTTP/1.1" ${cod} ${corpo?.length ?? 153} "-" "curl/7.76.1" "-"`)
    if (a.includes('-I')) return { out: `HTTP/1.1 ${cod} ${cod === 200 ? 'OK' : 'Not Found'}\nServer: nginx/1.27.3\nDate: Sat, 12 Dec 2026 12:20:41 GMT\nContent-Type: text/html\nContent-Length: ${corpo?.length ?? 153}\n`, err: '', cod: 0 }
    return { out: corpo ?? '<html>\n<head><title>404 Not Found</title></head>\n<body>\n<center><h1>404 Not Found</h1></center>\n</body>\n</html>\n', err: '', cod: 0 }
  }
}
