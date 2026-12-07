import type { RaioX } from '../tipos'
import { cor, palavras, type Cenario } from './cenario'

/**
 * Um sistema de arquivos em memória com um shell pequeno: o bastante para os
 * chamados do nível 1 no modo demonstração (navegar, achar, copiar, mover, ler logs).
 */
type No = { tipo: 'pasta'; filhos: Record<string, No> } | { tipo: 'arquivo'; conteudo: string }

const pasta = (): No => ({ tipo: 'pasta', filhos: {} })

export interface Montagem {
  /** Cria os arquivos iniciais do chamado. */
  montar(fs: SistemaArquivos): void
  /** Mesma saída que o verificar.sh do chamado. */
  verificar(fs: SistemaArquivos): string
  cwd?: string
}

export class SistemaArquivos {
  raiz: No = pasta()

  partes(caminho: string) {
    return caminho.split('/').filter(Boolean)
  }

  no(caminho: string): No | undefined {
    let atual: No = this.raiz
    for (const p of this.partes(caminho)) {
      if (atual.tipo !== 'pasta') return undefined
      const prox: No | undefined = atual.filhos[p]
      if (!prox) return undefined
      atual = prox
    }
    return atual
  }

  existe = (c: string) => this.no(c) !== undefined
  ehPasta = (c: string) => this.no(c)?.tipo === 'pasta'
  ehArquivo = (c: string) => this.no(c)?.tipo === 'arquivo'

  mkdir(caminho: string) {
    let atual = this.raiz
    for (const p of this.partes(caminho)) {
      if (atual.tipo !== 'pasta') throw new Error('não é uma pasta')
      atual.filhos[p] ??= pasta()
      atual = atual.filhos[p]
    }
  }

  escrever(caminho: string, conteudo: string) {
    const ps = this.partes(caminho)
    const nome = ps.pop()!
    this.mkdir(ps.join('/'))
    const pai = this.no('/' + ps.join('/'))
    if (pai?.tipo !== 'pasta') throw new Error('pasta não existe')
    pai.filhos[nome] = { tipo: 'arquivo', conteudo }
  }

  ler(caminho: string) {
    const n = this.no(caminho)
    return n?.tipo === 'arquivo' ? n.conteudo : undefined
  }

  listar(caminho: string) {
    const n = this.no(caminho)
    return n?.tipo === 'pasta' ? Object.keys(n.filhos).sort() : []
  }

  remover(caminho: string) {
    const ps = this.partes(caminho)
    const nome = ps.pop()!
    const pai = this.no('/' + ps.join('/'))
    if (pai?.tipo === 'pasta') delete pai.filhos[nome]
  }

  /** Todos os arquivos (não pastas) abaixo de um caminho. */
  arquivosAbaixo(caminho: string): string[] {
    const out: string[] = []
    const andar = (c: string, n: No) => {
      if (n.tipo === 'arquivo') out.push(c)
      else for (const [k, f] of Object.entries(n.filhos)) andar(`${c === '/' ? '' : c}/${k}`, f)
    }
    const n = this.no(caminho)
    if (n) andar(caminho, n)
    return out
  }

  clonar() {
    return structuredClone(this.raiz)
  }
}

const AJUDA = `Comandos deste cenário (modo demonstração):
  pwd  ls [-l]  cd PASTA  cat ARQ  head [-n N]  tail [-n N]  wc -l
  find PASTA -name PADRÃO       grep [-m N] TEXTO ARQ
  cp ORIGEM DESTINO  mv ORIGEM... DESTINO  mkdir [-p] PASTA  rm ARQ
  sed -i 's/antes/depois/' ARQ   echo TEXTO
  Também funcionam o | (pipe), o > (gravar em arquivo) e curingas como *.pdf.`

const casa = (padrao: string, nome: string) =>
  new RegExp('^' + padrao.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$').test(nome)

export class CenarioArquivos implements Cenario {
  fs = new SistemaArquivos()
  cwd: string
  private hostname: string

  constructor(private montagem: Montagem, hostname = 'garagem-01') {
    this.hostname = hostname
    montagem.montar(this.fs)
    this.cwd = montagem.cwd ?? '/root'
    this.fs.mkdir(this.cwd)
  }

  boasVindas = [
    cor.fraco('Debian GNU/Linux 12 (bookworm) · garagem-01'),
    cor.ambar('modo demonstração: esta máquina é simulada até as imagens reais ficarem prontas.'),
    cor.fraco('Digite "ajuda" para ver os comandos deste cenário.'),
    '',
  ].join('\r\n')

  prompt() {
    const mostra = this.cwd === '/root' ? '~' : this.cwd
    return `${cor.verde(`root@${this.hostname}`)}:${cor.ciano(mostra)}# `
  }

  private abs(c: string) {
    if (c === '~') return '/root'
    if (c.startsWith('~/')) c = '/root/' + c.slice(2)
    const base = c.startsWith('/') ? [] : this.fs.partes(this.cwd)
    for (const p of c.split('/')) {
      if (!p || p === '.') continue
      if (p === '..') base.pop()
      else base.push(p)
    }
    return '/' + base.join('/')
  }

  /** Expande curingas como *.pdf ou /srv/entrada/contrato-*. */
  private expandir(arg: string): string[] {
    if (!/[*?]/.test(arg)) return [arg]
    const i = arg.lastIndexOf('/')
    const dir = i >= 0 ? arg.slice(0, i) || '/' : '.'
    const padrao = arg.slice(i + 1)
    const nomes = this.fs.listar(this.abs(dir)).filter((n) => casa(padrao, n))
    if (!nomes.length) return [arg]
    return nomes.map((n) => (i >= 0 ? `${arg.slice(0, i)}/${n}` : n))
  }

  rodar(linha: string): string | null {
    linha = linha.trim()
    if (!linha) return ''
    if (linha === 'clear') return null
    // > redireciona a saída para um arquivo
    let destino: string | undefined
    const r = linha.match(/^(.*?)\s*>\s*(\S+)\s*$/)
    if (r && !linha.startsWith('sed')) {
      linha = r[1]
      destino = r[2]
    }
    let entrada: string | undefined
    let saida = ''
    for (const parte of linha.split('|')) {
      const res = this.comando(parte.trim(), entrada)
      if (res.erro) return res.erro
      saida = res.saida
      entrada = saida
    }
    if (destino) {
      const alvo = this.abs(destino)
      if (this.fs.ehPasta(alvo)) return `bash: ${destino}: É um diretório`
      this.fs.escrever(alvo, saida.endsWith('\n') || !saida ? saida : saida + '\n')
      return ''
    }
    return saida.replace(/\n$/, '')
  }

  private comando(texto: string, entrada?: string): { saida: string; erro?: string } {
    const bruto = palavras(texto)
    if (!bruto.length) return { saida: '' }
    const [cmd, ...resto] = bruto
    const args = resto.flatMap((a) => this.expandir(a))
    const ok = (saida: string) => ({ saida })
    const erro = (e: string) => ({ saida: '', erro: e })
    switch (cmd) {
      case 'ajuda':
      case 'help':
        return ok(AJUDA)
      case 'pwd':
        return ok(this.cwd)
      case 'whoami':
        return ok('root')
      case 'hostname':
        return ok(this.hostname)
      case 'echo':
        return ok(args.join(' ') + '\n')
      case 'cd': {
        const alvo = this.abs(args[0] ?? '~')
        if (!this.fs.existe(alvo)) return erro(`bash: cd: ${args[0]}: Arquivo ou diretório inexistente`)
        if (!this.fs.ehPasta(alvo)) return erro(`bash: cd: ${args[0]}: Não é um diretório`)
        this.cwd = alvo
        return ok('')
      }
      case 'ls': {
        const longo = args.some((a) => /^-\w*l/.test(a))
        const alvos = args.filter((a) => !a.startsWith('-'))
        const lista = alvos.length ? alvos : ['.']
        const blocos: string[] = []
        for (const a of lista) {
          const c = this.abs(a)
          if (!this.fs.existe(c)) return erro(`ls: não foi possível acessar '${a}': Arquivo ou diretório inexistente`)
          if (this.fs.ehArquivo(c)) {
            blocos.push(a)
            continue
          }
          const itens = this.fs.listar(c).map((n) => {
            const pastaN = this.fs.ehPasta(`${c}/${n}`)
            const nome = pastaN ? cor.ciano(n) : n
            if (!longo) return nome
            const tam = pastaN ? 4096 : (this.fs.ler(`${c}/${n}`) ?? '').length
            return `${pastaN ? 'drwxr-xr-x' : '-rw-r--r--'} 1 root root ${String(tam).padStart(6)} dez  7 09:14 ${nome}`
          })
          blocos.push((lista.length > 1 ? `${a}:\n` : '') + itens.join(longo ? '\n' : '  '))
        }
        return ok(blocos.join('\n\n'))
      }
      case 'cat': {
        if (!args.length && entrada !== undefined) return ok(entrada)
        const partes: string[] = []
        for (const a of args) {
          const c = this.abs(a)
          if (this.fs.ehPasta(c)) return erro(`cat: ${a}: É um diretório`)
          const t = this.fs.ler(c)
          if (t === undefined) return erro(`cat: ${a}: Arquivo ou diretório inexistente`)
          partes.push(t)
        }
        return ok(partes.join(''))
      }
      case 'head':
      case 'tail': {
        let n = 10
        const iN = args.indexOf('-n')
        if (iN >= 0) n = Number(args[iN + 1])
        const arq = args.find((a, i) => !a.startsWith('-') && (iN < 0 || i !== iN + 1))
        const t = arq ? this.fs.ler(this.abs(arq)) : entrada
        if (t === undefined) return erro(`${cmd}: não foi possível abrir '${arq}' para leitura`)
        const linhas = t.replace(/\n$/, '').split('\n')
        return ok((cmd === 'head' ? linhas.slice(0, n) : linhas.slice(-n)).join('\n') + '\n')
      }
      case 'wc': {
        const arq = args.find((a) => !a.startsWith('-'))
        const t = arq ? this.fs.ler(this.abs(arq)) : entrada
        if (t === undefined) return erro(`wc: ${arq}: Arquivo ou diretório inexistente`)
        const n = t ? t.replace(/\n$/, '').split('\n').length : 0
        return ok(`${n}${arq ? ' ' + arq : ''}\n`)
      }
      case 'grep': {
        let max = Infinity
        const iM = args.indexOf('-m')
        if (iM >= 0) max = Number(args[iM + 1])
        const resto2 = args.filter((a, i) => !a.startsWith('-') && !(iM >= 0 && i === iM + 1))
        const [padrao, arq] = resto2
        if (!padrao) return erro('uso: grep TEXTO [ARQUIVO]')
        const t = arq ? this.fs.ler(this.abs(arq)) : entrada
        if (t === undefined) return erro(`grep: ${arq}: Arquivo ou diretório inexistente`)
        const achou = t.split('\n').filter((l) => l.includes(padrao)).slice(0, max)
        return ok(achou.length ? achou.join('\n') + '\n' : '')
      }
      case 'find': {
        const raiz = args[0] && !args[0].startsWith('-') ? args[0] : '.'
        const iNome = args.indexOf('-name')
        const iTipo = args.indexOf('-type')
        const padrao = iNome >= 0 ? args[iNome + 1] : '*'
        const tipo = iTipo >= 0 ? args[iTipo + 1] : undefined
        const base = this.abs(raiz)
        if (!this.fs.existe(base)) return erro(`find: '${raiz}': Arquivo ou diretório inexistente`)
        const out: string[] = []
        const andar = (c: string, mostra: string) => {
          const nome = c.split('/').pop() || '/'
          const ehP = this.fs.ehPasta(c)
          if (casa(padrao, nome) && (!tipo || (tipo === 'd') === ehP)) out.push(mostra)
          if (ehP) for (const f of this.fs.listar(c)) andar(`${c === '/' ? '' : c}/${f}`, `${mostra === '/' ? '' : mostra}/${f}`)
        }
        andar(base, raiz)
        return ok(out.join('\n') + (out.length ? '\n' : ''))
      }
      case 'mkdir': {
        const p = args.includes('-p')
        for (const a of args.filter((x) => !x.startsWith('-'))) {
          const c = this.abs(a)
          if (this.fs.existe(c)) {
            if (!p) return erro(`mkdir: não foi possível criar o diretório "${a}": Arquivo existe`)
            continue
          }
          const pai = c.slice(0, c.lastIndexOf('/')) || '/'
          if (!p && !this.fs.ehPasta(pai)) return erro(`mkdir: não foi possível criar o diretório "${a}": Arquivo ou diretório inexistente`)
          this.fs.mkdir(c)
        }
        return ok('')
      }
      case 'cp':
      case 'mv': {
        const lista = args.filter((a) => !a.startsWith('-'))
        if (lista.length < 2) return erro(`${cmd}: falta o destino`)
        const destino = this.abs(lista.pop()!)
        const varios = lista.length > 1
        if (varios && !this.fs.ehPasta(destino)) return erro(`${cmd}: o destino '${destino}' não é um diretório`)
        for (const o of lista) {
          const c = this.abs(o)
          const n = this.fs.no(c)
          if (!n) return erro(`${cmd}: não foi possível obter estado de '${o}': Arquivo ou diretório inexistente`)
          const nome = c.split('/').pop()!
          const final = this.fs.ehPasta(destino) ? `${destino === '/' ? '' : destino}/${nome}` : destino
          const pai = final.slice(0, final.lastIndexOf('/')) || '/'
          if (!this.fs.ehPasta(pai)) return erro(`${cmd}: não foi possível criar '${final}': Arquivo ou diretório inexistente`)
          if (n.tipo === 'pasta') {
            if (cmd === 'cp' && !args.some((a) => /^-\w*r/i.test(a))) return erro(`cp: -r não especificado; omitindo diretório '${o}'`)
            this.fs.mkdir(final)
            const alvo = this.fs.no(pai)
            if (alvo?.tipo === 'pasta') alvo.filhos[final.split('/').pop()!] = structuredClone(n)
          } else this.fs.escrever(final, n.conteudo)
          if (cmd === 'mv') this.fs.remover(c)
        }
        return ok('')
      }
      case 'rm': {
        for (const a of args.filter((x) => !x.startsWith('-'))) {
          const c = this.abs(a)
          if (!this.fs.existe(c)) return erro(`rm: não foi possível remover '${a}': Arquivo ou diretório inexistente`)
          if (this.fs.ehPasta(c) && !args.some((x) => /^-\w*r/.test(x))) return erro(`rm: não foi possível remover '${a}': É um diretório`)
          this.fs.remover(c)
        }
        return ok('')
      }
      case 'sed': {
        const m = texto.match(/^sed\s+-i\s+['"]s\/(.*?)\/(.*?)\/(g?)['"]\s+(\S+)$/)
        if (!m) return erro("uso no modo demonstração: sed -i 's/antes/depois/' ARQUIVO")
        const c = this.abs(m[4])
        const t = this.fs.ler(c)
        if (t === undefined) return erro(`sed: não foi possível ler ${m[4]}: Arquivo ou diretório inexistente`)
        this.fs.escrever(c, t.split('\n').map((l) => (m[3] ? l.split(m[1]).join(m[2]) : l.replace(m[1], m[2]))).join('\n'))
        return ok('')
      }
      case 'nano':
      case 'vim':
      case 'vi':
        return erro(cor.ambar(`${cmd} chega com as máquinas reais. Na demonstração, use: sed -i 's/antes/depois/' ARQUIVO`))
      default:
        return erro(`bash: ${cmd}: comando não encontrado ${cor.fraco('(modo demonstração: digite "ajuda")')}`)
    }
  }

  raioX(): RaioX {
    return {
      arquivos: {
        cwd: this.cwd,
        itens: this.fs.listar(this.cwd).map((nome) => ({ nome, pasta: this.fs.ehPasta(`${this.cwd === '/' ? '' : this.cwd}/${nome}`) })),
      },
    }
  }

  verificar() {
    return this.montagem.verificar(this.fs)
  }

  estado() {
    return { raiz: this.fs.clonar(), cwd: this.cwd }
  }

  restaurar(estado: unknown) {
    const e = estado as { raiz: No; cwd: string }
    this.fs.raiz = structuredClone(e.raiz)
    this.cwd = e.cwd
  }
}
