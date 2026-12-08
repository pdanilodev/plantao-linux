import type { Passo } from './tipos'

/** Marca o primeiro passo ainda não feito cujo padrão casa com a linha digitada. Devolve o índice marcado. */
export function marcarPasso(passos: Passo[], feitos: ReadonlySet<number>, linha: string): number | null {
  const l = linha.trim()
  if (!l) return null
  for (const [i, p] of passos.entries()) {
    if (feitos.has(i) || !p.quando || p.verificar) continue
    try {
      if (new RegExp(p.quando).test(l)) return i
    } catch {
      /* padrão inválido: o validador já avisa */
    }
  }
  return null
}

/** O passo em que a pessoa está: o primeiro ainda não feito. */
export const passoAtual = (passos: Passo[], feitos: ReadonlySet<number>) => passos.findIndex((_, i) => !feitos.has(i))

/** Acompanha o que a pessoa digita no terminal e devolve cada linha completa ao apertar Enter. */
export class LeitorDeLinha {
  private atual = ''
  constructor(private aoLinha: (linha: string) => void) {}
  receber(dados: string) {
    if (dados.startsWith('\x1b')) return
    for (const ch of dados) {
      if (ch === '\r' || ch === '\n') {
        this.aoLinha(this.atual)
        this.atual = ''
      } else if (ch === '\x7f' || ch === '\b') this.atual = this.atual.slice(0, -1)
      else if (ch === '\x03') this.atual = ''
      else if (ch >= ' ') this.atual += ch
    }
  }
}
