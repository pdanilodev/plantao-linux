// Lê chamados/ e devolve capítulos e chamados prontos para o site.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'chamados')

const ler = (arquivo) => (existsSync(arquivo) ? readFileSync(arquivo, 'utf8') : undefined)

export function carregarConteudo(raiz = RAIZ) {
  const capitulos = []
  const chamados = []
  const arquivos = []
  for (const pasta of readdirSync(raiz).sort()) {
    const dirCap = join(raiz, pasta)
    if (!statSync(dirCap).isDirectory()) continue
    const capArq = join(dirCap, 'capitulo.yaml')
    if (existsSync(capArq)) {
      arquivos.push(capArq)
      const guiaArq = join(dirCap, 'guia.yaml')
      const cap = parse(readFileSync(capArq, 'utf8'))
      if (existsSync(guiaArq)) {
        arquivos.push(guiaArq)
        cap.guia = parse(readFileSync(guiaArq, 'utf8'))
      }
      capitulos.push(cap)
    }
    for (const sub of readdirSync(dirCap).sort()) {
      const dir = join(dirCap, sub)
      const yamlArq = join(dir, 'chamado.yaml')
      if (!statSync(dir).isDirectory() || !existsSync(yamlArq)) continue
      arquivos.push(yamlArq)
      const c = parse(readFileSync(yamlArq, 'utf8'))
      chamados.push({
        ...c,
        capitulo: Number(pasta.replace(/\D/g, '')),
        pasta: `${pasta}/${sub}`,
        scripts: { quebrar: ler(join(dir, 'quebrar.sh')), verificar: ler(join(dir, 'verificar.sh')) },
        explicacao: ler(join(dir, 'explicacao.md')),
      })
    }
  }
  chamados.sort((a, b) => a.id - b.id)
  const glosArq = join(raiz, 'glossario.yaml')
  let glossario = []
  if (existsSync(glosArq)) {
    arquivos.push(glosArq)
    glossario = parse(readFileSync(glosArq, 'utf8')).sort((a, b) => a.termo.localeCompare(b.termo, 'pt-BR'))
  }
  return { capitulos, chamados, glossario, arquivos }
}
