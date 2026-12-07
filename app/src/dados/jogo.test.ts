import { expect, it } from 'vitest'
import { VAZIO, registrar } from '../progresso/progresso'
import { bloqueio, disponibilidade, estadoDoServidor, relogio } from './jogo'
import type { Chamado } from './tipos'

const base = { capitulo: 1, sla_minutos: 30, xp: 50, habilidades: [], maquina: { distro: 'debian-12', modo: 'navegador' as const }, usuario: { nome: 'A', setor: 'B', mensagens: [] }, criterios: [], dicas: [], pasta: '', scripts: {} }
const c = (id: number, extra: Partial<Chamado>): Chamado => ({ ...base, id, titulo: `#${id}`, nivel: 1, prioridade: 'P3', servidor: 's', ...extra })
const todos = [c(1011, {}), c(1012, { prioridade: 'P1' }), c(1015, { prova: true }), c(1016, { rascunho: true })]

it('a prova só libera depois dos outros chamados do nível', () => {
  expect(bloqueio(todos[2], todos, VAZIO)).toBe('🔒 faltam 2')
  const p = registrar(registrar(VAZIO, 1011, { em: 0, segundos: 1, dicas: 0, xp: 1 }), 1012, { em: 0, segundos: 1, dicas: 0, xp: 1 })
  expect(bloqueio(todos[2], todos, p)).toBeNull()
  expect(bloqueio(todos[3], todos, p)).toBe('em breve')
})

it('o servidor mostra o chamado mais urgente', () => {
  const s = { id: 's', nome: 's', funcao: '', x: 0, y: 0 }
  expect(estadoDoServidor(s, todos, VAZIO)).toMatchObject({ estado: 'incidente', chamado: { id: 1012 } })
  const p = registrar(VAZIO, 1012, { em: 0, segundos: 1, dicas: 0, xp: 1 })
  expect(estadoDoServidor(s, todos, p)).toMatchObject({ estado: 'atencao', chamado: { id: 1011 } })
})

it('disponibilidade cai com chamados abertos', () => {
  expect(disponibilidade(todos, VAZIO)).toBeCloseTo(99.9 - 0.1 - 0.4 - 0.1)
})

it('formata o relógio', () => {
  expect(relogio(5)).toBe('00:05')
  expect(relogio(3725)).toBe('1:02:05')
})
