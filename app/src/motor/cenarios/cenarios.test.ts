import { describe, expect, it } from 'vitest'
import { lerVerificacao } from '../tipos'
import { CenarioArquivos } from './arquivos'
import { palavras } from './cenario'
import { CenarioDisco } from './disco'
import { m1011, m1012, m1013, m1014, m1015 } from './nivel1'

const tudoOk = (saida: string) => lerVerificacao(saida).every((c) => c.ok)
const rodar = (c: { rodar(l: string): string | null }, ...linhas: string[]) => linhas.map((l) => c.rodar(l))

describe('palavras', () => {
  it('respeita aspas', () => {
    expect(palavras(`grep "pedido 88213" '/var/log/x y.log'`)).toEqual(['grep', 'pedido 88213', '/var/log/x y.log'])
  })
})

describe('#1042 disco que não cresce', () => {
  it('começa quebrado', () => {
    const c = new CenarioDisco()
    const v = lerVerificacao(c.verificar())
    expect(v.filter((x) => !x.ok).map((x) => x.texto)).toEqual(['Partição expandida', 'PV redimensionado', 'LV estendido', '/data com mais de 20% livre'])
  })

  it('a solução curta resolve tudo', () => {
    const c = new CenarioDisco()
    rodar(c, 'growpart /dev/sdb 1', 'pvresize /dev/sdb1', 'lvextend -r -l +100%FREE /dev/vg_data/lv_data')
    expect(tudoOk(c.verificar())).toBe(true)
    expect(c.rodar('df -h /data')).toContain('48%')
  })

  it('a solução em passos com xfs_growfs também vale', () => {
    const c = new CenarioDisco()
    rodar(c, 'growpart /dev/sdb 1', 'pvresize /dev/sdb1', 'lvextend -l +100%FREE /dev/mapper/vg_data-lv_data')
    expect(tudoOk(c.verificar())).toBe(false)
    c.rodar('xfs_growfs /data')
    expect(tudoOk(c.verificar())).toBe(true)
  })

  it('pular a partição não funciona', () => {
    const c = new CenarioDisco()
    rodar(c, 'pvresize /dev/sdb1')
    expect(c.rodar('lvextend -l +100%FREE /dev/vg_data/lv_data')).toContain('matches existing size')
  })

  it('o raio-X marca a camada que mudou', () => {
    const c = new CenarioDisco()
    c.rodar('growpart /dev/sdb 1')
    expect(c.raioX().disco?.find((x) => x.mudou)?.camada).toBe('PARTIÇÃO')
  })

  it('snapshot volta ao estado salvo', () => {
    const c = new CenarioDisco()
    const s = c.estado()
    c.rodar('growpart /dev/sdb 1')
    c.restaurar(s)
    expect(c.raioX().disco?.[1].total).toBe(20)
  })
})

describe('nível 1', () => {
  it('#1011 achar e copiar o relatório', () => {
    const c = new CenarioArquivos(m1011)
    expect(tudoOk(c.verificar())).toBe(false)
    const achado = c.rodar('find /srv/compartilhado -name "*novembro*"')
    expect(achado).toContain('/srv/compartilhado/antigo/2025/backup/relatorio-vendas-novembro.pdf')
    c.rodar('cp /srv/compartilhado/antigo/2025/backup/relatorio-vendas-novembro.pdf /home/marina/')
    expect(tudoOk(c.verificar())).toBe(true)
  })

  it('#1011 copiar o rascunho não vale', () => {
    const c = new CenarioArquivos(m1011)
    c.rodar('cp /srv/compartilhado/antigo/rascunhos/relatorio-vendas-novembro-RASCUNHO.pdf /home/marina/')
    expect(tudoOk(c.verificar())).toBe(false)
  })

  it('#1012 mover contratos com curinga', () => {
    const c = new CenarioArquivos(m1012)
    rodar(c, 'mkdir -p /srv/juridico/contratos', 'mv /srv/entrada/contrato-*.pdf /srv/juridico/contratos/')
    expect(tudoOk(c.verificar())).toBe(true)
  })

  it('#1013 primeira linha de erro com pipe e redirecionamento', () => {
    const c = new CenarioArquivos(m1013)
    expect(c.rodar('grep ERRO /var/log/vendas/app.log | wc -l')).toBe('2')
    c.rodar('grep ERRO /var/log/vendas/app.log | head -n 1 > /home/rafael/primeiro-erro.txt')
    expect(tudoOk(c.verificar())).toBe(true)
  })

  it('#1014 trocar a data com sed', () => {
    const c = new CenarioArquivos(m1014)
    c.rodar("sed -i 's/10 de dezembro/14 de dezembro/' /var/www/html/manutencao.html")
    expect(tudoOk(c.verificar())).toBe(true)
  })

  it('#1015 organizar a pasta bagunçada', () => {
    const c = new CenarioArquivos(m1015)
    c.rodar('cd /srv/bagunca')
    rodar(c, 'mkdir pdf planilhas imagens', 'mv *.pdf pdf/', 'mv *.ods *.csv planilhas/', 'mv *.jpg *.png imagens/')
    expect(tudoOk(c.verificar())).toBe(true)
  })
})

describe('motor de demonstração', () => {
  it('guarda a saída até o terminal começar a ouvir', async () => {
    const { MotorDemonstracao } = await import('../demonstracao')
    const m = new MotorDemonstracao()
    await m.iniciar({ id: 1011 } as never)
    let recebido = ''
    m.aoReceber((d) => (recebido += d))
    expect(recebido).toContain('root@garagem-01')
  })
})
