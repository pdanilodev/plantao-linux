import { describe, expect, it } from 'vitest'
import { VAZIO, calcularXp, codificar, concluirAula, decodificar, deArquivo, nivelDe, paraArquivo, registrar } from './progresso'

const comDois = registrar(registrar(VAZIO, 1011, { em: 1765100000000, segundos: 312, dicas: 1, xp: 50 }), 1042, {
  em: 1765110000000, segundos: 660, dicas: 0, xp: 220,
})

describe('progresso', () => {
  it('soma XP e não conta o mesmo chamado duas vezes', () => {
    expect(comDois.xp).toBe(270)
    expect(registrar(comDois, 1042, { em: 0, segundos: 1, dicas: 0, xp: 999 }).xp).toBe(270)
  })

  it('desconta dicas e corta pela metade com SLA estourado', () => {
    expect(calcularXp(220, 35, false)).toBe(185)
    expect(calcularXp(220, 35, true)).toBe(93)
    expect(calcularXp(50, 80, false)).toBe(0)
  })

  it('calcula o nível a partir do XP', () => {
    expect(nivelDe(0)).toEqual({ nivel: 1, noNivel: 0, total: 300 })
    expect(nivelDe(980).nivel).toBe(4)
    expect(nivelDe(99999).nivel).toBe(12)
  })

  it('código de progresso vai e volta sem perder nada', () => {
    const codigo = codificar(comDois)
    expect(codigo).toMatch(/^PL1-[A-Za-z0-9_-]+-[0-9A-Z]{2}$/)
    const de = decodificar(codigo)
    expect(de.xp).toBe(270)
    expect(de.resolvidos[1042]).toEqual({ em: 1765110000000, segundos: 660, dicas: 0, xp: 220 })
  })

  it('aula concluída fica marcada uma vez e viaja no código', () => {
    const p = concluirAula(concluirAula(comDois, 'boot', 1_000_000), 'boot', 2_000_000)
    expect(p.aulas).toEqual({ boot: 1000 })
    expect(decodificar(codificar(p)).aulas).toEqual({ boot: 1000 })
  })

  it('recusa código digitado errado', () => {
    const codigo = codificar(comDois)
    const errado = codigo.slice(0, 10) + (codigo[10] === 'A' ? 'B' : 'A') + codigo.slice(11)
    expect(() => decodificar(errado)).toThrow(/digitado errado/)
    expect(() => decodificar('qualquer coisa')).toThrow()
  })

  it('arquivo de progresso vai e volta', () => {
    expect(deArquivo(paraArquivo(comDois))).toEqual(comDois)
    expect(() => deArquivo('{"app":"outro"}')).toThrow()
  })
})
