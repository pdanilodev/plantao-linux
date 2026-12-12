/**
 * Um shell de aula: sistema de arquivos em memória com dono, tamanho e data,
 * e os comandos do módulo "O terminal". Não é um bash completo, mas o que ele
 * aceita se comporta como no bash (mensagens de erro incluídas).
 */

export type No =
  | { t: 'd'; f: Record<string, No>; dono?: string; dias?: number; grupo?: string; modo?: number; acl?: Record<string, string> }
  | { t: 'f'; c: string; tam?: number; dias?: number; dono?: string; perm?: string; grupo?: string; modo?: number; acl?: Record<string, string> }
  | { t: 'l'; alvo: string }

export interface ArquivoInicial {
  c?: string
  tam?: number
  dias?: number
  dono?: string
  perm?: string
  link?: string
  grupo?: string
}

export interface PaginaMan {
  nome: string
  secao: number
  resumo: string
  texto: string
}

const HOJE = new Date(2026, 11, 11, 9, 14)
const MESES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const data = (dias = 0) => {
  const d = new Date(HOJE.getTime() - dias * 86400000)
  const dia = String(d.getDate()).padStart(2, ' ')
  return dias > 180 ? `${MESES[d.getMonth()]} ${dia}  ${d.getFullYear()}` : `${MESES[d.getMonth()]} ${dia} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
/** '-rw-r--r--' ou 'rw-r--r--' para o número (0o644), com SUID/SGID/sticky. */
export const modoDe = (p: string) => {
  const r = p.length === 10 ? p.slice(1) : p
  let m = 0
  for (let i = 0; i < 9; i++) if (r[i] !== '-' && r[i] !== 'S' && r[i] !== 'T') m |= 1 << (8 - i)
  if (/[sS]/.test(r[2])) m |= 0o4000
  if (/[sS]/.test(r[5])) m |= 0o2000
  if (/[tT]/.test(r[8])) m |= 0o1000
  return m
}

export const humano = (b: number) => {
  if (b < 1024) return `${b}`
  const u = ['K', 'M', 'G', 'T']
  let v = b
  let i = -1
  do { v /= 1024; i++ } while (v >= 1024 && i < u.length - 1)
  return `${v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v)}${u[i]}`
}
const tamDe = (n: No): number => (n.t === 'f' ? (n.tam ?? n.c.length) : n.t === 'd' ? 4096 : 7)
const globRe = (p: string) => new RegExp('^' + p.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.').replace(/\[!/g, '[^') + '$')

const BINARIOS = ['ls', 'cd', 'pwd', 'cat', 'less', 'head', 'tail', 'wc', 'grep', 'sed', 'awk', 'sort', 'uniq', 'cut', 'tr', 'tee', 'find', 'locate', 'cp', 'mv', 'rm', 'mkdir', 'rmdir', 'touch', 'ln', 'tar', 'gzip', 'gunzip', 'zcat', 'xz', 'zip', 'unzip', 'du', 'df', 'file', 'man', 'apropos', 'which', 'echo', 'date', 'xargs', 'stat', 'readlink', 'nano', 'vim', 'history', 'whoami', 'hostname', 'id', 'printenv', 'env']
const EMBUTIDOS = ['cd', 'pwd', 'echo', 'export', 'alias', 'history', 'type']

interface Token { v: string; q: boolean; op?: boolean }

export class ShellAula {
  raiz: No = { t: 'd', f: {} }
  cwd: string
  user = 'marina'
  host: string
  vars: Record<string, string>
  aliases: Record<string, string> = {}
  historico: string[] = []
  status = 0
  /** set -o pipefail: o pipeline falha se qualquer etapa falhar. */
  pipefail = false
  man: Record<string, PaginaMan> = {}

  constructor(opts: { host?: string; cwd?: string; arquivos?: Record<string, ArquivoInicial | string>; man?: PaginaMan[] } = {}) {
    this.host = opts.host ?? 'garagem-01'
    this.mkdirp('/home/marina', 'marina')
    for (const d of ['/etc', '/var/log', '/tmp', '/usr/bin', '/usr/share/doc', '/root', '/srv', '/opt', '/dev', '/proc']) this.mkdirp(d)
    for (const [c, v] of Object.entries(opts.arquivos ?? {})) {
      const a = typeof v === 'string' ? { c: v } : v
      if (a.link) this.colocar(c, { t: 'l', alvo: a.link })
      else if (c.endsWith('/')) { this.mkdirp(c.slice(0, -1), a.dono); const d = this.no(c.slice(0, -1)); if (d?.t === 'd') { if (a.grupo) d.grupo = a.grupo; if (a.perm) d.modo = modoDe(a.perm) } }
      else this.colocar(c, { t: 'f', c: a.c ?? '', tam: a.tam, dias: a.dias, dono: a.dono ?? (c.startsWith('/home/marina') ? 'marina' : 'root'), perm: a.perm, grupo: a.grupo })
    }
    for (const p of opts.man ?? []) this.man[p.nome] = p
    this.cwd = opts.cwd ?? '/home/marina'
    this.vars = { HOME: '/home/marina', USER: 'marina', SHELL: '/bin/bash', PATH: '/usr/local/bin:/usr/bin:/bin', PWD: this.cwd, OLDPWD: this.cwd, LANG: 'C.UTF-8', EDITOR: 'nano' }
  }

  prompt() {
    const mostra = this.cwd === this.vars.HOME ? '~' : this.cwd.startsWith(this.vars.HOME + '/') ? '~' + this.cwd.slice(this.vars.HOME.length) : this.cwd
    return `${this.user}@${this.host}:${mostra}$ `
  }

  // ---------- sistema de arquivos ----------

  partes = (c: string) => c.split('/').filter(Boolean)

  abs(c: string): string {
    if (c === '~' || c.startsWith('~/')) c = this.vars.HOME + c.slice(1)
    const base = c.startsWith('/') ? [] : this.partes(this.cwd)
    for (const p of c.split('/')) {
      if (!p || p === '.') continue
      if (p === '..') base.pop()
      else base.push(p)
    }
    return '/' + base.join('/')
  }

  no(c: string, seguir = true, profundidade = 0): No | undefined {
    let atual: No = this.raiz
    const ps = this.partes(c)
    for (let i = 0; i < ps.length; i++) {
      if (atual.t === 'l') {
        if (profundidade > 8) return undefined
        const n = this.no(this.abs(atual.alvo), true, profundidade + 1)
        if (!n) return undefined
        atual = n
      }
      if (atual.t !== 'd') return undefined
      const prox: No | undefined = atual.f[ps[i]]
      if (!prox) return undefined
      atual = prox
    }
    if (seguir && atual.t === 'l') return profundidade > 8 ? undefined : this.no(this.abs(atual.alvo.startsWith('/') ? atual.alvo : c.slice(0, c.lastIndexOf('/') + 1) + atual.alvo), true, profundidade + 1)
    return atual
  }

  mkdirp(c: string, dono?: string) {
    let atual: No = this.raiz
    for (const p of this.partes(c)) {
      if (atual.t !== 'd') throw new Error('not a directory')
      atual.f[p] ??= { t: 'd', f: {}, dono }
      atual = atual.f[p]
    }
  }

  colocar(c: string, n: No) {
    const ps = this.partes(c)
    const nome = ps.pop()!
    this.mkdirp('/' + ps.join('/'))
    const pai = this.no('/' + ps.join('/'))
    if (pai?.t === 'd') pai.f[nome] = n
  }

  tirar(c: string) {
    const ps = this.partes(c)
    const nome = ps.pop()!
    const pai = this.no('/' + ps.join('/'))
    if (pai?.t === 'd') delete pai.f[nome]
  }

  ler(c: string) {
    const n = this.no(this.abs(c))
    return n?.t === 'f' ? n.c : undefined
  }

  escrever(c: string, conteudo: string, anexar = false) {
    const a = this.abs(c)
    const n = this.no(a)
    if (n?.t === 'f') {
      n.c = anexar ? n.c + conteudo : conteudo
      n.tam = undefined
      n.dias = 0
    } else this.colocar(a, { t: 'f', c: conteudo, dono: this.user })
  }

  /** Ganchos para o shell com contas e permissões (ShellContas). Aqui, tudo é permitido. */
  protected negaEscrita(_caminho: string): boolean { return false }
  protected colunas(n: No, cam: string): string {
    const perm = n.t === 'd' ? 'drwxr-xr-x' : n.t === 'l' ? 'lrwxrwxrwx' : n.perm ?? '-rw-r--r--'
    const dono = n.t === 'l' ? 'root' : n.dono ?? (cam.startsWith('/home/marina') ? 'marina' : 'root')
    return `${perm} ${this.ligacoes(n)} ${dono.padEnd(6)} ${dono.padEnd(6)}`
  }
  private inodes = new WeakMap<No, number>()
  private proxInode = 131074
  inode(n: No) {
    if (!this.inodes.has(n)) this.inodes.set(n, this.proxInode += 17)
    return this.inodes.get(n)!
  }
  /** Quantos nomes apontam para o mesmo nó (links físicos). Diretórios: 2 + subdiretórios. */
  ligacoes(n: No) {
    if (n.t === 'd') return 2 + Object.values(n.f).filter((x) => x.t === 'd').length
    if (n.t === 'l') return 1
    let k = 0
    this.andarNos(this.raiz, (x) => { if (x === n) k++ })
    return Math.max(1, k)
  }
  andarNos(n: No, f: (n: No) => void) {
    f(n)
    if (n.t === 'd') for (const x of Object.values(n.f)) this.andarNos(x, f)
  }

  /** Todos os caminhos abaixo de c (inclusive), com profundidade. */
  andar(c: string, f: (caminho: string, n: No, prof: number) => void, prof = 0) {
    const n = this.no(c, prof === 0)
    if (!n) return
    f(c, n, prof)
    if (n.t === 'd') for (const k of Object.keys(n.f).sort()) this.andar(`${c === '/' ? '' : c}/${k}`, f, prof + 1)
  }

  tamanhoTotal(c: string) {
    let s = 0
    this.andar(c, (_, n) => { s += n.t === 'f' ? tamDe(n) : 4096 })
    return s
  }

  // ---------- leitura da linha ----------

  private tokenizar(linha: string): Token[] {
    const out: Token[] = []
    let i = 0
    let atual = ''
    let q = false
    let tem = false
    let literal = false
    const fecha = () => {
      if (tem && (atual !== '' || literal)) out.push({ v: atual, q })
      atual = ''
      q = false
      tem = false
      literal = false
    }
    while (i < linha.length) {
      const ch = linha[i]
      if (ch === "'") {
        const j = linha.indexOf("'", i + 1)
        atual += linha.slice(i + 1, j < 0 ? undefined : j)
        q = tem = literal = true
        i = j < 0 ? linha.length : j + 1
      } else if (ch === '"') {
        let j = i + 1
        let s = ''
        while (j < linha.length && linha[j] !== '"') {
          if (linha[j] === '\\' && j + 1 < linha.length) { s += '$`"\\'.includes(linha[j + 1]) ? linha[j + 1] : linha[j] + linha[j + 1]; j += 2; continue }
          s += linha[j]
          j++
        }
        atual += this.expandirVars(s)
        q = tem = literal = true
        i = j + 1
      } else if (ch === '\\' && i + 1 < linha.length) {
        atual += linha[i + 1]
        q = tem = literal = true
        i += 2
      } else if (/\s/.test(ch)) {
        fecha()
        i++
      } else {
        const op = linha.slice(i).match(/^(2>&1|&&|\|\||>>|2>|>|<|\||;)/)
        if (op) {
          fecha()
          out.push({ v: op[1], q: false, op: true })
          i += op[1].length
        } else if (ch === '~' && !tem && (i + 1 >= linha.length || linha[i + 1] === '/' || /\s/.test(linha[i + 1]))) {
          atual += this.vars.HOME
          tem = literal = true
          i++
        } else if (ch === '$') {
          const m = linha.slice(i).match(/^\$\((.*?)\)|^\$\{(\w+)\}|^\$(\w+|\?)/)
          if (m) {
            const valor = m[1] !== undefined ? this.rodar(m[1]).replace(/\n+$/, '') : this.lerVar(m[2] ?? m[3])
            const partes = valor.split(/\s+/)
            if (partes.length > 1 && partes[0] === '') { fecha(); partes.shift() }
            atual += partes[0] ?? ''
            tem = true
            for (const p of partes.slice(1)) { fecha(); if (p) { atual = p; tem = true } }
            i += m[0].length
          } else { atual += ch; tem = literal = true; i++ }
        } else {
          atual += ch
          tem = literal = true
          i++
        }
      }
    }
    fecha()
    return out
  }

  private lerVar(n: string) {
    if (n === '?') return String(this.status)
    if (n === 'PWD') return this.cwd
    return this.vars[n] ?? ''
  }

  private expandirVars(s: string) {
    return s.replace(/\$\((.*?)\)/g, (_, c) => this.rodar(c).replace(/\n+$/, '')).replace(/\$\{(\w+)\}|\$(\w+|\?)/g, (_, a, b) => this.lerVar(a ?? b))
  }

  /** Chaves {a,b} e {1..5}, depois ~, depois curingas. */
  private expandir(t: Token): string[] {
    if (t.q) return [t.v]
    const chave = t.v.match(/^(.*?)\{([^{}]*(?:,|\.\.)[^{}]*)\}(.*)$/)
    if (chave) {
      const [, a, meio, b] = chave
      const r = meio.match(/^(\d+)\.\.(\d+)$/)
      const itens = r ? Array.from({ length: Math.abs(+r[2] - +r[1]) + 1 }, (_, k) => String(+r[1] + (+r[2] >= +r[1] ? k : -k))) : meio.split(',')
      return itens.flatMap((x) => this.expandir({ v: a + x + b, q: false }))
    }
    let v = t.v
    if (v === '~' || v.startsWith('~/')) v = this.vars.HOME + v.slice(1)
    if (!/[*?[]/.test(v) || /^\[+$/.test(v) || (v.includes("[") && !/\[[^\]]+\]/.test(v))) return [v]
    const i = v.lastIndexOf('/')
    const dir = i >= 0 ? v.slice(0, i) || '/' : '.'
    const pad = v.slice(i + 1)
    const n = this.no(this.abs(dir))
    if (n?.t !== 'd') return [v]
    const nomes = Object.keys(n.f).sort().filter((x) => (pad.startsWith('.') || !x.startsWith('.')) && globRe(pad).test(x))
    return nomes.length ? nomes.map((x) => (i >= 0 ? `${v.slice(0, i)}/${x}` : x)) : [v]
  }

  // ---------- execução ----------

  /** Roda uma linha e devolve o que apareceria no terminal. */
  rodar(linha: string): string {
    linha = linha.trim()
    if (!linha) return ''
    if (!linha.startsWith(' ')) this.historico.push(linha)
    const primeira = linha.split(/\s+/)[0]
    if (this.aliases[primeira]) linha = this.aliases[primeira] + linha.slice(primeira.length)
    const toks = this.tokenizar(linha)
    let saida = ''
    let i = 0
    let pular = false
    while (i < toks.length) {
      let j = i
      while (j < toks.length && !(toks[j].op && [';', '&&', '||'].includes(toks[j].v))) j++
      if (!pular) saida += this.pipeline(toks.slice(i, j))
      const sep = toks[j]?.v
      pular = (sep === '&&' && this.status !== 0) || (sep === '||' && this.status === 0)
      i = j + 1
    }
    return saida
  }

  private pipeline(toks: Token[]): string {
    const etapas: Token[][] = [[]]
    for (const t of toks) {
      if (t.op && t.v === '|') etapas.push([])
      else etapas[etapas.length - 1].push(t)
    }
    let entrada: string | undefined
    let erros = ''
    let falhou = 0
    for (let k = 0; k < etapas.length; k++) {
      const r = this.simples(etapas[k], entrada)
      erros += r.err
      entrada = r.out
      if (this.status !== 0) falhou = this.status
    }
    if (this.pipefail && falhou && this.status === 0) this.status = falhou
    return erros + (entrada ?? '')
  }

  private simples(toks: Token[], entrada?: string): { out: string; err: string } {
    let destino: string | undefined
    let anexar = false
    let erroPara: string | undefined
    let erroNaSaida = false
    let de: string | undefined
    const args: string[] = []
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k]
      if (t.op && (t.v === '>' || t.v === '>>')) { destino = toks[++k]?.v; anexar = t.v === '>>' }
      else if (t.op && t.v === '2>') erroPara = toks[++k]?.v
      else if (t.op && t.v === '2>&1') erroNaSaida = true
      else if (t.op && t.v === '<') de = toks[++k]?.v
      else args.push(...this.expandir(t))
    }
    if (de !== undefined) {
      const c = this.ler(de)
      if (c === undefined) { this.status = 1; return { out: '', err: `bash: ${de}: No such file or directory\n` } }
      entrada = c
    }
    let { out, err, cod } = args.length ? this.comando(args, entrada) : { out: '', err: '', cod: 0 }
    this.status = cod
    if (erroNaSaida) { out = err + out; err = '' }
    if (erroPara !== undefined) {
      if (erroPara !== '/dev/null') this.escrever(erroPara, err)
      err = ''
    }
    if (destino !== undefined) {
      if (destino === '/dev/null') return { out: '', err }
      const a = this.abs(destino)
      if (this.no(a)?.t === 'd') return { out: '', err: err + `bash: ${destino}: Is a directory\n` }
      if (this.negaEscrita(a)) { this.status = 1; return { out: '', err: err + `bash: ${destino}: Permission denied\n` } }
      const pai = this.no(a.slice(0, a.lastIndexOf('/')) || '/')
      if (pai?.t !== 'd') return { out: '', err: err + `bash: ${destino}: No such file or directory\n` }
      this.escrever(a, out, anexar)
      return { out: '', err }
    }
    return { out, err }
  }

  protected comando(args: string[], entrada?: string): { out: string; err: string; cod: number } {
    const [cmd0, ...a] = args
    const cmd = cmd0 === 'sudo' ? a.shift() ?? '' : cmd0
    const ok = (out: string) => ({ out: out && !out.endsWith('\n') ? out + '\n' : out, err: '', cod: 0 })
    const falha = (e: string, cod = 1) => ({ out: '', err: e.endsWith('\n') ? e : e + '\n', cod })
    const flags = (s: string) => a.some((x) => /^-[a-zA-Z]+$/.test(x) && x.includes(s))
    const naoOp = a.filter((x) => !x.startsWith('-') || x === '-')
    const texto = (arq?: string): string | { erro: string } => {
      if (arq === undefined || arq === '-') return entrada ?? ''
      const n = this.no(this.abs(arq))
      if (!n) return { erro: `${cmd}: ${arq}: No such file or directory` }
      if (n.t === 'd') return { erro: `${cmd}: ${arq}: Is a directory` }
      return n.t === 'f' ? n.c : ''
    }
    const linhas = (t: string) => (t.endsWith('\n') ? t.slice(0, -1) : t).split('\n').filter((_, _i, arr) => !(arr.length === 1 && arr[0] === ''))

    if (a.includes('--help') && cmd !== 'man') return ok(this.man[cmd] ? `Usage: ${this.man[cmd].texto.split('\n').find((l) => l.trim().startsWith(cmd)) ?? cmd}\n${this.man[cmd].resumo}\n(veja man ${cmd} para tudo)` : `Usage: ${cmd} [OPTION]... [FILE]...\n(no terminal de prática, só alguns comandos têm --help completo)`)

    switch (cmd) {
      case 'pwd': return ok(this.cwd)
      case 'whoami': return ok(this.user)
      case 'hostname': return ok(this.host)
      case 'id': return ok('uid=1000(marina) gid=1000(marina) groups=1000(marina),27(sudo),100(users)')
      case 'date': return ok('Fri Dec 11 09:14:27 -03 2026')
      case 'true': return ok('')
      case 'false': return { out: '', err: '', cod: 1 }
      case 'clear': return ok('')
      case 'printf': {
        const esc = (x: string) => x.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\\\/g, '\\')
        const fmt = esc(a[0] ?? '')
        const resto = a.slice(1)
        const nCampos = (fmt.match(/%[sd]/g) ?? []).length
        let k = 0
        let out = ''
        do { out += fmt.replace(/%[sd]/g, () => resto[k++] ?? '') } while (nCampos && k < resto.length)
        return { out, err: '', cod: 0 }
      }
      case 'echo': {
        const n = a[0] === '-n'
        const s = (n ? a.slice(1) : a).join(' ')
        return { out: n ? s : s + '\n', err: '', cod: 0 }
      }
      case 'cd': {
        const alvo = a[0] === '-' ? this.vars.OLDPWD : a[0] ?? this.vars.HOME
        const c = this.abs(alvo)
        const n = this.no(c)
        if (!n) return falha(`bash: cd: ${a[0]}: No such file or directory`)
        if (n.t !== 'd') return falha(`bash: cd: ${a[0]}: Not a directory`)
        this.vars.OLDPWD = this.cwd
        this.cwd = c
        return ok(a[0] === '-' ? c : '')
      }
      case 'export': {
        for (const x of a) { const m = x.match(/^(\w+)=(.*)$/); if (m) this.vars[m[1]] = m[2] }
        return ok('')
      }
      case 'alias': {
        if (!a.length) return ok(Object.entries(this.aliases).map(([k, v]) => `alias ${k}='${v}'`).join('\n'))
        for (const x of a) { const m = x.match(/^(\w+)=(.*)$/); if (m) this.aliases[m[1]] = m[2] }
        return ok('')
      }
      case 'printenv':
      case 'env': return ok(naoOp.length ? naoOp.map((v) => this.vars[v] ?? '').join('\n') : Object.entries(this.vars).map(([k, v]) => `${k}=${v}`).join('\n'))
      case 'history': return ok(this.historico.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`).join('\n'))
      case 'type':
      case 'which': {
        const out: string[] = []
        let cod = 0
        for (const x of naoOp) {
          if (cmd === 'type' && this.aliases[x]) out.push(`${x} is aliased to \`${this.aliases[x]}'`)
          else if (cmd === 'type' && EMBUTIDOS.includes(x)) out.push(`${x} is a shell builtin`)
          else if (BINARIOS.includes(x)) out.push(cmd === 'type' ? `${x} is /usr/bin/${x}` : `/usr/bin/${x}`)
          else { cod = 1; if (cmd === 'type') out.push(`bash: type: ${x}: not found`) }
        }
        return { out: out.join('\n') + (out.length ? '\n' : ''), err: '', cod }
      }
      case 'ls': return this.ls(a)
      case 'cat':
      case 'less':
      case 'more': {
        if (!naoOp.length) return ok(entrada ?? '')
        let out = ''
        let err = ''
        for (const x of naoOp) {
          const t = texto(x)
          if (typeof t === 'string') out += flags('n') ? linhas(t).map((l, i) => `${String(i + 1).padStart(6)}\t${l}`).join('\n') + '\n' : t
          else err += t.erro + '\n'
        }
        return { out, err, cod: err ? 1 : 0 }
      }
      case 'head':
      case 'tail': {
        let n = 10
        const iN = a.findIndex((x) => x === '-n')
        if (iN >= 0) n = Number(a[iN + 1])
        const curto = a.find((x) => /^-\d+$/.test(x))
        if (curto) n = Number(curto.slice(1))
        const arq = a.find((x, i) => !x.startsWith('-') && (iN < 0 || i !== iN + 1))
        const t = texto(arq)
        if (typeof t !== 'string') return falha(t.erro.replace(`${cmd}: `, `${cmd}: cannot open '`).replace(': No such', "' for reading: No such"))
        const ls = linhas(t)
        const sel = cmd === 'head' ? ls.slice(0, n) : ls.slice(-n)
        return ok(sel.join('\n') + (a.includes('-f') ? '\n(tail -f continua mostrando cada linha nova que chega. No terminal de verdade, Ctrl+C para sair.)' : ''))
      }
      case 'wc': {
        const arqs = naoOp.length ? naoOp : [undefined]
        const res: string[] = []
        for (const x of arqs) {
          const t = texto(x)
          if (typeof t !== 'string') return falha(t.erro)
          const l = (t.match(/\n/g) ?? []).length
          const w = t.split(/\s+/).filter(Boolean).length
          const c = t.length
          const so = flags('l') ? [l] : flags('w') ? [w] : flags('c') ? [c] : [l, w, c]
          res.push(so.map((v) => (arqs.length > 1 || so.length > 1 ? String(v).padStart(4) : String(v))).join(' ') + (x ? ` ${x}` : ''))
        }
        return ok(res.join('\n'))
      }
      case 'touch': {
        for (const x of naoOp) {
          const c = this.abs(x)
          const n = this.no(c)
          if (n?.t === 'f') n.dias = 0
          else if (!n) {
            const pai = this.no(c.slice(0, c.lastIndexOf('/')) || '/')
            if (pai?.t !== 'd') return falha(`touch: cannot touch '${x}': No such file or directory`)
            this.colocar(c, { t: 'f', c: '', dono: this.user })
          }
        }
        return ok('')
      }
      case 'mkdir': {
        for (const x of naoOp) {
          const c = this.abs(x)
          if (this.no(c)) { if (!flags('p')) return falha(`mkdir: cannot create directory '${x}': File exists`); continue }
          const pai = this.no(c.slice(0, c.lastIndexOf('/')) || '/')
          if (!flags('p') && pai?.t !== 'd') return falha(`mkdir: cannot create directory '${x}': No such file or directory`)
          this.mkdirp(c, this.user)
        }
        return ok('')
      }
      case 'rmdir': {
        for (const x of naoOp) {
          const n = this.no(this.abs(x))
          if (!n) return falha(`rmdir: failed to remove '${x}': No such file or directory`)
          if (n.t !== 'd') return falha(`rmdir: failed to remove '${x}': Not a directory`)
          if (Object.keys(n.f).length) return falha(`rmdir: failed to remove '${x}': Directory not empty`)
          this.tirar(this.abs(x))
        }
        return ok('')
      }
      case 'cp':
      case 'mv': {
        if (naoOp.length < 2) return falha(`${cmd}: missing destination file operand after '${naoOp[0] ?? ''}'`)
        const destino = this.abs(naoOp[naoOp.length - 1])
        const origens = naoOp.slice(0, -1)
        const dDir = this.no(destino)?.t === 'd'
        if (origens.length > 1 && !dDir) return falha(`${cmd}: target '${naoOp[naoOp.length - 1]}' is not a directory`)
        const log: string[] = []
        for (const o of origens) {
          const c = this.abs(o)
          const n = this.no(c, false)
          if (!n) return falha(`${cmd}: cannot stat '${o}': No such file or directory`)
          if (n.t === 'd' && cmd === 'cp' && !flags('r') && !flags('R') && !flags('a')) return falha(`cp: -r not specified; omitting directory '${o}'`)
          const final = dDir ? `${destino === '/' ? '' : destino}/${c.split('/').pop()}` : destino
          const pai = this.no(final.slice(0, final.lastIndexOf('/')) || '/')
          if (pai?.t !== 'd') return falha(`${cmd}: cannot create regular file '${naoOp[naoOp.length - 1]}': No such file or directory`)
          if (final === c) return falha(`${cmd}: '${o}' and '${naoOp[naoOp.length - 1]}' are the same file`)
          this.colocar(final, structuredClone(n))
          if (cmd === 'mv') this.tirar(c)
          if (flags('v')) log.push(`'${o}' -> '${final}'`)
        }
        return ok(log.join('\n'))
      }
      case 'rm': {
        const log: string[] = []
        for (const x of naoOp) {
          const c = this.abs(x)
          const n = this.no(c, false)
          if (!n) { if (flags('f')) continue; return falha(`rm: cannot remove '${x}': No such file or directory`) }
          if (n.t === 'd' && !flags('r') && !flags('R')) return falha(`rm: cannot remove '${x}': Is a directory`)
          if (c === '/' || c === '/home' || c === this.vars.HOME) return falha(`rm: refusing to remove '${x}' (no terminal de prática, pastas importantes estão protegidas)`)
          this.tirar(c)
          if (flags('v')) log.push(`removed '${x}'`)
        }
        return ok(log.join('\n'))
      }
      case 'ln': {
        const [alvo, nome] = naoOp
        if (!flags('s')) {
          if (!alvo || !nome) return falha('ln: missing file operand')
          const orig = this.no(this.abs(alvo), false)
          if (!orig) return falha(`ln: failed to access '${alvo}': No such file or directory`)
          if (orig.t === 'd') return falha(`ln: ${alvo}: hard link not allowed for directory`)
          const destinoDir = this.no(this.abs(nome))?.t === 'd'
          const c2 = destinoDir ? `${this.abs(nome)}/${alvo.split('/').pop()}` : this.abs(nome)
          if (this.no(c2, false)) return falha(`ln: failed to create hard link '${nome}': File exists`)
          this.colocar(c2, orig)
          return ok('')
        }
        if (!alvo || !nome) return falha('ln: missing file operand')
        let c = this.abs(nome)
        // Sem -n, se o nome já é (ou aponta para) uma pasta, o link é criado DENTRO dela.
        if (!flags('n') && this.no(c)?.t === 'd') c = `${c}/${alvo.replace(/\/$/, '').split('/').pop()}`
        if (this.no(c, false)) {
          if (!flags('f')) return falha(`ln: failed to create symbolic link '${nome}': File exists`)
          this.tirar(c)
        }
        this.colocar(c, { t: 'l', alvo })
        return ok('')
      }
      case 'readlink': {
        const c = this.abs(naoOp[0] ?? '')
        const n = this.no(c, false)
        if (n?.t !== 'l') return flags('f') ? ok(c) : { out: '', err: '', cod: 1 }
        return ok(flags('f') ? (n.alvo.startsWith('/') ? this.abs(n.alvo) : this.abs(c.slice(0, c.lastIndexOf('/') + 1) + n.alvo)) : n.alvo)
      }
      case 'file': {
        return ok(naoOp.map((x) => {
          const n = this.no(this.abs(x), false)
          if (!n) return `${x}: cannot open \`${x}' (No such file or directory)`
          if (n.t === 'd') return `${x}: directory`
          if (n.t === 'l') return `${x}: symbolic link to ${n.alvo}`
          if (/\.gz$/.test(x)) return `${x}: gzip compressed data`
          if (/\.tar$/.test(x)) return `${x}: POSIX tar archive (GNU)`
          if (/\.pdf$/.test(x)) return `${x}: PDF document, version 1.7`
          if (/\.(jpg|jpeg)$/.test(x)) return `${x}: JPEG image data`
          return `${x}: ${n.c ? 'ASCII text' : 'empty'}`
        }).join('\n'))
      }
      case 'du': {
        const alvos = naoOp.length ? naoOp : ['.']
        const h = flags('h')
        const md = a.find((x) => x.startsWith('--max-depth='))
        const prof = md ? Number(md.split('=')[1]) : flags('s') ? 0 : 99
        const out: string[] = []
        for (const x of alvos) {
          const c = this.abs(x)
          if (!this.no(c)) return falha(`du: cannot access '${x}': No such file or directory`)
          const linhasDu: string[] = []
          this.andar(c, (cam, n, p) => {
            if (n.t === 'd' && p <= prof) {
              const t = this.tamanhoTotal(cam)
              const mostra = x === '.' ? (cam === c ? '.' : './' + cam.slice(c.length + (c === '/' ? 0 : 1))) : x.replace(/\/$/, '') + cam.slice(c.length)
              linhasDu.push(`${h ? humano(t) : Math.ceil(t / 1024)}\t${mostra}`)
            }
          })
          out.push(...linhasDu.reverse())
        }
        return ok(out.join('\n'))
      }
      case 'df': return ok('Filesystem      Size  Used Avail Use% Mounted on\n/dev/sda3        38G   21G   16G  57% /\n/dev/sda2       974M   98M  809M  11% /boot')
      case 'sort': {
        const t = texto(naoOp[0])
        if (typeof t !== 'string') return falha(t.erro.replace('sort: ', 'sort: cannot read: '))
        let ls = linhas(t)
        const iK = a.indexOf('-k')
        const iT = a.indexOf('-t')
        const sep = iT >= 0 ? a[iT + 1] : undefined
        const col = iK >= 0 ? Number(a[iK + 1]) : 0
        const chave = (l: string) => (col ? (sep ? l.split(sep) : l.trim().split(/\s+/))[col - 1] ?? '' : l)
        const num = (s: string) => parseFloat(s) || 0
        const hum = (s: string) => { const m = s.trim().match(/^([\d.]+)([KMGT]?)/); return m ? parseFloat(m[1]) * 1024 ** 'KMGT'.indexOf(m[2] || '_') : 0 }
        if (flags('h')) ls.sort((x, y) => hum(chave(x)) - hum(chave(y)))
        else if (flags('n')) ls.sort((x, y) => num(chave(x)) - num(chave(y)))
        else ls.sort((x, y) => (chave(x) < chave(y) ? -1 : chave(x) > chave(y) ? 1 : 0))
        if (flags('r')) ls.reverse()
        if (flags('u')) ls = ls.filter((l, i) => ls.indexOf(l) === i)
        return ok(ls.join('\n'))
      }
      case 'uniq': {
        const t = texto(naoOp[0])
        if (typeof t !== 'string') return falha(t.erro)
        const grupos: [string, number][] = []
        for (const l of linhas(t)) {
          const ult = grupos[grupos.length - 1]
          if (ult && ult[0] === l) ult[1]++
          else grupos.push([l, 1])
        }
        const sel = flags('d') ? grupos.filter((g) => g[1] > 1) : grupos
        return ok(sel.map(([l, n]) => (flags('c') ? `${String(n).padStart(7)} ${l}` : l)).join('\n'))
      }
      case 'cut': {
        const iD = a.findIndex((x) => x.startsWith('-d'))
        const sep = iD >= 0 ? (a[iD].length > 2 ? a[iD].slice(2) : a[iD + 1]) : '\t'
        const iF = a.findIndex((x) => x.startsWith('-f'))
        const iC = a.findIndex((x) => x.startsWith('-c'))
        const espec = iF >= 0 ? (a[iF].length > 2 ? a[iF].slice(2) : a[iF + 1]) : iC >= 0 ? (a[iC].length > 2 ? a[iC].slice(2) : a[iC + 1]) : undefined
        if (!espec) return falha('cut: you must specify a list of bytes, characters, or fields')
        const usados = new Set([iD, iF, iC].filter((x) => x >= 0))
        if (iD >= 0 && a[iD].length === 2) usados.add(iD + 1)
        if (iF >= 0 && a[iF].length === 2) usados.add(iF + 1)
        if (iC >= 0 && a[iC].length === 2) usados.add(iC + 1)
        const arq = a.find((x, i) => !usados.has(i) && !x.startsWith('-'))
        const t = texto(arq)
        if (typeof t !== 'string') return falha(t.erro)
        const idx = (n: number) => espec.split(',').flatMap((p) => {
          const r = p.match(/^(\d*)-(\d*)$/)
          if (r) { const ini = r[1] ? +r[1] : 1; const fim = r[2] ? +r[2] : n; return Array.from({ length: Math.max(0, fim - ini + 1) }, (_, k) => ini + k) }
          return [Number(p)]
        })
        return ok(linhas(t).map((l) => {
          if (iC >= 0) return idx(l.length).map((k) => l[k - 1] ?? '').join('')
          const cs = l.split(sep)
          if (cs.length === 1) return l
          return idx(cs.length).filter((k) => k <= cs.length).map((k) => cs[k - 1]).join(sep)
        }).join('\n'))
      }
      case 'tr': {
        const t = entrada ?? ''
        const exp = (s: string) => s.replace(/a-z/g, 'abcdefghijklmnopqrstuvwxyz').replace(/A-Z/g, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ').replace(/0-9/g, '0123456789').replace(/\\n/g, '\n')
        if (flags('d')) { const del = exp(naoOp[0] ?? ''); return { out: t.split('').filter((ch) => !del.includes(ch)).join(''), err: '', cod: 0 } }
        if (flags('s')) { const sq = exp(naoOp[0] ?? ''); return { out: t.replace(new RegExp(`([${sq.replace(/[\]\\^-]/g, '\\$&')}])\\1+`, 'g'), '$1'), err: '', cod: 0 } }
        const [de, para] = [exp(naoOp[0] ?? ''), exp(naoOp[1] ?? '')]
        return { out: t.split('').map((ch) => { const k = de.indexOf(ch); return k >= 0 ? para[Math.min(k, para.length - 1)] : ch }).join(''), err: '', cod: 0 }
      }
      case 'tee': {
        for (const x of naoOp) this.escrever(x, entrada ?? '', flags('a'))
        return { out: entrada ?? '', err: '', cod: 0 }
      }
      case 'xargs': {
        const [c2, ...r2] = naoOp
        if (!c2) return ok((entrada ?? '').split(/\s+/).filter(Boolean).join(' '))
        const itens = (entrada ?? '').split(/\s+/).filter(Boolean)
        const res = this.comando([c2, ...a.filter((x) => x.startsWith('-') && x !== c2), ...r2, ...itens])
        return res
      }
      case 'grep': return this.grep(a, entrada)
      case 'sed': return this.sed(a, entrada)
      case 'awk': return this.awk(a, entrada)
      case 'find': return this.find(a)
      case 'locate': {
        const termo = naoOp[0]
        if (!termo) return falha('locate: no pattern to search for specified')
        const achou: string[] = []
        this.andar('/', (c) => { if (c.includes(termo)) achou.push(c) })
        return { out: achou.join('\n') + (achou.length ? '\n' : ''), err: '', cod: achou.length ? 0 : 1 }
      }
      case 'stat': {
        const x = naoOp[0]
        const n = x ? this.no(this.abs(x), false) : undefined
        if (!n) return falha(`stat: cannot statx '${x}': No such file or directory`)
        return ok(`  File: ${x}${n.t === 'l' ? ` -> ${n.alvo}` : ''}\n  Size: ${tamDe(n)}\tBlocks: ${Math.ceil(tamDe(n) / 512)}\t${n.t === 'd' ? 'directory' : n.t === 'l' ? 'symbolic link' : 'regular file'}\nAccess: (${n.t === 'd' ? '0755/drwxr-xr-x' : '0644/-rw-r--r--'})  Uid: ( 1000/  marina)\nModify: 2026-12-${String(11 - Math.min(10, ('dias' in n ? n.dias : 0) ?? 0)).padStart(2, '0')} 09:14:27 -0300`)
      }
      case 'gzip':
      case 'xz': {
        const ext = cmd === 'gzip' ? '.gz' : '.xz'
        if (flags('d')) return this.comando(['gunzip', ...naoOp])
        for (const x of naoOp) {
          const c = this.abs(x)
          const n = this.no(c)
          if (n?.t !== 'f') return falha(`${cmd}: ${x}: No such file or directory`)
          const fator = cmd === 'gzip' ? 0.12 : 0.08
          this.colocar(c + ext, { ...n, tam: Math.max(40, Math.round(tamDe(n) * fator)), c: n.c, dias: 0 })
          if (!flags('k')) this.tirar(c)
        }
        return ok(flags('v') ? naoOp.map((x) => `${x}:\t ${cmd === 'gzip' ? '88.0' : '92.0'}% -- replaced with ${x}${ext}`).join('\n') : '')
      }
      case 'gunzip':
      case 'zcat': {
        const out: string[] = []
        for (const x of naoOp) {
          const c = this.abs(x)
          const n = this.no(c)
          if (n?.t !== 'f') return falha(`${cmd === 'zcat' ? 'gzip' : cmd}: ${x}: No such file or directory`)
          if (cmd === 'zcat') { out.push(n.c); continue }
          const orig = c.replace(/\.(gz|xz)$/, '')
          this.colocar(orig, { ...n, tam: n.tam ? Math.round(n.tam / 0.12) : undefined })
          this.tirar(c)
        }
        return { out: out.join(''), err: '', cod: 0 }
      }
      case 'tar': return this.tar(a)
      case 'zip': {
        const [nome, ...itens] = naoOp
        if (!nome || !itens.length) return falha('zip error: Nothing to do!')
        const total = itens.reduce((s, x) => s + this.tamanhoTotal(this.abs(x)), 0)
        this.colocar(this.abs(nome.endsWith('.zip') ? nome : nome + '.zip'), { t: 'f', c: JSON.stringify({ zip: itens }), tam: Math.round(total * 0.15), dono: this.user })
        return ok(itens.map((x) => `  adding: ${x} (deflated 85%)`).join('\n'))
      }
      case 'unzip': return ok(`Archive:  ${naoOp[0]}\n(no terminal de prática, o unzip só lista: use tar para praticar extração)`)
      case 'man': return a.includes('-k') ? this.comando(['apropos', ...naoOp]) : this.verMan(naoOp)
      case 'apropos': {
        const termo = (naoOp[0] ?? '').toLowerCase()
        const achou = Object.values(this.man).filter((p) => p.nome.includes(termo) || p.resumo.toLowerCase().includes(termo))
        if (!achou.length) return falha(`${termo}: nothing appropriate.`)
        return ok(achou.map((p) => `${(p.nome + ` (${p.secao})`).padEnd(18)} - ${p.resumo}`).join('\n'))
      }
      case 'nano':
      case 'vim':
      case 'vi':
        return falha(`${cmd}: no terminal de prática não há editor de tela cheia. Use o simulador de vim da aula, ou edite com sed e echo.`)
      default:
        return falha(`${cmd}: command not found`, 127)
    }
  }

  private ls(a: string[]) {
    const longo = a.some((x) => /^-[a-zA-Z]*l/.test(x))
    const todos = a.some((x) => /^-[a-zA-Z]*a/.test(x))
    const h = a.some((x) => /^-[a-zA-Z]*h/.test(x))
    const so = a.some((x) => /^-[a-zA-Z]*d/.test(x))
    const ordemT = a.some((x) => /^-[a-zA-Z]*t/.test(x))
    const ordemS = a.some((x) => /^-[a-zA-Z]*S/.test(x))
    const alvos = a.filter((x) => !x.startsWith('-'))
    const lista = alvos.length ? alvos : ['.']
    const comInode = a.some((x) => /^-[a-zA-Z]*i/.test(x))
    const ino = (n: No) => (comInode ? `${this.inode(n)} ` : '')
    const linhaLonga = (nome: string, n: No, cam: string) => {
      const t = tamDe(n)
      const dias = n.t === 'l' ? 900 : n.dias ?? 0
      return `${ino(n)}${this.colunas(n, cam)} ${(h ? humano(t) : String(t)).padStart(h ? 4 : 7)} ${data(dias)} ${nome}${n.t === 'l' ? ` -> ${n.alvo}` : ''}`
    }
    const blocos: string[] = []
    const soltos: string[] = []
    let err = ''
    for (const x of lista) {
      const c = this.abs(x)
      const n = this.no(c)
      if (!n) { err += `ls: cannot access '${x}': No such file or directory\n`; continue }
      if (n.t !== 'd' || so) { soltos.push(longo ? linhaLonga(x, this.no(c, false) ?? n, c) : ino(this.no(c, false) ?? n) + x); continue }
      let nomes = Object.keys(n.f).filter((k) => todos || !k.startsWith('.')).sort()
      if (ordemT) nomes.sort((p, q) => ((n.f[p] as { dias?: number }).dias ?? 0) - ((n.f[q] as { dias?: number }).dias ?? 0))
      if (ordemS) nomes.sort((p, q) => tamDe(n.f[q]) - tamDe(n.f[p]))
      if (a.some((x2) => /^-[a-zA-Z]*r/.test(x2))) nomes.reverse()
      if (todos) nomes = ['.', '..', ...nomes]
      const itens = nomes.map((k) => (longo ? linhaLonga(k, k === '.' || k === '..' ? n : n.f[k], `${c}/${k}`) : ino(k in n.f ? n.f[k] : n) + k))
      const total = longo ? `total ${Math.ceil(nomes.reduce((s, k) => s + (k in n.f ? tamDe(n.f[k]) : 4096), 0) / 1024)}\n` : ''
      blocos.push((lista.length > 1 ? `${x}:\n` : '') + total + itens.join(longo ? '\n' : '  '))
    }
    if (soltos.length) blocos.unshift(soltos.join(longo ? '\n' : '  '))
    const out = blocos.filter(Boolean).join(lista.length > 1 && blocos.length > 1 ? '\n\n' : '\n')
    return { out: out ? out + '\n' : '', err, cod: err ? 2 : 0 }
  }

  private grep(a: string[], entrada?: string) {
    const opts = a.filter((x) => /^-[a-zA-Z]+$/.test(x)).join('')
    const has = (f: string) => opts.includes(f)
    const resto = a.filter((x) => !/^-[a-zA-Z]+$/.test(x))
    const iE = a.indexOf('-e')
    const padrao = iE >= 0 ? a[iE + 1] : resto[0]
    if (padrao === undefined) return { out: '', err: 'Usage: grep [OPTION]... PATTERNS [FILE]...\n', cod: 2 }
    const arqsBrutos = (iE >= 0 ? resto.filter((x) => x !== padrao) : resto.slice(1))
    let re: RegExp
    try {
      const fonte = has('E') || has('P') ? padrao : padrao.replace(/\\\|/g, '|').replace(/\\\(/g, '(').replace(/\\\)/g, ')').replace(/(^|[^\\])([+?])/g, '$1\\$2')
      re = new RegExp(has('w') ? `\\b(?:${fonte})\\b` : has('F') ? padrao.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : fonte, has('i') ? 'gi' : 'g')
    } catch {
      return { out: '', err: `grep: Invalid regular expression\n`, cod: 2 }
    }
    const arqs: string[] = []
    if (has('r') || has('R')) {
      for (const x of arqsBrutos.length ? arqsBrutos : ['.']) this.andar(this.abs(x), (c, n) => { if (n.t === 'f') arqs.push(x === '.' ? '.' + c.slice(this.cwd.length) : x.replace(/\/$/, '') + c.slice(this.abs(x).length)) })
    } else arqs.push(...arqsBrutos)
    const fontes: [string | undefined, string][] = []
    let err = ''
    if (!arqs.length) fontes.push([undefined, entrada ?? ''])
    for (const x of arqs) {
      const n = this.no(this.abs(x))
      if (!n) err += `grep: ${x}: No such file or directory\n`
      else if (n.t === 'd') err += `grep: ${x}: Is a directory\n`
      else if (n.t === 'f') fontes.push([x, n.c])
    }
    const prefixo = (fontes.length > 1 || has('r') || has('R')) && !has('h')
    const out: string[] = []
    let total = 0
    for (const [nome, t] of fontes) {
      let cont = 0
      const ls = t.replace(/\n$/, '').split('\n')
      ls.forEach((l, i) => {
        re.lastIndex = 0
        const bate = re.test(l) !== has('v')
        if (!bate) return
        cont++
        if (has('c') || has('l')) return
        if (has('o') && !has('v')) {
          re.lastIndex = 0
          for (const m of l.match(re) ?? []) out.push(`${prefixo ? nome + ':' : ''}${m}`)
          return
        }
        out.push(`${prefixo ? nome + ':' : ''}${has('n') ? `${i + 1}:` : ''}${l}`)
      })
      if (has('c')) out.push(`${prefixo ? nome + ':' : ''}${cont}`)
      if (has('l') && cont) out.push(nome ?? '(standard input)')
      total += cont
    }
    return { out: out.join('\n') + (out.length ? '\n' : ''), err, cod: total ? 0 : err ? 2 : 1 }
  }

  private sed(a: string[], entrada?: string) {
    const noLugar = a.some((x) => /^-[a-zA-Z]*i/.test(x))
    const silencioso = a.some((x) => /^-[a-zA-Z]*n/.test(x))
    const ext = a.some((x) => /^-[a-zA-Z]*[Er]/.test(x))
    const exprs: string[] = []
    const resto: string[] = []
    for (let k = 0; k < a.length; k++) {
      if (a[k] === '-e') exprs.push(a[++k])
      else if (/^-[a-zA-Z]+$/.test(a[k])) continue
      else resto.push(a[k])
    }
    if (!exprs.length) exprs.push(resto.shift() ?? '')
    const conv = (p: string) => (ext ? p : p.replace(/\\\(/g, '\u0001').replace(/\\\)/g, '\u0002').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/\u0001/g, '(').replace(/\u0002/g, ')').replace(/\\\+/g, '+').replace(/(^|[^\\])\+/g, '$1\\+'))
    type Regra = { end?: [number | RegExp, (number | RegExp)?]; cmd: 's' | 'd' | 'p' | 'i' | 'a'; re?: RegExp; rep?: string; texto?: string }
    const regras: Regra[] = []
    for (const e of exprs) {
      const m = e.match(/^(?:(\d+|\$|\/[^/]*\/)(?:,(\d+|\$|\/[^/]*\/))?)?\s*(s(.)(.*?)\4(.*?)\4([gi]*)|d|p|[ia]\\?\s?[^]*)$/)
      if (!m) return { out: '', err: `sed: -e expression #1, char ${e.length}: unknown command: \`${e.slice(-1)}'\n`, cod: 1 }
      const end = m[1] ? [m[1].startsWith('/') ? new RegExp(conv(m[1].slice(1, -1))) : m[1] === '$' ? -1 : Number(m[1]), m[2] ? (m[2].startsWith('/') ? new RegExp(conv(m[2].slice(1, -1))) : m[2] === '$' ? Infinity : Number(m[2])) : undefined] as Regra['end'] : undefined
      if (m[3].startsWith('s')) regras.push({ end, cmd: 's', re: new RegExp(conv(m[5]), (m[7].includes('g') ? 'g' : '') + (m[7].includes('i') ? 'i' : '')), rep: m[6].replace(/\\(\d)/g, '$$$1').replace(/&/g, '$$&') })
      else if (/^[ia]/.test(m[3])) regras.push({ end, cmd: m[3][0] as 'i' | 'a', texto: m[3].replace(/^[ia]\\?\s?/, '') })
      else regras.push({ end, cmd: m[3] as 'd' | 'p' })
    }
    const arq = resto[0]
    const t = arq !== undefined ? this.ler(arq) : entrada ?? ''
    if (t === undefined) return { out: '', err: `sed: can't read ${arq}: No such file or directory\n`, cod: 2 }
    const ls = t.replace(/\n$/, '').split('\n')
    const out: string[] = []
    const dentro = new Map<Regra, boolean>()
    ls.forEach((l0, i) => {
      let l = l0
      let apagada = false
      const depois: string[] = []
      for (const r of regras) {
        let vale = true
        if (r.end) {
          const [x, y] = r.end
          const bate = (z: number | RegExp) => (typeof z === 'number' ? (z === -1 ? i === ls.length - 1 : i + 1 === z) : z.test(l0))
          if (y === undefined) vale = bate(x)
          else {
            if (!dentro.get(r) && bate(x)) { dentro.set(r, true); vale = true }
            else if (dentro.get(r)) { vale = true; if (typeof y === 'number' ? i + 1 >= y : y.test(l0)) dentro.set(r, false) }
            else vale = false
          }
        }
        if (!vale) continue
        if (r.cmd === 'i') { if (!silencioso) out.push(r.texto!); continue }
        if (r.cmd === 'a') { depois.push(r.texto!); continue }
        if (r.cmd === 'd') { apagada = true; break }
        if (r.cmd === 'p') out.push(l)
        if (r.cmd === 's') l = l.replace(r.re!, r.rep!)
      }
      if (!apagada && !silencioso) out.push(l)
      if (!silencioso) out.push(...depois)
    })
    const res = out.join('\n') + (out.length ? '\n' : '')
    if (noLugar && arq) { this.escrever(arq, res); return { out: '', err: '', cod: 0 } }
    return { out: res, err: '', cod: 0 }
  }

  /** Um awk pequeno: os padrões que aparecem no dia a dia. */
  private awk(a: string[], entrada?: string) {
    let sep: RegExp | string = /\s+/
    const resto: string[] = []
    for (let k = 0; k < a.length; k++) {
      if (a[k] === '-F') sep = a[++k]
      else if (a[k].startsWith('-F')) sep = a[k].slice(2)
      else resto.push(a[k])
    }
    const [prog, arq] = resto
    if (!prog) return { out: '', err: 'usage: awk [-F fs] \'program\' [file ...]\n', cod: 2 }
    const t = arq !== undefined ? this.ler(arq) : entrada ?? ''
    if (t === undefined) return { out: '', err: `awk: cannot open "${arq}" (No such file or directory)\n`, cod: 2 }
    const ls = t.replace(/\n$/, '').split('\n').filter((l, _i, arr) => !(arr.length === 1 && !l))
    const vars: Record<string, number | Record<string, number>> = {}
    const out: string[] = []
    const campos = (l: string) => (typeof sep === 'string' ? l.split(sep) : l.trim().split(sep))
    const valor = (e: string, f: string[], nr: number): string | number => {
      e = e.trim()
      const s = e.match(/^"(.*)"$/)
      if (s) return s[1]
      const cm = e.match(/^\$(\d+|NF)$/)
      if (cm) return cm[1] === '0' ? f.join(typeof sep === 'string' ? sep : ' ') : cm[1] === 'NF' ? f[f.length - 1] : f[Number(cm[1]) - 1] ?? ''
      if (e === 'NF') return f.length
      if (e === 'NR') return nr
      const arr = e.match(/^(\w+)\[(.+)\]$/)
      if (arr) { const o = vars[arr[1]]; return typeof o === 'object' ? o[String(valor(arr[2], f, nr))] ?? 0 : 0 }
      if (/^\d+(\.\d+)?$/.test(e)) return Number(e)
      if (/^\w+$/.test(e)) { const v = vars[e]; return typeof v === 'number' ? v : 0 }
      const ar = e.match(/^(.+?)\s*([+\-*/])\s*(.+)$/)
      if (ar) { const x = Number(valor(ar[1], f, nr)); const y = Number(valor(ar[3], f, nr)); return ar[2] === '+' ? x + y : ar[2] === '-' ? x - y : ar[2] === '*' ? x * y : x / y }
      return e
    }
    const imprimir = (lista: string, f: string[], nr: number) => {
      if (!lista.trim()) return f.join(typeof sep === 'string' ? sep : ' ')
      return lista.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((p) => {
        const partes = p.trim().split(/\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/)
        return partes.map((x) => { const v = valor(x, f, nr); return typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(2) : String(v) }).join('')
      }).join(' ')
    }
    const executar = (acoes: string, f: string[], nr: number) => {
      for (const ac0 of acoes.split(';')) {
        const ac = ac0.trim()
        if (!ac) continue
        let m = ac.match(/^print\s*(.*)$/)
        if (m) { out.push(imprimir(m[1], f, nr)); continue }
        m = ac.match(/^for\s*\((\w+)\s+in\s+(\w+)\)\s*print\s*(.*)$/)
        if (m) {
          const o = vars[m[2]]
          if (typeof o === 'object') for (const k of Object.keys(o)) { vars[m[1]] = 0; out.push(imprimir(m[3].replace(new RegExp(`\\b${m[1]}\\b(?!\\])`, 'g'), `"${k}"`).replace(new RegExp(`\\[${m[1]}\\]`, 'g'), `["${k}"]`), f, nr)) }
          continue
        }
        m = ac.match(/^(\w+)\[(.+)\](\+\+|\s*\+=\s*(.+))$/)
        if (m) {
          const o = (vars[m[1]] = typeof vars[m[1]] === 'object' ? vars[m[1]] : {}) as Record<string, number>
          const k = String(valor(m[2], f, nr))
          o[k] = (o[k] ?? 0) + (m[3] === '++' ? 1 : Number(valor(m[4], f, nr)))
          continue
        }
        m = ac.match(/^(\w+)(\+\+|\s*\+=\s*(.+)|\s*=\s*(.+))$/)
        if (m) {
          const atual = typeof vars[m[1]] === 'number' ? (vars[m[1]] as number) : 0
          vars[m[1]] = m[2] === '++' ? atual + 1 : m[3] !== undefined ? atual + Number(valor(m[3], f, nr)) : Number(valor(m[4]!, f, nr))
        }
      }
    }
    // Separa em regras: [padrão] { ações }
    const regras: { pad: string; acoes: string }[] = []
    const re = /\s*([^{]*?)\s*\{([^}]*)\}/g
    let m: RegExpExecArray | null
    let achou = false
    while ((m = re.exec(prog))) { regras.push({ pad: m[1].trim(), acoes: m[2] }); achou = true }
    if (!achou) regras.push({ pad: prog.trim(), acoes: 'print' })
    const casaPad = (pad: string, f: string[], l: string, nr: number) => {
      if (!pad) return true
      const r = pad.match(/^\/(.*)\/$/)
      if (r) return new RegExp(r[1]).test(l)
      const t2 = pad.match(/^(\$\w+)\s*~\s*\/(.*)\/$/)
      if (t2) return new RegExp(t2[2]).test(String(valor(t2[1], f, nr)))
      const c = pad.match(/^(.+?)\s*(==|!=|>=|<=|>|<)\s*(.+)$/)
      if (c) {
        const x = valor(c[1], f, nr)
        const y = valor(c[3], f, nr)
        const nx = Number(x)
        const ny = Number(y)
        const num = !isNaN(nx) && !isNaN(ny)
        const [p, q] = num ? [nx, ny] : [String(x), String(y)]
        return c[2] === '==' ? p === q : c[2] === '!=' ? p !== q : c[2] === '>' ? p > q : c[2] === '<' ? p < q : c[2] === '>=' ? p >= q : p <= q
      }
      return true
    }
    for (const r of regras) if (r.pad === 'BEGIN') executar(r.acoes, [], 0)
    ls.forEach((l, i) => {
      const f = campos(l)
      for (const r of regras) if (r.pad !== 'BEGIN' && r.pad !== 'END' && casaPad(r.pad, f, l, i + 1)) executar(r.acoes, f, i + 1)
    })
    for (const r of regras) if (r.pad === 'END') executar(r.acoes, [], ls.length)
    return { out: out.join('\n') + (out.length ? '\n' : ''), err: '', cod: 0 }
  }

  private find(a: string[]) {
    const raizes: string[] = []
    let k = 0
    while (k < a.length && !a[k].startsWith('-') && a[k] !== '!') raizes.push(a[k++])
    if (!raizes.length) raizes.push('.')
    const testes: ((c: string, n: No, p: number) => boolean)[] = []
    let max = Infinity
    let acao: 'print' | 'delete' | { exec: string[] } = 'print'
    for (; k < a.length; k++) {
      const op = a[k]
      const v = a[k + 1]
      if (op === '-name' || op === '-iname') { const r = new RegExp(globRe(v).source, op === '-iname' ? 'i' : ''); testes.push((c) => r.test(c.split('/').pop() || '/')); k++ }
      else if (op === '-xtype' && v === 'l') { testes.push((c, n) => n.t === 'l' && !this.no(c)); k++ }
      else if (op === '-type') { testes.push((_, n) => (v === 'd' ? n.t === 'd' : v === 'l' ? n.t === 'l' : n.t === 'f')); k++ }
      else if (op === '-size') {
        const m = v.match(/^([+-]?)(\d+)([ckMG]?)$/)
        if (m) { const mult = { c: 1, k: 1024, M: 1024 ** 2, G: 1024 ** 3, '': 512 }[m[3] as 'c'] ?? 1; const lim = Number(m[2]) * mult; testes.push((_, n) => { if (n.t !== 'f') return false; const t = tamDe(n); return m[1] === '+' ? t > lim : m[1] === '-' ? t < lim : Math.ceil(t / mult) === Number(m[2]) }) }
        k++
      } else if (op === '-mtime') {
        const m = v.match(/^([+-]?)(\d+)$/)
        if (m) testes.push((_, n) => { const d = (n.t === 'l' ? 900 : n.dias) ?? 0; return m[1] === '+' ? d > +m[2] : m[1] === '-' ? d < +m[2] : d === +m[2] })
        k++
      } else if (op === '-user') { testes.push((c, n) => (n.t === 'l' ? 'root' : n.dono ?? (c.startsWith('/home/marina') ? 'marina' : 'root')) === v); k++ }
      else if (op === '-maxdepth') { max = Number(v); k++ }
      else if (op === '-empty') testes.push((_, n) => (n.t === 'f' ? !n.c && !n.tam : n.t === 'd' && !Object.keys(n.f).length))
      else if (op === '-delete') acao = 'delete'
      else if (op === '-exec') {
        const fim = a.indexOf(';', k)
        const fim2 = fim < 0 ? a.length : fim
        acao = { exec: a.slice(k + 1, fim2).filter((x) => x !== '+') }
        k = fim2
      } else if (op === '-print') continue
      else return { out: '', err: `find: unknown predicate \`${op}'\n`, cod: 1 }
    }
    const achados: string[] = []
    let err = ''
    for (const r of raizes) {
      const base = this.abs(r)
      if (!this.no(base)) { err += `find: '${r}': No such file or directory\n`; continue }
      this.andar(base, (c, n, p) => {
        if (p > max) return
        if (testes.every((t) => t(c, n, p))) achados.push(r === '.' ? (c === base ? '.' : '.' + c.slice(base === '/' ? 0 : base.length)) : r.replace(/\/$/, '') + c.slice(base.length))
      })
    }
    if (acao === 'delete') { for (const c of achados.reverse()) this.tirar(this.abs(c)); return { out: '', err, cod: 0 } }
    if (typeof acao === 'object') {
      const outs: string[] = []
      for (const c of achados) { const r = this.comando(acao.exec.map((x) => (x === '{}' ? c : x))); outs.push(r.out + r.err) }
      return { out: outs.join(''), err, cod: 0 }
    }
    return { out: achados.join('\n') + (achados.length ? '\n' : ''), err, cod: err ? 1 : 0 }
  }

  private tar(a: string[]) {
    // --exclude=PADRÃO ou --exclude PADRÃO: deixa de fora o que casar (pelo caminho dentro do arquivo).
    const excluir: RegExp[] = []
    a = a.filter((x, k, arr) => {
      if (x.startsWith('--exclude=')) { excluir.push(globRe(x.slice(10).replace(/^['"]|['"]$/g, '').replace(/\/$/, ''))); return false }
      if (x === '--exclude') { excluir.push(globRe((arr[k + 1] ?? '').replace(/\/$/, ''))); arr[k + 1] = '\u0000'; return false }
      return x !== '\u0000'
    })
    const fora = (rel: string) => excluir.some((r) => r.test(rel.replace(/\/$/, '')) || r.test(rel.replace(/\/$/, '').split('/').pop() ?? ''))
    const ehFlag = (x: string) => /^-[a-zA-Z]+$/.test(x) && x !== '-C'
    const op = (a[0]?.startsWith('-') ? a[0].slice(1) : a[0] ?? '') + a.slice(1).filter(ehFlag).map((x) => x.slice(1)).join('')
    const resto = a.slice(1).filter((x) => !ehFlag(x))
    const iC = resto.indexOf('-C')
    let destino = this.cwd
    if (iC >= 0) { destino = this.abs(resto[iC + 1]); resto.splice(iC, 2) }
    const arquivo = op.includes('f') ? resto.shift() : undefined
    if (!arquivo) return { out: '', err: 'tar: Refusing to read archive contents from terminal (missing -f option?)\n', cod: 2 }
    const v = op.includes('v')
    if (op.includes('c')) {
      if (!resto.length) return { out: '', err: 'tar: Cowardly refusing to create an empty archive\n', cod: 2 }
      const itens: Record<string, No> = {}
      const nomes: string[] = []
      for (const x of resto) {
        const n = this.no(this.abs(x))
        if (!n) return { out: '', err: `tar: ${x}: Cannot stat: No such file or directory\n`, cod: 2 }
        const base = x.replace(/^\//, '').replace(/\/$/, '')
        const copia = structuredClone(n)
        const podar = (no: No, rel: string) => {
          if (no.t !== 'd') return
          for (const [k, filho] of Object.entries(no.f)) {
            if (fora(`${rel}/${k}`)) delete no.f[k]
            else podar(filho, `${rel}/${k}`)
          }
        }
        podar(copia, base)
        itens[x.replace(/^\//, '')] = copia
        this.andar(this.abs(x), (c, nn) => {
          const rel = base + c.slice(this.abs(x).length)
          if (!rel.split('/').some((_, k, partes) => k > 0 && fora(partes.slice(0, k + 1).join('/')))) nomes.push(rel + (nn.t === 'd' ? '/' : ''))
        })
      }
      const total = resto.reduce((s, x) => s + this.tamanhoTotal(this.abs(x)), 0)
      const fator = op.includes('J') ? 0.08 : op.includes('z') ? 0.12 : op.includes('j') ? 0.1 : 1.02
      this.colocar(this.abs(arquivo), { t: 'f', c: JSON.stringify({ tar: itens, nomes }), tam: Math.max(512, Math.round(total * fator)), dono: this.user })
      return { out: v ? nomes.join('\n') + '\n' : '', err: resto.some((x) => x.startsWith('/')) ? "tar: Removing leading `/' from member names\n" : '', cod: 0 }
    }
    const conteudo = this.ler(arquivo)
    if (conteudo === undefined) return { out: '', err: `tar: ${arquivo}: Cannot open: No such file or directory\ntar: Error is not recoverable: exiting now\n`, cod: 2 }
    let dados: { tar: Record<string, No>; nomes: string[] }
    try { dados = JSON.parse(conteudo) } catch { return { out: '', err: 'tar: This does not look like a tar archive\n', cod: 2 } }
    if (op.includes('t')) return { out: dados.nomes.join('\n') + '\n', err: '', cod: 0 }
    if (op.includes('x')) {
      if (!this.no(destino)) return { out: '', err: `tar: ${destino}: Cannot open: No such file or directory\n`, cod: 2 }
      for (const [nome, n] of Object.entries(dados.tar)) this.colocar(`${destino === '/' ? '' : destino}/${nome.replace(/\/$/, '')}`, structuredClone(n))
      return { out: v ? dados.nomes.join('\n') + '\n' : '', err: '', cod: 0 }
    }
    return { out: '', err: "tar: You must specify one of the '-Acdtrux' options\n", cod: 2 }
  }

  private verMan(nomes: string[]) {
    if (!nomes.length) return { out: '', err: 'What manual page do you want?\nFor example, try \'man man\'.\n', cod: 1 }
    const sec = /^\d$/.test(nomes[0]) ? Number(nomes.shift()) : undefined
    const nome = nomes[0]
    const p = Object.values(this.man).find((x) => x.nome === nome && (sec === undefined || x.secao === sec))
    if (!p) return { out: '', err: `No manual entry for ${nome}${sec ? ` in section ${sec}` : ''}\n`, cod: 16 }
    return { out: `${p.nome.toUpperCase()}(${p.secao})\n\n${p.texto}\n\n(no terminal de verdade, o man abre no less: espaço desce, /palavra busca, q sai)\n`, err: '', cod: 0 }
  }

  /** Completa o último pedaço da linha com o Tab. */
  completar(linha: string): string {
    const m = linha.match(/^(.*?)(\S*)$/)!
    const [, antes, parcial] = m
    const ehComando = !antes.trim()
    if (ehComando) {
      const op = BINARIOS.filter((b) => b.startsWith(parcial))
      return op.length === 1 ? antes + op[0] + ' ' : linha
    }
    const parcialReal = parcial.replace(/\\(.)/g, '$1')
    const i = parcialReal.lastIndexOf('/')
    const dir = i >= 0 ? parcialReal.slice(0, i + 1) : ''
    const ini = parcialReal.slice(i + 1)
    const n = this.no(this.abs(dir || '.'))
    if (n?.t !== 'd') return linha
    const op = Object.keys(n.f).filter((k) => k.startsWith(ini) && (ini.startsWith('.') || !k.startsWith('.')))
    if (!op.length) return linha
    const esc = (x: string) => x.replace(/([ '"()&;])/g, '\\$1')
    if (op.length === 1) return antes + dir + esc(op[0]) + (n.f[op[0]].t === 'd' ? '/' : ' ')
    let comum = op[0]
    for (const o of op) while (!o.startsWith(comum)) comum = comum.slice(0, -1)
    return antes + dir + esc(comum)
  }
}
