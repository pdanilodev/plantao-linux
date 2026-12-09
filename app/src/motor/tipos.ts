import type { Chamado } from '../dados/tipos'

export interface CamadaDisco {
  camada: 'DISCO' | 'PARTIÇÃO' | 'PV' | 'VG' | 'LV' | 'FS'
  nome: string
  /** Tamanho da camada em GB. */
  total: number
  /** Parte ocupada (só no sistema de arquivos e no VG). */
  usado?: number
  /** Escala comum a todas as camadas, em GB. */
  escala: number
  mudou?: boolean
}

export interface RaioX {
  disco?: CamadaDisco[]
  arquivos?: { cwd: string; itens: { nome: string; pasta: boolean }[] }
}

export interface Criterio {
  texto: string
  ok: boolean
}

export interface Motor {
  readonly tipo: 'demonstracao' | 'v86'
  iniciar(chamado: Chamado): Promise<void>
  /** O que a pessoa digita no terminal. */
  escrever(dados: string): void
  /** O que a máquina responde. Devolve uma função para parar de ouvir. */
  aoReceber(fn: (dados: string) => void): () => void
  raioX(): Promise<RaioX>
  verificar(): Promise<Criterio[]>
  salvarEstado(): Promise<unknown>
  restaurar(estado: unknown): Promise<void>
  encerrar(): void
}

/** Lê a saída do verificar.sh: uma linha por critério, começando com OK ou FALHA. */
export function lerVerificacao(saida: string): Criterio[] {
  return saida
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*(OK|FALHA)\s+(.+?)\s*$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({ ok: m[1] === 'OK', texto: m[2] }))
}
