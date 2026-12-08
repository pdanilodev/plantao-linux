import type { Progresso } from '../progresso/progresso'
import type { Chamado, Prioridade, Servidor } from './tipos'

const PESO: Record<Prioridade, number> = { P0: 0, P1: 1, P2: 2, P3: 3 }
export const porPrioridade = (a: Chamado, b: Chamado) => PESO[a.prioridade] - PESO[b.prioridade] || a.id - b.id

/** Ordem de jogo: por nível; nos níveis 1 a 3 segue a trilha de aprendizado (o número), depois a urgência. */
export const ordemDeJogo = (a: Chamado, b: Chamado) =>
  a.nivel - b.nivel || Number(Boolean(a.prova)) - Number(Boolean(b.prova)) || (a.nivel <= 3 ? a.id - b.id : porPrioridade(a, b))

export const resolvido = (c: Chamado, p: Progresso) => Boolean(p.resolvidos[c.id])

/** Por que um chamado não pode ser aberto ainda (ou null se pode). */
export function bloqueio(c: Chamado, todos: Chamado[], p: Progresso): string | null {
  if (c.rascunho) return 'em breve'
  if (c.prova) {
    const faltam = todos.filter((o) => o.nivel === c.nivel && !o.prova && !o.rascunho && !resolvido(o, p)).length
    if (faltam > 0) return `🔒 faltam ${faltam}`
  }
  return null
}

export type EstadoServidor = 'saudavel' | 'atencao' | 'incidente'

/** O chamado mais urgente ainda aberto num servidor decide como ele aparece no mapa. */
export function estadoDoServidor(s: Servidor, chamados: Chamado[], p: Progresso): { estado: EstadoServidor; chamado?: Chamado } {
  const abertos = chamados.filter((c) => c.servidor === s.id && !c.rascunho && !resolvido(c, p))
  if (!abertos.length) return { estado: 'saudavel' }
  const urgente = [...abertos].sort(porPrioridade)[0]
  const proximo = [...abertos].filter((c) => !bloqueio(c, chamados, p)).sort(ordemDeJogo)[0] ?? urgente
  return { estado: PESO[urgente.prioridade] <= 1 ? 'incidente' : 'atencao', chamado: proximo }
}

/** Disponibilidade da empresa: cada chamado aberto derruba um pouco, conforme a prioridade. */
export function disponibilidade(chamados: Chamado[], p: Progresso) {
  const queda: Record<Prioridade, number> = { P0: 1.2, P1: 0.4, P2: 0.2, P3: 0.1 }
  const total = chamados.filter((c) => !c.rascunho && !resolvido(c, p)).reduce((s, c) => s + queda[c.prioridade], 0)
  return Math.max(90, 99.9 - total)
}

export const corPrioridade = (pr: Prioridade) => (pr === 'P0' || pr === 'P1' ? 'rosa' : pr === 'P2' ? 'ambar' : 'violeta')

export const relogio = (segundos: number) => {
  const s = Math.max(0, Math.round(segundos))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`
}

export const iniciais = (nome: string) =>
  nome
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
