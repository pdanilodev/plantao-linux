import type { Montagem, SistemaArquivos } from './arquivos'

/** Montagens do nível 1 no modo demonstração. Espelham o quebrar.sh e o verificar.sh de cada chamado. */

const linha = (ok: boolean, t: string) => `${ok ? 'OK   ' : 'FALHA'} ${t}`

const RELATORIO = '/srv/compartilhado/antigo/2025/backup/relatorio-vendas-novembro.pdf'

export const m1011: Montagem = {
  montar(fs) {
    const B = '/srv/compartilhado'
    for (const m of ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho']) fs.escrever(`${B}/financeiro/2026/relatorio-vendas-${m}.pdf`, `relatorio ${m}\n`)
    fs.escrever(`${B}/antigo/rascunhos/relatorio-vendas-novembro-RASCUNHO.pdf`, 'rascunho sem valores\n')
    fs.escrever(RELATORIO, 'RELATORIO DE VENDAS - NOVEMBRO 2026 - TOTAL 1.284.300\n')
    fs.escrever(`${B}/comercial/propostas/proposta-acme.pdf`, 'proposta\n')
    fs.mkdir('/home/marina')
  },
  verificar(fs) {
    const original = fs.ler(RELATORIO)
    const copia = fs.arquivosAbaixo('/home/marina').some((c) => fs.ler(c) === original && original !== undefined)
    return [linha(copia, 'Cópia do relatório em /home/marina'), linha(original !== undefined, 'Arquivo original continua no lugar')].join('\n')
  },
}

const CONTRATOS = ['acme', 'beta-log', 'nuvem-sul', 'padaria-sol', 'transportes-ok']
const OUTROS = ['foto-evento.jpg', 'planilha-custos.ods', 'nota-fiscal-0931.pdf', 'convite-festa.pdf']

export const m1012: Montagem = {
  montar(fs) {
    for (const c of CONTRATOS) fs.escrever(`/srv/entrada/contrato-${c}.pdf`, `contrato ${c}\n`)
    for (const o of OUTROS) fs.escrever(`/srv/entrada/${o}`, `${o}\n`)
  },
  verificar(fs) {
    const destino = '/srv/juridico/contratos'
    const noJuridico = fs.listar(destino).filter((n) => /^contrato-.*\.pdf$/.test(n)).length
    const naEntrada = fs.listar('/srv/entrada')
    return [
      linha(fs.ehPasta(destino), 'Pasta /srv/juridico/contratos existe'),
      linha(noJuridico === 5, 'Todos os contratos estão no jurídico'),
      linha(!naEntrada.some((n) => n.startsWith('contrato-')), 'Nenhum contrato ficou na entrada'),
      linha(naEntrada.length === 4, 'Os outros arquivos continuam na entrada'),
    ].join('\n')
  },
}

const LOG = '/var/log/vendas/app.log'
const p2 = (n: number) => String(n).padStart(2, '0')

function gerarLog() {
  const linhas: string[] = []
  for (let i = 0; i < 4000; i++) {
    const h = p2(Math.floor(i / 300) + 6)
    const m = p2(i % 60)
    if (i === 1837) linhas.push(`2026-12-07 ${h}:${m}:12 ERRO pagamento recusado pelo gateway (pedido 88213)`)
    else if (i === 2950) linhas.push(`2026-12-07 ${h}:${m}:40 ERRO tempo esgotado no banco`)
    else linhas.push(`2026-12-07 ${h}:${m}:00 INFO pedido processado (${i})`)
  }
  return linhas.join('\n') + '\n'
}

export const m1013: Montagem = {
  montar(fs) {
    fs.escrever(LOG, gerarLog())
    fs.mkdir('/home/rafael')
  },
  verificar(fs) {
    const r = fs.ler('/home/rafael/primeiro-erro.txt')
    const primeira = (fs.ler(LOG) ?? '').split('\n').find((l) => l.includes('ERRO'))
    return [
      linha(r !== undefined, 'Arquivo /home/rafael/primeiro-erro.txt existe'),
      linha(r !== undefined && r.replace(/\n$/, '') === primeira, 'Contém exatamente a primeira linha de ERRO'),
    ].join('\n')
  },
}

const AVISO = '/var/www/html/manutencao.html'

export const m1014: Montagem = {
  montar(fs) {
    fs.escrever(
      AVISO,
      '<h1>Manutenção programada</h1>\n<p>O sistema ficará fora do ar no dia 10 de dezembro, das 22h às 23h.</p>\n<p>Obrigado pela paciência, equipe Acme Cloud.</p>\n',
    )
  },
  verificar(fs) {
    const t = fs.ler(AVISO) ?? ''
    return [
      linha(t.includes('14 de dezembro'), 'O aviso diz 14 de dezembro'),
      linha(!t.includes('10 de dezembro'), 'Não sobrou nenhum 10 de dezembro'),
      linha(t.includes('Obrigado pela paciência') && t.includes('22h às 23h'), 'O resto da página continua igual'),
    ].join('\n')
  },
}

export const m1015: Montagem = {
  montar(fs: SistemaArquivos) {
    for (let i = 1; i <= 60; i++) {
      fs.escrever(`/srv/bagunca/documento-${i}.pdf`, 'pdf\n')
      fs.escrever(`/srv/bagunca/planilha-${i}.ods`, 'ods\n')
      fs.escrever(`/srv/bagunca/dados-${i}.csv`, 'csv\n')
      fs.escrever(`/srv/bagunca/foto-${i}.jpg`, 'jpg\n')
      fs.escrever(`/srv/bagunca/print-${i}.png`, 'png\n')
    }
  },
  verificar(fs) {
    const B = '/srv/bagunca'
    const soltos = fs.listar(B).filter((n) => fs.ehArquivo(`${B}/${n}`)).length
    const conta = (dir: string, ext: RegExp) => fs.listar(`${B}/${dir}`).filter((n) => ext.test(n)).length
    return [
      linha(soltos === 0, 'Nenhum arquivo solto em /srv/bagunca'),
      linha(conta('pdf', /\.pdf$/) === 60, 'PDFs em /srv/bagunca/pdf'),
      linha(conta('planilhas', /\.(ods|csv)$/) === 120, 'Planilhas em /srv/bagunca/planilhas'),
      linha(conta('imagens', /\.(jpg|png)$/) === 120, 'Imagens em /srv/bagunca/imagens'),
      linha(fs.arquivosAbaixo(B).length === 300, 'Nenhum arquivo perdido'),
    ].join('\n')
  },
}
