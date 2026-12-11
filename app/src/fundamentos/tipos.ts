import type { ReactNode } from 'react'

export interface Secao {
  id: string
  titulo: string
  conteudo: ReactNode
}

export interface Pergunta {
  texto: string
  opcoes: string[]
  certa: number
  explica: string
}

/** Resposta do terminal de prática: texto a mostrar e, se mudar, o novo prompt. */
export interface Resposta {
  saida: string
  prompt?: string
}

export interface Pratica {
  /** Texto de abertura do terminal. */
  abertura: string
  prompt: string
  /** Tarefas guiadas: marcadas sozinhas quando a linha digitada combina. */
  tarefas: { texto: string; comando: string; combina: RegExp }[]
  /** Interpreta uma linha. Recebe o estado da sessão para lembrar coisas (estar conectado, por exemplo). */
  executar: (linha: string, estado: Record<string, unknown>) => Resposta
}

export interface Aula {
  id: string
  numero: number
  titulo: string
  resumo: string
  aprende: string[]
  minutos: number
  icone: ReactNode
  secoes: Secao[]
  pratica: Pratica
  quiz: Pergunta[]
}
