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
  /** Completa a linha com o Tab, se o terminal souber. */
  completar?: (linha: string, estado: Record<string, unknown>) => string
}

/** Um diagnóstico guiado: um sintoma real e, a cada etapa, a escolha do próximo comando. */
export interface Investigacao {
  titulo: string
  /** O que o chamado diz, com as palavras de quem abriu. */
  sintoma: string
  quem?: string
  etapas: {
    pergunta: string
    opcoes: { cmd: string; saida: string; nota: string; certa?: boolean }[]
  }[]
  causa: string
  solucao: string[]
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
  /** Aulas que vale ter feito antes (ids da trilha). */
  antes?: string[]
  /** Diferenças entre as famílias: [tema, Debian/Ubuntu, Rocky/RHEL]. */
  diferencas?: [string, string, string][]
  /** "Como quebra": diagnósticos guiados de problemas reais. */
  investigacoes?: Investigacao[]
  /** A cola da aula: [comando, o que faz]. */
  cola?: [string, string][]
}
