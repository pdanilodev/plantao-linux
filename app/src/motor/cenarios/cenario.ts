import type { RaioX } from '../tipos'

/** Um cenário simula, no modo demonstração, a máquina de um chamado. */
export interface Cenario {
  boasVindas: string
  prompt(): string
  /** Roda uma linha de comando e devolve a saída (com quebras \n). null limpa a tela. */
  rodar(linha: string): string | null
  raioX(): RaioX
  /** Mesma saída que o verificar.sh do chamado daria. */
  verificar(): string
  estado(): unknown
  restaurar(estado: unknown): void
}

export const cor = {
  verde: (s: string) => `\x1b[38;2;95;196;138m${s}\x1b[0m`,
  ciano: (s: string) => `\x1b[38;2;125;163;200m${s}\x1b[0m`,
  rosa: (s: string) => `\x1b[38;2;240;69;58m${s}\x1b[0m`,
  ambar: (s: string) => `\x1b[38;2;242;193;78m${s}\x1b[0m`,
  violeta: (s: string) => `\x1b[38;2;157;187;216m${s}\x1b[0m`,
  fraco: (s: string) => `\x1b[38;2;92;97;104m${s}\x1b[0m`,
  forte: (s: string) => `\x1b[1m${s}\x1b[0m`,
}

/** Divide uma linha de comando em palavras, respeitando aspas simples e duplas. */
export function palavras(linha: string): string[] {
  const out: string[] = []
  let atual = ''
  let aspas: string | null = null
  let tem = false
  for (const ch of linha) {
    if (aspas) {
      if (ch === aspas) aspas = null
      else atual += ch
    } else if (ch === '"' || ch === "'") {
      aspas = ch
      tem = true
    } else if (/\s/.test(ch)) {
      if (atual || tem) out.push(atual)
      atual = ''
      tem = false
    } else atual += ch
  }
  if (atual || tem) out.push(atual)
  return out
}
