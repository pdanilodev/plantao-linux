import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaShell } from './praticaShell'
import type { Aula } from './tipos'

// ---------- curingas ao vivo ----------

const NOMES = ['access.log', 'access.log.1', 'access.log.2.gz', 'error.log', 'relatorio-01.pdf', 'relatorio-02.pdf', 'relatorio-12.pdf', 'relatorio-final.pdf', 'Relatorio-03.pdf', 'backup.tar.gz', 'notas.txt', 'foto1.jpg', 'foto2.jpg', 'foto10.jpg', '.env']
const PRESETS = [
  { p: '*.log', d: 'qualquer coisa terminando em .log' },
  { p: 'access.log*', d: 'o log e as versões giradas' },
  { p: 'relatorio-??.pdf', d: '? é exatamente um caractere' },
  { p: 'foto?.jpg', d: 'por que foto10 não entra?' },
  { p: '[Rr]elatorio*', d: 'um caractere entre os da lista' },
  { p: '*.gz', d: 'arquivos comprimidos' },
  { p: '*', d: 'tudo... menos os ocultos' },
]
const globRe = (p: string) => {
  try { return new RegExp('^' + p.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.').replace(/\[!/g, '[^') + '$') } catch { return /$^/ }
}

function Curingas() {
  const [p, setP] = useState('*.log')
  const re = globRe(p)
  const casa = NOMES.filter((n) => (p.startsWith('.') || !n.startsWith('.')) && re.test(n))
  return (
    <div className="vis curingas">
      <div className="cam-entrada"><span>$ ls</span><input value={p} onChange={(e) => setP(e.target.value)} spellCheck={false} aria-label="Padrão" /></div>
      <div className="cam-exemplos">{PRESETS.map((x) => <button key={x.p} className={p === x.p ? 'ativo' : ''} onClick={() => setP(x.p)} title={x.d}>{x.p}</button>)}</div>
      <div className="cur-arquivos">
        {NOMES.map((n) => <span key={n} className={casa.includes(n) ? 'casa' : ''}>{n}</span>)}
      </div>
      <pre className="tela-mini">{`$ ls ${p}\n${casa.length ? casa.join('  ') : `ls: cannot access '${p}': No such file or directory`}`}</pre>
      <p className="vis-nota">
        {PRESETS.find((x) => x.p === p)?.d ?? 'Experimente seus próprios padrões.'}
        {' '}Quem expande o curinga é o <b>shell</b>, antes de o comando rodar: o ls recebe a lista de nomes pronta. Arquivos que começam com ponto só entram se o padrão também começar com ponto.
      </p>
    </div>
  )
}

// ---------- ls -l, coluna por coluna ----------

const COLUNAS = [
  { txt: '-', texto: 'Tipo: - arquivo comum, d diretório, l link simbólico.' },
  { txt: 'rw-r--r--', texto: 'Permissões, em três grupos de três: o dono pode ler e escrever (rw-), o grupo só ler (r--), os outros só ler (r--). Tem uma aula só sobre isso.' },
  { txt: '1', texto: 'Quantos nomes (links físicos) apontam para este arquivo.' },
  { txt: 'marina', texto: 'O dono do arquivo.' },
  { txt: 'financeiro', texto: 'O grupo do arquivo.' },
  { txt: '2.1M', texto: 'O tamanho. Com -h aparece legível (K, M, G); sem ele, em bytes.' },
  { txt: 'Dec 11 09:14', texto: 'A data da última modificação. Para arquivos com mais de seis meses, aparece o ano no lugar da hora.' },
  { txt: 'relatorio.pdf', texto: 'O nome. Num link simbólico, aparece também a seta para o destino: nome -> destino.' },
]

function LsLongo() {
  const [i, setI] = useState(1)
  return (
    <div className="vis vis-anatomia">
      <div className="anatomia-cmd ls-l">
        {COLUNAS.map((c, k) => <button key={k} className={i === k ? 'ativa' : ''} onClick={() => setI(k)} onMouseEnter={() => setI(k)}>{c.txt}</button>)}
      </div>
      <p className="anatomia-texto">{COLUNAS[i].texto}</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaShell({
  abertura: 'A pasta ~/entrada virou uma bagunça. Organize: PDFs em ~/docs, logs girados em ~/arquivo-morto, e apague o lixo.',
  arquivos: {
    '/home/marina/entrada/relatorio-01.pdf': { c: 'pdf', tam: 210400, dias: 30 },
    '/home/marina/entrada/relatorio-02.pdf': { c: 'pdf', tam: 198220, dias: 2 },
    '/home/marina/entrada/contrato-acme.pdf': { c: 'pdf', tam: 48211, dias: 9 },
    '/home/marina/entrada/app.log.1': { c: 'log antigo\n', tam: 2200000, dias: 3 },
    '/home/marina/entrada/app.log.2': { c: 'log mais antigo\n', tam: 2150000, dias: 4 },
    '/home/marina/entrada/~lock.tmp': { c: '', dias: 40 },
    '/home/marina/entrada/temp-123.tmp': { c: '', dias: 12 },
    '/home/marina/entrada/notas.txt': { c: 'lembrar de renovar o domínio\n', dias: 1 },
  },
  tarefas: [
    { texto: 'Veja o que tem na entrada, com tamanhos', comando: 'ls -lh ~/entrada', combina: /^ls\s+-\w*l.*entrada/ },
    { texto: 'Crie as pastas de destino de uma vez', comando: 'mkdir -p ~/docs ~/arquivo-morto', combina: /^mkdir\s+(-p\s+)?.*(docs|arquivo-morto)/ },
    { texto: 'Mova todos os PDFs com um curinga', comando: 'mv ~/entrada/*.pdf ~/docs/', combina: /^mv\s+.*\*\.pdf/ },
    { texto: 'Mova os logs girados', comando: 'mv ~/entrada/app.log.* ~/arquivo-morto/', combina: /^mv\s+.*app\.log/ },
    { texto: 'Apague os temporários', comando: 'rm ~/entrada/*.tmp', combina: /^rm\s+.*\.tmp/ },
    { texto: 'Faça uma cópia de segurança das notas', comando: 'cp ~/entrada/notas.txt ~/docs/notas.txt.bak', combina: /^cp\s+.*notas/ },
    { texto: 'Confira o resultado', comando: 'ls -R ~/docs ~/arquivo-morto ~/entrada', combina: /^ls\b.*docs/ },
  ],
})

export const aulaArquivos: Aula = {
  id: 'arquivos',
  numero: 2,
  titulo: 'Arquivos e curingas',
  resumo: 'Criar, copiar, mover e apagar, sozinho ou aos montes com curingas, sem destruir o que não devia.',
  aprende: ['touch, mkdir, cp, mv, rm', 'curingas * ? [ ]', 'ls -l coluna por coluna', 'o que pode dar errado com rm', 'mv que renomeia sem querer'],
  minutos: 10,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M4 7v14h11" /></svg>
  ),
  antes: ['bash-navegar'],
  secoes: [
    { id: 'curingas', titulo: 'Curingas', conteudo: (<><p>Para mexer em vários arquivos de uma vez, o shell tem curingas: <code>*</code> é qualquer sequência de caracteres, <code>?</code> é exatamente um, e <code>[abc]</code> é um caractere da lista. Digite um padrão ou escolha um exemplo e veja o que ele pega.</p><Curingas /></>) },
    {
      id: 'comandos', titulo: 'Os cinco comandos',
      conteudo: (
        <>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><code>touch notas.txt</code></td><td>cria um arquivo vazio (ou atualiza a data de um que existe)</td></tr>
              <tr><td><code>mkdir -p a/b/c</code></td><td>cria pastas; o -p cria as intermediárias e não reclama se já existir</td></tr>
              <tr><td><code>cp origem destino</code></td><td>copia; pastas precisam de -r, e -a preserva dono, permissões e datas</td></tr>
              <tr><td><code>mv origem destino</code></td><td>move, e também é como se renomeia</td></tr>
              <tr><td><code>rm arquivo</code></td><td>apaga de verdade: não existe lixeira no terminal. Pastas com -r</td></tr>
            </tbody>
          </table>
          <p>E o <code>ls -l</code>, que você vai ler o tempo todo. Passe o mouse em cada coluna:</p>
          <LsLongo />
        </>
      ),
    },
    {
      id: 'rm', titulo: 'rm sem medo',
      conteudo: (
        <>
          <p>O <code>rm</code> não pergunta e não tem como desfazer. Quase todo acidente vem de um detalhe: um espaço a mais, uma variável vazia, um curinga amplo demais. Para cada comando, decida:</p>
          <Classificar
            instrucao="Seguro ou perigoso?"
            grupos={[
              { id: 'ok', nome: 'seguro', cor: '#5FC48A' },
              { id: 'perigo', nome: 'perigoso', cor: '#F0453A' },
            ]}
            itens={[
              { texto: 'rm -rf /tmp/build-antigo', grupo: 'ok', explica: 'Caminho completo e específico. Ainda assim, confira com ls antes.' },
              { texto: 'rm -rf / tmp/build-antigo', grupo: 'perigo', explica: 'O espaço depois da / transforma um argumento em dois: a raiz inteira e tmp/build-antigo.' },
              { texto: 'rm -rf $PASTA/*', grupo: 'perigo', explica: 'Se a variável PASTA estiver vazia, isso vira rm -rf /*. Em scripts, use "${PASTA:?}" para o shell parar se ela estiver vazia.' },
              { texto: 'rm -i *.log', grupo: 'ok', explica: 'O -i pergunta arquivo por arquivo.' },
              { texto: 'ls *.tmp, conferir, e então rm *.tmp', grupo: 'ok', explica: 'O melhor hábito: rodar o ls com o mesmo curinga antes, para ver exatamente o que vai sumir.' },
              { texto: 'rm -rf * (achando que estava em /tmp)', grupo: 'perigo', explica: 'O * é relativo a onde você está. Rode pwd antes de qualquer rm com curinga.' },
            ]}
          />
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['rm, cp e mv para o root', 'sem confirmação', 'pedem confirmação (alias rm -i no /root/.bashrc)'],
    ['Lixeira no terminal', 'não existe', 'não existe'],
    ['Copiar mantendo dono e permissões', 'cp -a', 'cp -a'],
  ],
  investigacoes: [
    {
      titulo: 'O contrato virou um arquivo chamado "juridico"',
      sintoma: 'Eu rodei mv contrato-acme.pdf juridico para mandar para a pasta do jurídico. Agora o contrato sumiu e apareceu um arquivo "juridico".',
      quem: 'Bruno, comercial',
      etapas: [
        {
          pergunta: 'O que é esse "juridico"?',
          opcoes: [
            { cmd: 'ls -l', saida: '-rw-r--r-- 1 bruno bruno 48211 Dec 11 09:14 juridico\n-rw-r--r-- 1 bruno bruno  1022 Dec 10 17:02 notas.txt', nota: 'Um arquivo comum (começa com -), com o mesmo tamanho do contrato. A pasta juridico não existia: o mv renomeou o arquivo.', certa: true },
            { cmd: 'find / -name contrato-acme.pdf', saida: '(nada)', nota: 'O contrato não está em lugar nenhum com esse nome: ele virou o "juridico".' },
          ],
        },
        {
          pergunta: 'Como confirmar que é o contrato?',
          opcoes: [
            { cmd: 'file juridico', saida: 'juridico: PDF document, version 1.7', nota: 'É o PDF. Nada foi perdido, só renomeado.', certa: true },
            { cmd: 'rm juridico', saida: '', nota: 'Aí sim o contrato estaria perdido.' },
          ],
        },
        {
          pergunta: 'Como desfazer e fazer do jeito certo?',
          opcoes: [
            { cmd: 'mv juridico contrato-acme.pdf && mkdir -p juridico && mv contrato-acme.pdf juridico/', saida: '', nota: 'Volta o nome, cria a pasta e move. A barra no fim de juridico/ faz o mv reclamar se a pasta não existir, em vez de renomear.', certa: true },
            { cmd: 'mkdir juridico', saida: "mkdir: cannot create directory 'juridico': File exists", nota: 'Já existe um arquivo com esse nome. Primeiro devolva o nome do contrato.' },
          ],
        },
      ],
      causa: 'O mv tem dois papéis: mover para uma pasta e renomear. Como a pasta juridico não existia, ele renomeou o arquivo.',
      solucao: ['mv juridico contrato-acme.pdf', 'mkdir -p juridico', 'mv contrato-acme.pdf juridico/   # a barra final evita a surpresa'],
    },
  ],
  cola: [
    ['touch arquivo', 'criar vazio'],
    ['mkdir -p a/b/c', 'criar pastas, com as intermediárias'],
    ['cp -a origem destino', 'copiar mantendo tudo (pastas inclusive)'],
    ['mv arquivo pasta/', 'mover (a / final garante que é uma pasta)'],
    ['mv antigo novo', 'renomear'],
    ['rm -i *.log', 'apagar perguntando'],
    ['rm -r pasta', 'apagar uma pasta e tudo dentro'],
    ['ls *.tmp  →  rm *.tmp', 'conferir o curinga antes de apagar'],
  ],
  quiz: [
    { texto: 'Qual padrão pega relatorio-01.pdf e relatorio-12.pdf, mas não relatorio-final.pdf?', opcoes: ['relatorio-*.pdf', 'relatorio-??.pdf', 'relatorio?.pdf', '*.pdf'], certa: 1, explica: 'Cada ? é exatamente um caractere: "01" e "12" têm dois, "final" tem cinco.' },
    { texto: 'cp fotos backup responde "-r not specified; omitting directory". O que fazer?', opcoes: ['Usar mv', 'Usar cp -r fotos backup', 'Criar o backup antes', 'Usar sudo'], certa: 1, explica: 'Pastas só são copiadas com -r (ou -a, que também preserva dono e datas).' },
    { texto: 'Você rodou rm por engano num arquivo importante. Como recuperar pelo terminal?', opcoes: ['Na lixeira', 'Com undo', 'Não há como: só por backup', 'Com rm --restore'], certa: 2, explica: 'O rm apaga de verdade. Por isso backup e o hábito de conferir com ls antes.' },
    { texto: 'Por que rm -rf $DIR/* é perigoso num script?', opcoes: ['É lento', 'Se DIR estiver vazia, vira rm -rf /*', 'O * não funciona em scripts', 'Precisa de sudo'], certa: 1, explica: 'Variável vazia some da linha. Use ${DIR:?} para o script parar nesse caso.' },
  ],
}
