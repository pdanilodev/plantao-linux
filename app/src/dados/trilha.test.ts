import { expect, it } from 'vitest'
import { LeitorDeLinha, marcarPasso, passoAtual } from './trilha'

const passos = [
  { texto: 'cat', quando: '^cat' },
  { texto: 'sed', quando: '^(sed|nano)\\s' },
  { texto: 'cat de novo', quando: '^cat' },
  { texto: 'verificar', verificar: true },
]

it('marca o primeiro passo ainda não feito que casa', () => {
  const feitos = new Set<number>()
  expect(marcarPasso(passos, feitos, 'cat aviso.html')).toBe(0)
  feitos.add(0)
  expect(marcarPasso(passos, feitos, 'cat aviso.html')).toBe(2)
  expect(marcarPasso(passos, feitos, "sed -i 's/a/b/' x")).toBe(1)
  expect(marcarPasso(passos, feitos, 'ls')).toBeNull()
  expect(passoAtual(passos, feitos)).toBe(1)
})

it('lê linhas digitadas com apagar e Ctrl+C', () => {
  const linhas: string[] = []
  const l = new LeitorDeLinha((x) => linhas.push(x))
  l.receber('lsx\x7f -l\r')
  l.receber('rm tudo\x03pwd\r')
  l.receber('\x1b[A')
  expect(linhas).toEqual(['ls -l', 'pwd'])
})
