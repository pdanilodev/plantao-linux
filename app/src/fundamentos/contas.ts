import { modoDe, ShellAula, type ArquivoInicial, type No, type PaginaMan } from './shell'

/**
 * Um shell com usuários, grupos e permissões de verdade: cada leitura, escrita e
 * entrada em pasta é conferida contra o dono, o grupo, os bits rwx, os bits especiais
 * e as ACLs. O sudo lê o /etc/sudoers e o /etc/sudoers.d, e registra tudo no log.
 */

interface Usuario {
  uid: number
  grupo: string
  home: string
  shell: string
  nome: string
  senha: 'ok' | 'nenhuma' | 'travada'
  maxDias: number
  expira?: string
}

export interface OpcoesContas {
  host?: string
  cwd?: string
  usuario?: string
  familia?: 'debian' | 'rocky'
  arquivos?: Record<string, ArquivoInicial | string>
  /** Contas extras, além de root, do sistema e da marina. */
  usuarios?: Record<string, { uid?: number; grupos?: string[]; nome?: string; shell?: string; senha?: Usuario['senha'] }>
  grupos?: Record<string, number>
  /** Linhas a mais no /etc/sudoers. */
  sudoers?: string[]
  /** Arquivos em /etc/sudoers.d (nome → conteúdo). */
  sudoersD?: Record<string, string>
  man?: PaginaMan[]
}

const ESPECIAIS = { s1: 0o4000, s2: 0o2000, t: 0o1000 }
const BITS = { r: 4, w: 2, x: 1 } as const

export const modoTexto = (n: No, m = n.t === 'l' ? 0o777 : (n as { modo?: number }).modo ?? (n.t === 'd' ? 0o755 : 0o644)) => {
  const tipo = n.t === 'd' ? 'd' : n.t === 'l' ? 'l' : '-'
  const tri = (v: number, esp: boolean, letra: string) => `${v & 4 ? 'r' : '-'}${v & 2 ? 'w' : '-'}${esp ? (v & 1 ? letra : letra.toUpperCase()) : v & 1 ? 'x' : '-'}`
  return tipo + tri((m >> 6) & 7, !!(m & ESPECIAIS.s1), 's') + tri((m >> 3) & 7, !!(m & ESPECIAIS.s2), 's') + tri(m & 7, !!(m & ESPECIAIS.t), 't')
}

export class ShellContas extends ShellAula {
  familia: 'debian' | 'rocky'
  usuarios: Record<string, Usuario> = {}
  grupos: Record<string, { gid: number; membros: string[] }> = {}
  umask = 0o022
  private pilha: { user: string; cwd: string; home: string }[] = []
  private relogio = 0

  constructor(o: OpcoesContas = {}) {
    super({ host: o.host, cwd: o.cwd, arquivos: o.arquivos, man: o.man })
    this.familia = o.familia ?? 'debian'
    const deb = this.familia === 'debian'
    const admin = deb ? 'sudo' : 'wheel'
    const g = (nome: string, gid: number) => (this.grupos[nome] = { gid, membros: [] })
    g('root', 0)
    g(admin, deb ? 27 : 10)
    g(deb ? 'shadow' : 'adm', deb ? 42 : 4)
    g(deb ? 'www-data' : 'apache', deb ? 33 : 48)
    g('users', 100)
    for (const [k, v] of Object.entries(o.grupos ?? {})) g(k, v)
    const u = (nome: string, uid: number, extra: Partial<Usuario> = {}) => {
      if (!this.grupos[extra.grupo ?? nome]) g(extra.grupo ?? nome, uid)
      this.usuarios[nome] = { uid, grupo: nome, home: `/home/${nome}`, shell: '/bin/bash', nome: '', senha: 'ok', maxDias: 99999, ...extra }
    }
    u('root', 0, { home: '/root', senha: deb ? 'travada' : 'ok' })
    u(deb ? 'www-data' : 'apache', deb ? 33 : 48, { home: deb ? '/var/www' : '/usr/share/httpd', shell: '/usr/sbin/nologin', senha: 'travada' })
    u('marina', 1000, { nome: 'Marina Souza' })
    this.grupos[admin].membros.push('marina')
    let proximo = 1001
    for (const [nome, v] of Object.entries(o.usuarios ?? {})) {
      u(nome, v.uid ?? proximo++, { nome: v.nome ?? '', shell: v.shell ?? '/bin/bash', senha: v.senha ?? 'ok' })
      for (const gr of v.grupos ?? []) { this.grupos[gr] ??= { gid: 1100 + Object.keys(this.grupos).length, membros: [] }; this.grupos[gr].membros.push(nome) }
      this.mkdirp(`/home/${nome}`, nome)
    }
    this.mkdirp('/etc/sudoers.d')
    this.colocar('/etc/sudoers', { t: 'f', c: [
      '# Arquivo do sudo. Edite com visudo, nunca direto.',
      'Defaults\tenv_reset',
      'root\tALL=(ALL:ALL) ALL',
      deb ? '%sudo\tALL=(ALL:ALL) ALL' : '%wheel\tALL=(ALL)\tALL',
      ...(o.sudoers ?? []),
      '@includedir /etc/sudoers.d',
      '',
    ].join('\n'), dono: 'root', modo: 0o440 })
    for (const [k, v] of Object.entries(o.sudoersD ?? {})) this.colocar(`/etc/sudoers.d/${k}`, { t: 'f', c: v, dono: 'root', modo: 0o440 })
    this.colocar('/etc/skel/.bashrc', { t: 'f', c: '# ~/.bashrc\nalias ll="ls -l"\n', dono: 'root' })
    this.colocar('/etc/skel/.profile', { t: 'f', c: '# ~/.profile\n', dono: 'root' })
    // Permissões do sistema que importam nas aulas.
    this.mkdirp('/root', 'root')
    this.fixar('/root', 0o700)
    this.fixar('/tmp', 0o1777)
    this.fixar('/etc/sudoers.d', 0o750)
    this.mkdirp('/var/log')
    const logAuth = deb ? '/var/log/auth.log' : '/var/log/secure'
    const existente = this.no(logAuth)
    this.colocar(logAuth, { t: 'f', c: existente?.t === 'f' ? existente.c : '', dono: deb ? 'syslog' : 'root', grupo: 'adm', modo: 0o640 })
    for (const nome of Object.keys(this.usuarios)) {
      const n = this.no(this.usuarios[nome].home)
      if (n?.t === 'd' && nome !== 'root' && this.usuarios[nome].home.startsWith('/home/')) { n.dono = nome; n.modo = deb ? 0o755 : 0o700 }
    }
    // Todo nó existente ganha um modo; a partir daqui, nó sem modo é nó novo.
    this.andarNos(this.raiz, (n) => {
      if (n.t === 'l') return
      n.modo ??= n.t === 'f' && n.perm ? modoDe(n.perm) : n.t === 'd' ? 0o755 : 0o644
      n.dono ??= 'root'
    })
    this.sincronizar()
    if (o.usuario && o.usuario !== 'marina') this.virar(o.usuario)
    else this.vars.HOME = '/home/marina'
  }

  private fixar(c: string, modo: number, dono = 'root') {
    this.mkdirp(c)
    const n = this.no(c)
    if (n && n.t !== 'l') { n.modo = modo; n.dono = dono }
  }

  // ---------- contas ----------

  gruposDe(u: string) {
    const prim = this.usuarios[u]?.grupo
    return [prim, ...Object.entries(this.grupos).filter(([g, v]) => g !== prim && v.membros.includes(u)).map(([g]) => g)].filter(Boolean) as string[]
  }

  private idDe(u: string) {
    const x = this.usuarios[u]
    const gs = this.gruposDe(u)
    return `uid=${x.uid}(${u}) gid=${this.grupos[x.grupo].gid}(${x.grupo}) groups=${gs.map((g) => `${this.grupos[g].gid}(${g})`).join(',')}`
  }

  /** Reescreve /etc/passwd, /etc/group e /etc/shadow a partir das contas. */
  private sincronizar() {
    const ordem = Object.entries(this.usuarios).sort((a, b) => a[1].uid - b[1].uid)
    const passwd = ordem.map(([n, u]) => `${n}:x:${u.uid}:${this.grupos[u.grupo].gid}:${u.nome}:${u.home}:${u.shell}`).join('\n') + '\n'
    const group = Object.entries(this.grupos).sort((a, b) => a[1].gid - b[1].gid).map(([g, v]) => `${g}:x:${v.gid}:${v.membros.join(',')}`).join('\n') + '\n'
    const shadow = ordem.map(([n, u]) => `${n}:${u.senha === 'ok' ? '$y$j9T$Qm1…(hash)' : u.senha === 'travada' ? (n === 'root' || u.shell.endsWith('nologin') ? '*' : '!$y$j9T$Qm1…(hash)') : '!'}:20433:0:${u.maxDias}:7:::${u.expira ? 20800 : ''}`).join('\n') + '\n'
    const por = (c: string, conteudo: string, modo: number, grupo = 'root') => {
      const n = this.no(c)
      if (n?.t === 'f') n.c = conteudo
      else this.colocar(c, { t: 'f', c: conteudo, dono: 'root', grupo, modo })
    }
    por('/etc/passwd', passwd, 0o644)
    por('/etc/group', group, 0o644)
    por('/etc/shadow', shadow, this.familia === 'debian' ? 0o640 : 0o000, this.familia === 'debian' ? 'shadow' : 'root')
  }

  private virar(u: string, login = true) {
    this.pilha.push({ user: this.user, cwd: this.cwd, home: this.vars.HOME })
    this.user = u
    this.vars.USER = u
    this.vars.HOME = this.usuarios[u].home
    if (login && this.no(this.usuarios[u].home)) this.cwd = this.usuarios[u].home
  }

  override prompt() {
    const p = super.prompt()
    return this.user === 'root' ? p.replace(/\$ $/, '# ') : p
  }

  // ---------- permissões ----------

  private donoDe(n: No) { return n.t === 'l' ? 'root' : n.dono ?? 'root' }
  private grupoDe(n: No) { return n.t === 'l' ? 'root' : n.grupo ?? this.usuarios[this.donoDe(n)]?.grupo ?? 'root' }
  private modo(n: No) { return n.t === 'l' ? 0o777 : n.modo ?? (n.t === 'd' ? 0o755 : 0o644) }

  /** O usuário atual pode r, w ou x neste nó? */
  pode(n: No, bit: 'r' | 'w' | 'x', u = this.user) {
    const m = this.modo(n)
    const b = BITS[bit]
    if (u === 'root') return bit !== 'x' || n.t === 'd' || !!(m & 0o111)
    if (this.donoDe(n) === u) return !!((m >> 6) & b)
    const acl = n.t !== 'l' ? n.acl : undefined
    if (acl?.[`u:${u}`] !== undefined) return acl[`u:${u}`].includes(bit)
    const gs = this.gruposDe(u)
    const porAcl = acl ? Object.entries(acl).filter(([k]) => k.startsWith('g:') && gs.includes(k.slice(2))) : []
    if (gs.includes(this.grupoDe(n)) || porAcl.length) return ((gs.includes(this.grupoDe(n)) && !!((m >> 3) & b)) || porAcl.some(([, v]) => v.includes(bit)))
    return !!(m & b)
  }

  /** Para chegar em c, é preciso x em todas as pastas do caminho. */
  protected atravessa(c: string) {
    const ps = this.partes(c)
    for (let i = 0; i < ps.length + (this.no(c)?.t === 'd' ? 1 : 0); i++) {
      const d = this.no('/' + ps.slice(0, i).join('/'))
      if (d && !this.pode(d, 'x')) return false
    }
    return true
  }

  private paiDe(c: string) { return c.slice(0, c.lastIndexOf('/')) || '/' }

  protected override negaEscrita(c: string) {
    const n = this.no(c)
    if (!this.atravessa(c)) return true
    if (n) return !this.pode(n, 'w')
    const pai = this.no(this.paiDe(c))
    return !!pai && !(this.pode(pai, 'w') && this.pode(pai, 'x'))
  }

  protected override colunas(n: No, _cam: string) {
    const acl = n.t !== 'l' && n.acl && Object.keys(n.acl).length ? '+' : ''
    return `${modoTexto(n)}${acl} ${this.ligacoes(n)} ${this.donoDe(n).padEnd(6)} ${this.grupoDe(n).padEnd(6)}`
  }

  /** Nós criados agora: dono, grupo (ou o da pasta com SGID) e o modo com a umask. */
  private normalizar() {
    const visitar = (n: No, pai?: No) => {
      if (n.t === 'l') return
      if (n.modo === undefined) {
        n.dono = n.dono && this.usuarios[n.dono] ? n.dono : this.user
        const sgid = pai && pai.t === 'd' && (pai.modo ?? 0) & 0o2000
        n.grupo ??= sgid ? this.grupoDe(pai!) : this.usuarios[n.dono]?.grupo
        n.modo = ((n.t === 'd' ? 0o777 : 0o666) & ~this.umask) | (n.t === 'd' && sgid ? 0o2000 : 0)
      }
      if (n.t === 'd') for (const f of Object.values(n.f)) visitar(f, n)
    }
    visitar(this.raiz)
  }

  // ---------- sudoers ----------

  private regrasSudo() {
    const fontes = [this.ler('/etc/sudoers') ?? '']
    const d = this.no('/etc/sudoers.d')
    if (d?.t === 'd') for (const [k, f] of Object.entries(d.f)) if (f.t === 'f' && !k.includes('.') && !k.endsWith('~')) fontes.push(f.c)
    return fontes.join('\n').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !l.startsWith('@') && !l.startsWith('Defaults'))
      .map((l) => {
        const m = l.match(/^(\S+)\s+\S+=\(([^)]*)\)\s*(NOPASSWD:\s*)?(.+)$/)
        return m ? { quem: m[1], como: m[2].split(':')[0], cmds: m[4].split(',').map((x) => x.trim()), linha: l } : undefined
      }).filter(Boolean) as { quem: string; como: string; cmds: string[]; linha: string }[]
  }

  /** Uma linha inválida em qualquer arquivo do sudoers derruba o sudo inteiro. */
  private erroSudoers() {
    const arqs = ['/etc/sudoers']
    const d = this.no('/etc/sudoers.d')
    if (d?.t === 'd') for (const k of Object.keys(d.f)) if (!k.includes('.') && !k.endsWith('~')) arqs.push(`/etc/sudoers.d/${k}`)
    for (const c of arqs) {
      const ls = (this.ler(c) ?? '').split('\n')
      const i = ls.findIndex((l) => { const x = l.trim(); return !!x && !x.startsWith('#') && !x.startsWith('@') && !x.startsWith('Defaults') && !/^\S+\s+\S+=\([^)]*\)\s*(NOPASSWD:\s*)?\S.*$/.test(x) })
      if (i >= 0) return { arq: c, linha: i + 1 }
    }
    return undefined
  }

  private sudoPermite(u: string, comando: string[], como = 'root') {
    const gs = this.gruposDe(u)
    const completo = [`/usr/bin/${comando[0]}`, ...comando.slice(1)].join(' ')
    return this.regrasSudo().some((r) => {
      const ehDele = r.quem === u || (r.quem.startsWith('%') && gs.includes(r.quem.slice(1)))
      const comoOk = r.como === 'ALL' || r.como === como
      const cmdOk = r.cmds.some((c) => c === 'ALL' || completo === c || (!c.includes(' ') && completo.startsWith(c + ' ')) || completo === c.replace(/^\/bin\//, '/usr/bin/'))
      return ehDele && comoOk && cmdOk
    })
  }

  private registrar(texto: string) {
    const log = this.familia === 'debian' ? '/var/log/auth.log' : '/var/log/secure'
    const n = this.no(log)
    this.relogio += 1
    const hora = `09:${String(14 + Math.floor(this.relogio / 60)).padStart(2, '0')}:${String(27 + (this.relogio % 30)).padStart(2, '0')}`
    if (n?.t === 'f') n.c += `Dec 12 ${hora} ${this.host} ${texto}\n`
  }

  // ---------- comandos ----------

  protected override comando(args: string[], entrada?: string): { out: string; err: string; cod: number } {
    const r = this.comandoContas(args, entrada)
    this.normalizar()
    return r
  }

  private comandoContas(args: string[], entrada?: string): { out: string; err: string; cod: number } {
    const [cmd, ...a] = args
    const ok = (out: string) => ({ out: out && !out.endsWith('\n') ? out + '\n' : out, err: '', cod: 0 })
    const falha = (e: string, cod = 1) => ({ out: '', err: e.endsWith('\n') ? e : e + '\n', cod })
    const naoOp = a.filter((x) => !x.startsWith('-'))
    const ehRoot = this.user === 'root'
    const semRoot = (c: string) => falha(`${c}: Permission denied.\n${c}: cannot lock /etc/passwd; try again later.`)
    const existe = (u: string) => !!this.usuarios[u]

    // Rodar um script pelo caminho: precisa de x.
    if (cmd.includes('/')) {
      const c = this.abs(cmd)
      const n = this.no(c)
      if (!n) return falha(`bash: ${cmd}: No such file or directory`, 127)
      if (n.t === 'd') return falha(`bash: ${cmd}: Is a directory`, 126)
      if (!this.atravessa(c) || !this.pode(n, 'x') || !this.pode(n, 'r')) return falha(`bash: ${cmd}: Permission denied`, 126)
      const corpo = n.t === 'f' ? n.c.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#')) : []
      return ok(corpo.map((l) => this.rodar(' ' + l)).join(''))
    }

    switch (cmd) {
      case 'sudo': {
        let como = 'root'
        const resto = [...a]
        if (resto[0] === '-u') { como = resto[1]; resto.splice(0, 2) }
        if (resto[0] === '-l') {
          const regras = this.regrasSudo().filter((r) => r.quem === this.user || (r.quem.startsWith('%') && this.gruposDe(this.user).includes(r.quem.slice(1))))
          if (!regras.length) return falha(`Sorry, user ${this.user} may not run sudo on ${this.host}.`)
          return ok(`User ${this.user} may run the following commands on ${this.host}:\n${regras.map((r) => `    (${r.como}) ${r.cmds.join(', ')}`).join('\n')}`)
        }
        const quebrado = this.erroSudoers()
        if (quebrado) return falha(`sudo: parse error in ${quebrado.arq} near line ${quebrado.linha}\nsudo: no valid sudoers sources found, quitting\nsudo: error initializing audit plugin sudoers_audit`)
        const login = resto[0] === '-i' || (resto[0] === 'su' && (resto[1] === '-' || resto[1] === undefined))
        const real = login ? [this.familia === 'debian' ? 'bash' : 'bash'] : resto
        if (!real.length) return falha('usage: sudo -h | -K | -k | -V\nusage: sudo [-u user] command')
        if (this.user !== 'root' && !this.sudoPermite(this.user, login ? ['su'] : real, como) && !(login && this.sudoPermite(this.user, ['ALL'], como))) {
          const todas = this.regrasSudo().some((r) => r.quem === this.user || (r.quem.startsWith('%') && this.gruposDe(this.user).includes(r.quem.slice(1))))
          this.registrar(`sudo: ${this.user} : ${todas ? 'command not allowed' : 'user NOT in sudoers'} ; TTY=pts/0 ; PWD=${this.cwd} ; USER=${como} ; COMMAND=/usr/bin/${real.join(' ')}`)
          return falha(todas
            ? `Sorry, user ${this.user} is not allowed to execute '/usr/bin/${real.join(' ')}' as ${como} on ${this.host}.`
            : `${this.user} is not in the sudoers file.${this.familia === 'debian' ? '' : '  This incident will be reported.'}`)
        }
        this.registrar(`sudo: ${this.user.padStart(8)} : TTY=pts/0 ; PWD=${this.cwd} ; USER=${como} ; COMMAND=/usr/bin/${login ? 'bash' : real.join(' ')}`)
        if (login) { this.virar(como); return ok('') }
        const antes = this.user
        this.user = como
        const r = this.comando(real, entrada)
        this.user = antes
        return r
      }
      case 'su': {
        const alvo = naoOp[0] ?? 'root'
        if (!existe(alvo)) return falha(`su: user ${alvo} does not exist or the user entry does not contain all the required fields`)
        if (this.user !== 'root' && this.usuarios[alvo].senha !== 'ok') return falha('Password: \nsu: Authentication failure')
        if (this.usuarios[alvo].shell.endsWith('nologin')) return falha('This account is currently not available.')
        this.registrar(`su: (to ${alvo}) ${this.user} on pts/0`)
        this.virar(alvo, a.includes('-') || a.includes('-l'))
        return ok(this.user !== 'root' ? '' : '')
      }
      case 'exit':
      case 'logout': {
        const v = this.pilha.pop()
        if (!v) return ok('logout\n(no terminal de prática a sessão continua aberta)')
        this.user = v.user
        this.cwd = v.cwd
        this.vars.HOME = v.home
        this.vars.USER = v.user
        return ok('logout')
      }
      case 'systemctl': {
        const [acao, unit] = naoOp
        const nome = (unit ?? '').replace(/\.service$/, '')
        if (acao === 'status') return ok(`● ${nome}.service - ${nome}\n     Loaded: loaded (/lib/systemd/system/${nome}.service; enabled)\n     Active: active (running) since Fri 2026-12-11 08:00:02 -03`)
        if (['restart', 'start', 'stop', 'reload', 'enable'].includes(acao)) {
          if (!ehRoot) return falha(`Failed to ${acao} ${nome}.service: Access denied\nSee system logs and 'systemctl status ${nome}.service' for details.`)
          return ok('')
        }
        return falha(`Unknown command verb ${acao}.`)
      }
      case 'visudo': {
        if (!ehRoot) return falha('visudo: /etc/sudoers: Permission denied')
        const soletras = a.filter((x) => /^-[a-z]+$/.test(x)).join('')
        if (!soletras.includes('c')) return falha('visudo: no terminal de prática não há editor de tela cheia. Escreva a regra num arquivo em /etc/sudoers.d com tee e confira com visudo -cf.')
        const iF = a.findIndex((x) => /^-[a-z]*f$/.test(x))
        const arqs = iF >= 0 ? [a[iF + 1]] : ['/etc/sudoers', ...Object.keys((this.no('/etc/sudoers.d') as { f?: Record<string, No> })?.f ?? {}).map((k) => `/etc/sudoers.d/${k}`)]
        const out: string[] = []
        for (const c of arqs) {
          const t = this.ler(c)
          if (t === undefined) return falha(`visudo: unable to open ${c}: No such file or directory`)
          const ruim = t.split('\n').findIndex((l) => { const x = l.trim(); return !!x && !x.startsWith('#') && !x.startsWith('@') && !x.startsWith('Defaults') && !/^\S+\s+\S+=\([^)]*\)\s*(NOPASSWD:\s*)?\S.*$/.test(x) })
          if (ruim >= 0) return falha(`${c}:${ruim + 1}:${(t.split('\n')[ruim].indexOf('=') + 2) || 1}: syntax error\n${t.split('\n')[ruim]}`)
          const n = this.no(c)
          out.push(`${c}: parsed OK${n && n.t !== 'l' && (n.modo ?? 0) & 0o022 ? `\n${c}: bad permissions, should be mode 0440` : ''}`)
        }
        return ok(out.join('\n'))
      }
      case 'whoami': return ok(this.user)
      case 'id': {
        const u = naoOp[0] ?? this.user
        if (!existe(u)) return falha(`id: '${u}': no such user`)
        if (a.includes('-un')) return ok(u)
        if (a.includes('-Gn')) return ok(this.gruposDe(u).join(' '))
        return ok(this.idDe(u))
      }
      case 'groups': {
        const us = naoOp.length ? naoOp : [this.user]
        return ok(us.map((u) => (existe(u) ? `${naoOp.length ? `${u} : ` : ''}${this.gruposDe(u).join(' ')}` : `groups: '${u}': no such user`)).join('\n'))
      }
      case 'getent': {
        const [base, chave] = naoOp
        const linhas = (this.ler(base === 'group' ? '/etc/group' : '/etc/passwd') ?? '').trim().split('\n')
        if (base !== 'passwd' && base !== 'group') return falha(`Unknown database: ${base}`)
        const sel = chave ? linhas.filter((l) => l.split(':')[0] === chave) : linhas
        return sel.length ? ok(sel.join('\n')) : { out: '', err: '', cod: 2 }
      }
      case 'useradd':
      case 'adduser': {
        if (!ehRoot) return semRoot(cmd)
        const nome = a.filter((x, i) => !x.startsWith('-') && !['-s', '-G', '-c', '-u', '-d', '-g'].includes(a[i - 1]))[0]
        if (!nome) return falha(`Usage: ${cmd} [options] LOGIN`)
        if (existe(nome)) return falha(`${cmd}: user '${nome}' already exists`, 9)
        const op = (f: string) => { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : undefined }
        const extras = (op('-G') ?? '').split(',').filter(Boolean)
        for (const gr of extras) if (!this.grupos[gr]) return falha(`${cmd}: group '${gr}' does not exist`, 6)
        const uid = Number(op('-u') ?? Math.max(999, ...Object.values(this.usuarios).map((u) => (u.uid < 60000 ? u.uid : 0))) + 1)
        const criaHome = cmd === 'adduser' || a.includes('-m') || (this.familia === 'rocky' && !a.includes('-M'))
        if (!this.grupos[nome]) this.grupos[nome] = { gid: uid, membros: [] }
        this.usuarios[nome] = { uid, grupo: op('-g') ?? nome, home: op('-d') ?? `/home/${nome}`, shell: op('-s') ?? (this.familia === 'debian' && cmd === 'useradd' ? '/bin/sh' : '/bin/bash'), nome: op('-c') ?? '', senha: 'nenhuma', maxDias: 99999 }
        for (const gr of extras) this.grupos[gr].membros.push(nome)
        if (criaHome) {
          const h = this.usuarios[nome].home
          this.mkdirp(h, nome)
          const hn = this.no(h)
          if (hn?.t === 'd') { hn.dono = nome; hn.grupo = nome; hn.modo = this.familia === 'debian' ? 0o755 : 0o700 }
          for (const f of ['.bashrc', '.profile']) this.colocar(`${h}/${f}`, { t: 'f', c: this.ler(`/etc/skel/${f}`) ?? '', dono: nome, grupo: nome, modo: 0o644 })
        }
        this.sincronizar()
        return ok(cmd === 'adduser' ? `Adding user \`${nome}' ...\nAdding new group \`${nome}' (${uid}) ...\nAdding new user \`${nome}' (${uid}) with group \`${nome}' ...\nCreating home directory \`/home/${nome}' ...\nCopying files from \`/etc/skel' ...\n(no terminal de prática, a senha é definida depois com passwd)` : '')
      }
      case 'usermod': {
        if (!ehRoot) return semRoot(cmd)
        const nome = a[a.length - 1]
        if (!existe(nome)) return falha(`usermod: user '${nome}' does not exist`, 6)
        const iG = a.findIndex((x) => x === '-G' || x === '-aG' || x === '-Ga')
        if (iG >= 0) {
          const lista = a[iG + 1].split(',')
          for (const gr of lista) if (!this.grupos[gr]) return falha(`usermod: group '${gr}' does not exist`, 6)
          const anexar = a[iG] !== '-G' || a.includes('-a')
          if (!anexar) for (const g of Object.values(this.grupos)) g.membros = g.membros.filter((m) => m !== nome)
          for (const gr of lista) if (!this.grupos[gr].membros.includes(nome)) this.grupos[gr].membros.push(nome)
        }
        const op = (f: string) => { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : undefined }
        if (a.includes('-L')) this.usuarios[nome].senha = 'travada'
        if (a.includes('-U') && this.usuarios[nome].senha === 'travada') this.usuarios[nome].senha = 'ok'
        if (op('-s')) this.usuarios[nome].shell = op('-s')!
        if (op('-c')) this.usuarios[nome].nome = op('-c')!
        if (op('-g')) { if (!this.grupos[op('-g')!]) return falha(`usermod: group '${op('-g')}' does not exist`, 6); this.usuarios[nome].grupo = op('-g')! }
        this.sincronizar()
        return ok('')
      }
      case 'userdel':
      case 'deluser': {
        if (!ehRoot) return semRoot(cmd)
        const nome = naoOp[0]
        if (!existe(nome)) return falha(`${cmd}: user '${nome}' does not exist`, 6)
        const home = this.usuarios[nome].home
        delete this.usuarios[nome]
        for (const g of Object.values(this.grupos)) g.membros = g.membros.filter((m) => m !== nome)
        if (this.grupos[nome] && !Object.values(this.usuarios).some((u) => u.grupo === nome)) delete this.grupos[nome]
        if (a.includes('-r') || a.includes('--remove-home')) this.tirar(home)
        this.sincronizar()
        return ok('')
      }
      case 'groupadd': {
        if (!ehRoot) return semRoot(cmd)
        const nome = naoOp[0]
        if (this.grupos[nome]) return falha(`groupadd: group '${nome}' already exists`, 9)
        this.grupos[nome] = { gid: 1000 + Object.keys(this.grupos).length * 3, membros: [] }
        this.sincronizar()
        return ok('')
      }
      case 'gpasswd': {
        if (!ehRoot) return falha('gpasswd: Permission denied.')
        const [u, g] = naoOp
        if (!this.grupos[g]) return falha(`gpasswd: group '${g}' does not exist in /etc/group`)
        if (a.includes('-a')) { if (!this.grupos[g].membros.includes(u)) this.grupos[g].membros.push(u); this.sincronizar(); return ok(`Adding user ${u} to group ${g}`) }
        if (a.includes('-d')) { this.grupos[g].membros = this.grupos[g].membros.filter((m) => m !== u); this.sincronizar(); return ok(`Removing user ${u} from group ${g}`) }
        return falha('Usage: gpasswd [option] GROUP')
      }
      case 'passwd': {
        const nome = naoOp[0] ?? this.user
        if (!existe(nome)) return falha(`passwd: user '${nome}' does not exist`)
        if (nome !== this.user && !ehRoot) return falha(`passwd: You may not view or modify password information for ${nome}.`)
        const u = this.usuarios[nome]
        if (a.includes('-S')) return ok(`${nome} ${u.senha === 'ok' ? 'P' : u.senha === 'travada' ? 'L' : 'NP'} 12/11/2026 0 ${u.maxDias} 7 -1`)
        if (a.includes('-l')) { if (!ehRoot) return falha('passwd: Permission denied.'); u.senha = 'travada'; this.sincronizar(); return ok('passwd: password changed.') }
        if (a.includes('-u')) { if (!ehRoot) return falha('passwd: Permission denied.'); u.senha = 'ok'; this.sincronizar(); return ok('passwd: password changed.') }
        if (a.includes('-e')) { if (!ehRoot) return falha('passwd: Permission denied.'); return ok('passwd: password changed.\n(no próximo login, a pessoa vai ter que trocar a senha)') }
        u.senha = 'ok'
        this.sincronizar()
        return ok(`${nome === this.user && !ehRoot ? `Changing password for ${nome}.\nCurrent password: \n` : ''}New password: \nRetype new password: \n(no terminal de prática a senha é aceita sem digitar)\npasswd: password updated successfully`)
      }
      case 'chage': {
        const nome = naoOp[naoOp.length - 1]
        if (!existe(nome)) return falha(`chage: user '${nome}' does not exist in /etc/passwd`)
        if (!ehRoot && (nome !== this.user || !a.includes('-l'))) return falha('chage: Permission denied.')
        const u = this.usuarios[nome]
        const iM = a.indexOf('-M')
        if (iM >= 0) { u.maxDias = Number(a[iM + 1]); this.sincronizar(); return ok('') }
        const iE = a.indexOf('-E')
        if (iE >= 0) { u.expira = a[iE + 1]; this.sincronizar(); return ok('') }
        return ok([
          `Last password change\t\t\t\t\t: Dec 11, 2026`,
          `Password expires\t\t\t\t\t: ${u.maxDias >= 99999 ? 'never' : `${u.maxDias} days after Dec 11, 2026`}`,
          `Password inactive\t\t\t\t\t: never`,
          `Account expires\t\t\t\t\t\t: ${u.expira ?? 'never'}`,
          `Minimum number of days between password change\t\t: 0`,
          `Maximum number of days between password change\t\t: ${u.maxDias}`,
          `Number of days of warning before password expires\t: 7`,
        ].join('\n'))
      }
      case 'umask': {
        if (!naoOp.length) return ok(a.includes('-S') ? `u=${'rwx'.split('').filter((_, i) => !((this.umask >> 6) & (4 >> i))).join('')},g=${'rwx'.split('').filter((_, i) => !((this.umask >> 3) & (4 >> i))).join('')},o=${'rwx'.split('').filter((_, i) => !(this.umask & (4 >> i))).join('')}` : this.umask.toString(8).padStart(4, '0'))
        if (!/^[0-7]{3,4}$/.test(naoOp[0])) return falha(`bash: umask: ${naoOp[0]}: octal number out of range`)
        this.umask = parseInt(naoOp[0], 8)
        return ok('')
      }
      case 'chmod': {
        const recursivo = a.includes('-R')
        const [modoTxt, ...alvos] = a.filter((x) => x !== '-R' && x !== '-v')
        if (!modoTxt || !alvos.length) return falha("chmod: missing operand\nTry 'chmod --help' for more information.")
        let err = ''
        for (const x of alvos) {
          const c = this.abs(x)
          const lista: No[] = []
          if (recursivo) this.andar(c, (_, n) => lista.push(n))
          else { const n = this.no(c); if (n) lista.push(n) }
          if (!lista.length) { err += `chmod: cannot access '${x}': No such file or directory\n`; continue }
          for (const n of lista) {
            if (n.t === 'l') continue
            if (!ehRoot && this.donoDe(n) !== this.user) { err += `chmod: changing permissions of '${x}': Operation not permitted\n`; break }
            const novo = aplicarModo(modoTxt, n.modo ?? 0o644, n.t === 'd', this.umask)
            if (novo === undefined) return falha(`chmod: invalid mode: '${modoTxt}'`)
            n.modo = novo
          }
        }
        return { out: '', err, cod: err ? 1 : 0 }
      }
      case 'chown':
      case 'chgrp': {
        const recursivo = a.includes('-R')
        const [quem, ...alvos] = a.filter((x) => x !== '-R' && x !== '-v')
        if (!quem || !alvos.length) return falha(`${cmd}: missing operand`)
        let [u, g] = cmd === 'chgrp' ? [undefined, quem] : quem.split(/[:.]/)
        if (u === '') u = undefined
        if (u && !existe(u)) return falha(`chown: invalid user: '${quem}'`)
        if (g && !this.grupos[g]) return falha(`${cmd}: invalid group: '${quem}'`)
        let err = ''
        for (const x of alvos) {
          const c = this.abs(x)
          const lista: No[] = []
          if (recursivo) this.andar(c, (_, n) => lista.push(n))
          else { const n = this.no(c); if (n) lista.push(n) }
          if (!lista.length) { err += `${cmd}: cannot access '${x}': No such file or directory\n`; continue }
          for (const n of lista) {
            if (n.t === 'l') continue
            const podeGrupo = !u && this.donoDe(n) === this.user && g && this.gruposDe(this.user).includes(g)
            if (!ehRoot && !podeGrupo) { err += `${cmd}: changing ${u ? 'ownership' : 'group'} of '${x}': Operation not permitted\n`; break }
            if (u) n.dono = u
            if (g) n.grupo = g
            if (u && n.t === 'f' && n.modo) n.modo &= ~0o6000
          }
        }
        return { out: '', err, cod: err ? 1 : 0 }
      }
      case 'setfacl': {
        const alvo = naoOp[naoOp.length - 1]
        const n = alvo ? this.no(this.abs(alvo)) : undefined
        if (!n || n.t === 'l') return falha(`setfacl: ${alvo}: No such file or directory`)
        if (!ehRoot && this.donoDe(n) !== this.user) return falha(`setfacl: ${alvo}: Operation not permitted`)
        if (a.includes('-b')) { delete n.acl; return ok('') }
        const iM = a.indexOf('-m')
        const iX = a.indexOf('-x')
        if (iM >= 0) {
          const [tipo, quem, perm] = a[iM + 1].split(':')
          const t = tipo[0] === 'g' ? 'g' : 'u'
          if (t === 'u' && !existe(quem)) return falha(`setfacl: Option -m: Invalid argument near character 3`)
          if (t === 'g' && !this.grupos[quem]) return falha(`setfacl: Option -m: Invalid argument near character 3`)
          n.acl = { ...n.acl, [`${t}:${quem}`]: perm.replace(/-/g, '') }
          return ok('')
        }
        if (iX >= 0) {
          const [tipo, quem] = a[iX + 1].split(':')
          if (n.acl) delete n.acl[`${tipo[0] === 'g' ? 'g' : 'u'}:${quem}`]
          return ok('')
        }
        return falha('Usage: setfacl [-bkndRLP] { -m|-M|-x|-X ... } file ...')
      }
      case 'getfacl': {
        const x = naoOp[0]
        const n = x ? this.no(this.abs(x)) : undefined
        if (!n) return falha(`getfacl: ${x}: No such file or directory`)
        const m = this.modo(n)
        const tri = (v: number) => `${v & 4 ? 'r' : '-'}${v & 2 ? 'w' : '-'}${v & 1 ? 'x' : '-'}`
        const acl = n.t !== 'l' ? n.acl ?? {} : {}
        const pad = (v: string) => (v + '---').slice(0, 3).split('').map((_ch, i) => (v.includes('rwx'[i]) ? 'rwx'[i] : '-')).join('')
        return ok([
          `# file: ${x.replace(/^\//, '')}`, `# owner: ${this.donoDe(n)}`, `# group: ${this.grupoDe(n)}`,
          `user::${tri(m >> 6)}`,
          ...Object.entries(acl).filter(([k]) => k.startsWith('u:')).map(([k, v]) => `user:${k.slice(2)}:${pad(v)}`),
          `group::${tri(m >> 3)}`,
          ...Object.entries(acl).filter(([k]) => k.startsWith('g:')).map(([k, v]) => `group:${k.slice(2)}:${pad(v)}`),
          ...(Object.keys(acl).length ? ['mask::rwx'] : []),
          `other::${tri(m)}`, '',
        ].join('\n'))
      }
      case 'stat': {
        const x = naoOp[0]
        const n = x ? this.no(this.abs(x), false) : undefined
        if (!n) return falha(`stat: cannot statx '${x}': No such file or directory`)
        const m = this.modo(n)
        const u = this.donoDe(n)
        const g = this.grupoDe(n)
        return ok([
          `  File: ${x}${n.t === 'l' ? ` -> ${n.alvo}` : ''}`,
          `  Size: ${n.t === 'f' ? n.tam ?? n.c.length : n.t === 'd' ? 4096 : n.alvo.length}\tBlocks: 8\tIO Block: 4096\t${n.t === 'd' ? 'directory' : n.t === 'l' ? 'symbolic link' : 'regular file'}`,
          `Device: 8,3\tInode: ${this.inode(n)}\tLinks: ${this.ligacoes(n)}`,
          `Access: (${m.toString(8).padStart(4, '0')}/${modoTexto(n)})  Uid: (${String(this.usuarios[u]?.uid ?? 0).padStart(5)}/${u.padStart(8)})   Gid: (${String(this.grupos[g]?.gid ?? 0).padStart(5)}/${g.padStart(8)})`,
          `Modify: 2026-12-11 09:14:27.000000000 -0300`,
        ].join('\n'))
      }
    }

    // Comandos do shell base, conferindo permissão antes.
    const leitura = ['cat', 'less', 'more', 'head', 'tail', 'wc', 'sort', 'uniq', 'cut', 'grep', 'file', 'cp', 'md5sum', 'tar', 'gzip']
    if (leitura.includes(cmd)) {
      const alvos = cmd === 'grep' ? naoOp.slice(1) : cmd === 'cp' ? naoOp.slice(0, -1) : cmd === 'tar' ? [] : naoOp
      for (const x of alvos) {
        const c = this.abs(x)
        const n = this.no(c)
        if (!n) continue
        if (!this.atravessa(c) || (n.t === 'f' && !this.pode(n, 'r'))) {
          if (cmd === 'head' || cmd === 'tail') return falha(`${cmd}: cannot open '${x}' for reading: Permission denied`)
          if (cmd === 'cp') return falha(`cp: cannot open '${x}' for reading: Permission denied`)
          return falha(`${cmd}: ${x}: Permission denied`, cmd === 'grep' ? 2 : 1)
        }
      }
    }
    if (cmd === 'ls') {
      for (const x of naoOp.length ? naoOp : ['.']) {
        const c = this.abs(x)
        const n = this.no(c)
        if (n?.t === 'd' && (!this.atravessa(this.paiDe(c) + '/x') || !this.pode(n, 'r')) && !a.some((f) => /^-[a-zA-Z]*d/.test(f)))
          return falha(`ls: cannot open directory '${x}': Permission denied`, 2)
      }
    }
    if (cmd === 'cd') {
      const alvo = a[0] === '-' ? this.vars.OLDPWD : a[0] ?? this.vars.HOME
      const c = this.abs(alvo)
      const n = this.no(c)
      if (n?.t === 'd' && !this.atravessa(c)) return falha(`bash: cd: ${a[0] ?? alvo}: Permission denied`)
    }
    if (cmd === 'tee') {
      for (const x of naoOp) if (this.negaEscrita(this.abs(x))) return { out: entrada ?? '', err: `tee: ${x}: Permission denied\n`, cod: 1 }
    }
    if (['touch', 'mkdir', 'rm', 'rmdir', 'mv', 'cp', 'ln'].includes(cmd)) {
      const destinos = cmd === 'cp' || cmd === 'ln' ? naoOp.slice(-1) : cmd === 'mv' ? naoOp : naoOp
      for (const x of destinos) {
        const c = this.abs(x)
        const n = this.no(c, false)
        const destinoDir = (cmd === 'cp' || cmd === 'mv' || cmd === 'ln') && n?.t === 'd' && x === naoOp[naoOp.length - 1]
        const pasta = destinoDir ? n! : this.no(this.paiDe(c))
        if (!pasta) continue
        const precisaPasta = cmd !== 'touch' || !n
        if (!this.atravessa(c) || (precisaPasta && !(this.pode(pasta, 'w') && this.pode(pasta, 'x'))) || (cmd === 'touch' && n && !this.pode(n, 'w'))) {
          const msg = cmd === 'touch' ? `touch: cannot touch '${x}': Permission denied` : cmd === 'mkdir' ? `mkdir: cannot create directory '${x}': Permission denied` : cmd === 'rm' || cmd === 'rmdir' ? `${cmd}: cannot remove '${x}': Permission denied` : cmd === 'mv' ? `mv: cannot move '${x}': Permission denied` : `${cmd}: cannot create regular file '${x}': Permission denied`
          return falha(msg)
        }
        // Sticky bit: na pasta com t, só o dono do arquivo (ou da pasta) apaga ou move.
        if ((cmd === 'rm' || cmd === 'mv') && n && !destinoDir && pasta.t === 'd' && (pasta.modo ?? 0) & 0o1000 && !ehRoot && this.donoDe(n) !== this.user && this.donoDe(pasta) !== this.user)
          return falha(`${cmd}: cannot ${cmd === 'rm' ? 'remove' : 'move'} '${x}': Operation not permitted`)
      }
    }
    return super.comando(args, entrada)
  }
}

/** Aplica um modo de chmod: numérico (640, 2775) ou simbólico (u+x, g-w, o=, a+r, +t). */
export function aplicarModo(txt: string, atual: number, dir: boolean, umask = 0o022): number | undefined {
  if (/^[0-7]{1,4}$/.test(txt)) return parseInt(txt, 8)
  let m = atual
  for (const parte of txt.split(',')) {
    const r = parte.match(/^([ugoa]*)([+\-=])([rwxXst]*)$/)
    if (!r) return undefined
    const quem = r[1] || 'a'
    const semQuem = !r[1]
    let bits = 0
    let esp = 0
    for (const ch of r[3]) {
      if (ch === 'r') bits |= 4
      if (ch === 'w') bits |= 2
      if (ch === 'x' || (ch === 'X' && (dir || atual & 0o111))) bits |= 1
      if (ch === 's') esp |= (quem.includes('u') || quem.includes('a') ? 0o4000 : 0) | (quem.includes('g') || quem.includes('a') ? 0o2000 : 0)
      if (ch === 't') esp |= 0o1000
    }
    let mascara = 0
    for (const q of quem === 'a' ? 'ugo' : quem) mascara |= bits << (q === 'u' ? 6 : q === 'g' ? 3 : 0)
    if (semQuem && r[2] === '+') mascara &= ~umask
    if (r[2] === '+') m |= mascara | esp
    else if (r[2] === '-') m &= ~(mascara | esp)
    else {
      let limpa = 0
      for (const q of quem === 'a' ? 'ugo' : quem) limpa |= 7 << (q === 'u' ? 6 : q === 'g' ? 3 : 0)
      m = (m & ~limpa) | mascara | esp
    }
  }
  return m
}
