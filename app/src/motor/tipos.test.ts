import { expect, it } from 'vitest'
import { lerVerificacao } from './tipos'

it('lê a saída do verificar.sh e ignora o resto', () => {
  const saida = 'OK    Partição expandida\r\nFALHA LV estendido\nlixo qualquer\n  OK  /data com mais de 20% livre  \n'
  expect(lerVerificacao(saida)).toEqual([
    { ok: true, texto: 'Partição expandida' },
    { ok: false, texto: 'LV estendido' },
    { ok: true, texto: '/data com mais de 20% livre' },
  ])
})
