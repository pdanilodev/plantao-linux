import bruto from 'virtual:conteudo'
import type { Conteudo } from './tipos'

export const conteudo = bruto as Conteudo

export const capitulo = (n: number) => conteudo.capitulos.find((c) => c.numero === n)
export const chamadosDoCapitulo = (n: number) => conteudo.chamados.filter((c) => c.capitulo === n)

/** Um minuto de jogo dura 30 segundos de relógio: a história anda sem fazer a pessoa esperar. */
export const MINUTO_DE_JOGO_MS = 30_000
