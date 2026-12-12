import { describe, expect, it } from 'vitest'
import { aulaNavegar } from './aulaNavegar'
import { aulaArquivos } from './aulaArquivos'
import { aulaLerEditar } from './aulaLerEditar'
import { aulaDocumentacao } from './aulaDocumentacao'
import { aulaPipes } from './aulaPipes'
import { aulaTexto } from './aulaTexto'
import { aulaEncontrar } from './aulaEncontrar'
import { aulaCompactacao } from './aulaCompactacao'

const AULAS = [aulaNavegar, aulaArquivos, aulaLerEditar, aulaDocumentacao, aulaPipes, aulaTexto, aulaEncontrar, aulaCompactacao]
const ERRO = /command not found|No such file|invalid option|cannot (access|stat|open)|unrecognized/

describe('módulo 2: as tarefas do terminal funcionam no shell da aula', () => {
  for (const aula of AULAS) {
    it(aula.id, () => {
      const p = aula.pratica!
      const estado: Record<string, unknown> = {}
      for (const t of p.tarefas) {
        expect(t.combina.test(t.comando), `${aula.id}: a regex não aceita "${t.comando}"`).toBe(true)
        const r = p.executar(t.comando, estado)
        if (/2>\s*\/dev\/null/.test(t.comando)) continue
        expect(r.saida, `${aula.id}: ${t.comando}`).not.toMatch(ERRO)
      }
    })
  }
})
