import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaShell } from './praticaShell'
import type { Aula } from './tipos'

// ---------- tar junta, gzip comprime ----------

const ARQS = [
  { n: 'nginx.conf', t: 4 },
  { n: 'loja.conf', t: 2 },
  { n: 'app.py', t: 6 },
  { n: 'index.html', t: 8 },
]

function JuntaComprime() {
  const [passo, setPasso] = useState(0)
  const total = ARQS.reduce((s, a) => s + a.t, 0)
  const passos = [
    { cmd: 'ls site/', nota: 'Quatro arquivos soltos. Para mandar para outro servidor, seria um por um.' },
    { cmd: 'tar -cf site.tar site/', nota: 'O tar junta tudo num arquivo só, guardando nomes, pastas, donos e permissões. O tamanho é a soma: ele não comprime nada.' },
    { cmd: 'gzip site.tar', nota: 'O gzip comprime um arquivo só, e troca site.tar por site.tar.gz. Por isso os dois andam juntos: o tar junta, o gzip encolhe.' },
    { cmd: 'tar -czf site.tar.gz site/', nota: 'Na prática, faz os dois de uma vez: o z manda o tar passar pelo gzip.' },
  ]
  return (
    <div className="vis junta">
      <div className="jc-palco">
        <div className={`jc-arquivos p${passo}`}>
          {ARQS.map((a, i) => <div key={a.n} className="jc-arq" style={{ ['--i' as string]: i, ['--t' as string]: a.t }}><span>{a.n}</span><small>{a.t}K</small></div>)}
        </div>
        <div className={`jc-caixa p${passo}`}>
          <span>{passo === 0 ? '' : passo === 1 ? 'site.tar' : 'site.tar.gz'}</span>
          <small>{passo === 0 ? '' : passo === 1 ? `${total}K` : `${Math.round(total * 0.3)}K`}</small>
        </div>
      </div>
      <div className="cam-exemplos">{passos.map((p, i) => <button key={i} className={passo === i ? 'ativo' : ''} onClick={() => setPasso(i)}>{i + 1}. {p.cmd}</button>)}</div>
      <p className="lab-evento">{passos[passo].nota}</p>
    </div>
  )
}

// ---------- comparação de compressores ----------

const COMP = [
  { n: 'gzip', ext: '.gz', taxa: 27, tempo: 1.0, uso: 'o padrão de sempre: funciona em qualquer lugar' },
  { n: 'bzip2', ext: '.bz2', taxa: 22, tempo: 3.2, uso: 'antigo, cada vez menos usado' },
  { n: 'xz', ext: '.xz', taxa: 17, tempo: 6.5, uso: 'menor arquivo, mais lento para comprimir; muito usado em pacotes e kernels' },
  { n: 'zstd', ext: '.zst', taxa: 23, tempo: 0.4, uso: 'moderno: rápido e compacto; usado em pacotes do Fedora/RHEL e do Arch' },
]

function Compressores() {
  const [ord, setOrd] = useState<'taxa' | 'tempo'>('taxa')
  const lista = [...COMP].sort((a, b) => a[ord] - b[ord])
  const maxT = Math.max(...COMP.map((c) => c.tempo))
  return (
    <div className="vis comp">
      <div className="cam-exemplos">
        <button className={ord === 'taxa' ? 'ativo' : ''} onClick={() => setOrd('taxa')}>ordenar pelo tamanho final</button>
        <button className={ord === 'tempo' ? 'ativo' : ''} onClick={() => setOrd('tempo')}>ordenar pela velocidade</button>
      </div>
      <div className="comp-linhas">
        {lista.map((c) => (
          <div key={c.n} className="comp-linha">
            <div className="comp-nome"><b>{c.n}</b><code>{c.ext}</code></div>
            <div className="comp-barras">
              <div className="comp-barra tam"><i style={{ width: `${c.taxa}%` }} /><span>{c.taxa}% do original</span></div>
              <div className="comp-barra tempo"><i style={{ width: `${(c.tempo / maxT) * 100}%` }} /><span>{c.tempo}× o tempo do gzip</span></div>
            </div>
            <p>{c.uso}</p>
          </div>
        ))}
      </div>
      <p className="vis-nota">Números ilustrativos, para um log de texto de 1G nos níveis padrão. A proporção muda com o tipo de dado: texto e logs encolhem muito; fotos, vídeos e arquivos já comprimidos quase não encolhem.</p>
    </div>
  )
}

// ---------- anatomia das letras do tar ----------

const LETRAS = [
  { l: 'c', t: 'create: criar um arquivo novo' },
  { l: 'x', t: 'extract: extrair' },
  { l: 't', t: 'list: listar o conteúdo sem extrair' },
  { l: 'z', t: 'passar pelo gzip (.tar.gz). j seria bzip2, J seria xz' },
  { l: 'v', t: 'verbose: mostrar cada arquivo enquanto trabalha' },
  { l: 'f', t: 'file: o próximo argumento é o nome do arquivo. Fica por último nas letras' },
]

function LetrasTar() {
  const [modo, setModo] = useState<'c' | 'x' | 't'>('c')
  const [sel, setSel] = useState(0)
  const cmd = modo === 'c' ? ['tar', '-czvf', 'site.tar.gz', 'site/'] : modo === 'x' ? ['tar', '-xzvf', 'site.tar.gz', '-C', '/srv/'] : ['tar', '-tzvf', 'site.tar.gz']
  const letras = cmd[1].slice(1).split('')
  const l = LETRAS.find((x) => x.l === letras[sel]) ?? LETRAS[0]
  return (
    <div className="vis letras-tar">
      <div className="cam-exemplos">
        <button className={modo === 'c' ? 'ativo' : ''} onClick={() => { setModo('c'); setSel(0) }}>criar</button>
        <button className={modo === 't' ? 'ativo' : ''} onClick={() => { setModo('t'); setSel(0) }}>listar</button>
        <button className={modo === 'x' ? 'ativo' : ''} onClick={() => { setModo('x'); setSel(0) }}>extrair</button>
      </div>
      <div className="anatomia-cmd lt-cmd">
        <span>$ tar -</span>
        {letras.map((x, i) => <button key={i} className={sel === i ? 'ativa' : ''} onClick={() => setSel(i)} onMouseEnter={() => setSel(i)}>{x}</button>)}
        <span>{' ' + cmd.slice(2).join(' ')}</span>
      </div>
      <p className="lab-evento"><b>{l.l}</b>: {l.t}</p>
      {modo === 'x' && <p className="vis-nota">O <code>-C /srv/</code> diz onde extrair. Sem ele, tudo vai para a pasta atual. Antes de extrair um arquivo desconhecido, liste com <code>-t</code> para ver se ele não vai espalhar arquivos por todo lado.</p>}
      {modo === 't' && <p className="vis-nota">Listar não extrai nada: é a forma segura de conferir um backup.</p>}
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaShell({
  abertura: 'Faça o backup do site antes da atualização de hoje à noite, e confira que ele está bom.',
  cwd: '/srv',
  host: 'loja-01',
  arquivos: {
    '/srv/site/index.html': '<h1>Loja</h1>\n',
    '/srv/site/app.py': 'print("loja")\n',
    '/srv/site/conf/loja.conf': 'server_name loja.acme.cloud;\n',
    '/srv/site/cache/': '',
    '/srv/site/cache/tmp-0091.bin': { c: 'x', tam: 4_000_000 },
    '/var/log/app.log': { c: 'linha de log\n'.repeat(400) },
  },
  tarefas: [
    { texto: 'Crie site.tar.gz com a pasta site', comando: 'tar -czf site.tar.gz site/', combina: /^tar\s+-?c\w*z\w*f\s+site\.tar\.gz/ },
    { texto: 'Liste o conteúdo sem extrair', comando: 'tar -tzf site.tar.gz', combina: /^tar\s+-?t\w*f/ },
    { texto: 'Refaça o backup sem a pasta cache', comando: "tar -czf site.tar.gz --exclude='site/cache' site/", combina: /--exclude/ },
    { texto: 'Extraia o backup em /tmp para conferir', comando: 'tar -xzf site.tar.gz -C /tmp', combina: /^tar\s+-?x\w*f.*-C/ },
    { texto: 'Comprima o app.log com gzip', comando: 'gzip /var/log/app.log', combina: /^gzip\s+/ },
    { texto: 'Leia o log comprimido sem descomprimir', comando: 'zcat /var/log/app.log.gz | head -3', combina: /^zcat\s+/ },
  ],
})

export const aulaCompactacao: Aula = {
  id: 'compactacao',
  numero: 8,
  titulo: 'Compactação e arquivos',
  resumo: 'Juntar, comprimir, listar e extrair: o tar e seus parceiros, que você vai usar em todo backup.',
  aprende: ['a diferença entre juntar e comprimir', 'tar: c, x, t, z, v, f', 'gzip, xz e zstd', 'zcat e zgrep', 'zip para trocar com o Windows'],
  minutos: 10,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M12 3v2M12 7v2M12 11v2" /><rect x="10" y="14" width="4" height="4" rx="1" /></svg>
  ),
  antes: ['encontrar'],
  secoes: [
    { id: 'junta', titulo: 'Juntar não é comprimir', conteudo: (<><p>São duas tarefas diferentes, feitas por programas diferentes. Siga os passos:</p><JuntaComprime /></>) },
    { id: 'letras', titulo: 'As letras do tar', conteudo: (<><p>O tar tem fama de difícil, mas quase sempre são as mesmas seis letras. Passe o mouse por cada uma:</p><LetrasTar /></>) },
    { id: 'quais', titulo: 'Qual compressor?', conteudo: (<><p>Todos fazem o mesmo trabalho, com trocas diferentes entre tamanho e tempo:</p><Compressores /></>) },
    {
      id: 'ext', titulo: 'Pela extensão',
      conteudo: (
        <>
          <p>Recebeu um arquivo. Qual comando abre?</p>
          <Classificar
            instrucao="Escolha o comando."
            grupos={[
              { id: 'tarz', nome: 'tar -xzf', cor: '#FF6B1A' },
              { id: 'tarj', nome: 'tar -xJf', cor: '#F2C14E' },
              { id: 'gunzip', nome: 'gunzip', cor: '#7DA3C8' },
              { id: 'unzip', nome: 'unzip', cor: '#5FC48A' },
            ]}
            itens={[
              { texto: 'backup.tar.gz', grupo: 'tarz', explica: 'Um tar comprimido com gzip.' },
              { texto: 'site.tgz', grupo: 'tarz', explica: '.tgz é só um apelido de .tar.gz.' },
              { texto: 'linux-6.12.tar.xz', grupo: 'tarj', explica: 'J maiúsculo é xz. Nas versões novas do tar, tar -xf sozinho detecta o formato.' },
              { texto: 'syslog.2.gz', grupo: 'gunzip', explica: 'Sem .tar no nome: é um arquivo só, comprimido. gunzip, ou zcat para ler sem descomprimir.' },
              { texto: 'fotos.zip', grupo: 'unzip', explica: 'zip junta e comprime ao mesmo tempo. É o formato para trocar com quem usa Windows.' },
            ]}
          />
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['tar e gzip', 'já vêm instalados', 'já vêm instalados'],
    ['zip e unzip', 'sudo apt install zip unzip', 'sudo dnf install zip unzip'],
    ['zstd', 'sudo apt install zstd', 'sudo dnf install zstd'],
    ['Pacotes do sistema comprimidos com', '.deb (dentro, xz ou zstd)', '.rpm (dentro, zstd)'],
    ['Logs antigos', 'rotacionados como syslog.2.gz', 'rotacionados como messages-20261201 (sem compressão por padrão)'],
  ],
  investigacoes: [
    {
      titulo: 'O backup que não abre',
      sintoma: 'Preciso restaurar o backup de ontem, mas o tar dá erro. Será que o backup está corrompido?',
      quem: 'Marina, plantão',
      etapas: [
        {
          pergunta: 'O erro foi este. O que ele diz?',
          opcoes: [
            { cmd: 'tar -xzf backup-1210.tar.gz', saida: '\ngzip: stdin: not in gzip format\ntar: Child returned status 1\ntar: Error is not recoverable: exiting now', nota: 'O tar chamou o gzip por causa do z, e o gzip disse que o arquivo não está em formato gzip. O nome diz .gz, mas o conteúdo pode ser outro.', certa: true },
          ],
        },
        {
          pergunta: 'Como descobrir o que o arquivo é de verdade?',
          opcoes: [
            { cmd: 'file backup-1210.tar.gz', saida: 'backup-1210.tar.gz: POSIX tar archive (GNU)', nota: 'O file olha o conteúdo, não o nome. É um tar comum, sem compressão: o script de backup usou -cf e colocou .gz no nome.', certa: true },
            { cmd: 'ls -l backup-1210.tar.gz', saida: '-rw-r--r-- 1 root root 1.9G Dec 10 03:00 backup-1210.tar.gz', nota: 'O tamanho é grande para um backup comprimido, uma pista, mas não diz o formato.' },
          ],
        },
        {
          pergunta: 'Como extrair?',
          opcoes: [
            { cmd: 'tar -xf backup-1210.tar.gz -C /tmp/restaura', saida: '', nota: 'Sem o z, o tar lê o arquivo como tar comum. (O tar novo até detecta sozinho quando você não passa z.)', certa: true },
          ],
        },
      ],
      causa: 'O backup estava bom: era um tar sem compressão com a extensão errada. O erro veio do gzip, chamado pelo z.',
      solucao: ['file backup-1210.tar.gz   # o que é de verdade', 'tar -xf backup-1210.tar.gz -C /tmp/restaura', 'corrigir o script: tar -czf ...'],
    },
  ],
  cola: [
    ['tar -czf saida.tar.gz pasta/', 'criar .tar.gz'],
    ['tar -tzf arquivo.tar.gz', 'listar sem extrair'],
    ['tar -xzf arquivo.tar.gz -C /destino', 'extrair em outro lugar'],
    ['tar -cJf saida.tar.xz pasta/', 'criar com xz (menor, mais lento)'],
    ["tar --exclude='pasta/cache' -czf ...", 'deixar algo de fora'],
    ['gzip arq  ·  gunzip arq.gz', 'comprimir / descomprimir um arquivo'],
    ['zcat log.gz  ·  zgrep erro log.gz', 'ler e buscar sem descomprimir'],
    ['zip -r saida.zip pasta/  ·  unzip arq.zip', 'trocar com o Windows'],
    ['file arquivo', 'o que o arquivo é de verdade'],
  ],
  quiz: [
    { texto: 'O que o tar faz sozinho, sem z, j ou J?', opcoes: ['Comprime', 'Junta vários arquivos num só, sem comprimir', 'Criptografa', 'Nada'], certa: 1, explica: 'O tar só junta. A compressão vem do gzip, bzip2, xz ou zstd.' },
    { texto: 'Como ver o que tem dentro de um .tar.gz sem extrair?', opcoes: ['tar -xzf', 'tar -tzf', 'cat', 'gunzip -l'], certa: 1, explica: 't de list. Seguro para conferir backups.' },
    { texto: 'Por que o f fica por último em -czvf?', opcoes: ['Por costume', 'Porque o próximo argumento é o nome do arquivo', 'Para forçar', 'Não importa'], certa: 1, explica: 'O f usa o que vem logo depois como nome do arquivo. Em tar -cfz site.tar.gz, o arquivo criado se chamaria "z".' },
    { texto: 'Como ler um log comprimido syslog.2.gz?', opcoes: ['cat syslog.2.gz', 'zcat syslog.2.gz', 'tar -xf syslog.2.gz', 'unzip syslog.2.gz'], certa: 1, explica: 'O zcat descomprime só na saída, sem mexer no arquivo. O cat mostraria lixo binário.' },
  ],
}
