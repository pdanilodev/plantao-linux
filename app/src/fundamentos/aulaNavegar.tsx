import { useEffect, useState } from 'react'
import { Classificar } from './Interativos'
import { praticaShell } from './praticaShell'
import type { Aula } from './tipos'

// ---------- o prompt ----------

const PARTES = [
  { txt: 'marina', texto: 'Quem você é nesta sessão: o usuário com que entrou.' },
  { txt: '@garagem-01', texto: 'Em que máquina você está. Com vários terminais abertos, é o que evita rodar um comando no servidor errado.' },
  { txt: ':~', texto: 'Onde você está: o diretório atual. O ~ é um apelido para a sua pasta pessoal, /home/marina.' },
  { txt: '$', texto: 'Usuário comum. Quando aparece #, você é o root: cada comando tem poder total sobre a máquina.' },
]

function Prompt() {
  const [i, setI] = useState(2)
  return (
    <div className="vis vis-anatomia">
      <div className="anatomia-cmd">
        {PARTES.map((p, k) => <button key={k} className={i === k ? 'ativa' : ''} onClick={() => setI(k)} onMouseEnter={() => setI(k)}>{p.txt}</button>)}
      </div>
      <p className="anatomia-texto">{PARTES[i].texto}</p>
      <p className="vis-nota">No Rocky o formato muda um pouco, <code>[marina@db-02 ~]$</code>, mas as partes são as mesmas.</p>
    </div>
  )
}

// ---------- caminhos ----------

interface NoArv { nome: string; filhos?: NoArv[] }
const ARVORE: NoArv = {
  nome: '', filhos: [
    { nome: 'etc', filhos: [{ nome: 'nginx' }, { nome: 'ssh' }] },
    { nome: 'home', filhos: [{ nome: 'marina', filhos: [{ nome: 'docs', filhos: [{ nome: 'contratos' }] }, { nome: 'fotos' }] }, { nome: 'rafael' }] },
    { nome: 'var', filhos: [{ nome: 'log', filhos: [{ nome: 'nginx' }] }, { nome: 'www' }] },
  ],
}
const todos = (n: NoArv, base = ''): string[] => [base || '/', ...(n.filhos ?? []).flatMap((f) => todos(f, `${base}/${f.nome}`))]
const CAMINHOS = todos(ARVORE)

function resolver(cwd: string, alvo: string): { passos: string[]; final?: string; erro?: string } {
  const home = '/home/marina'
  let atual = alvo.startsWith('/') ? '/' : alvo.startsWith('~') ? home : cwd
  const passos = [atual]
  const resto = alvo.startsWith('/') ? alvo : alvo.startsWith('~') ? alvo.slice(1) : alvo
  for (const p of resto.split('/')) {
    if (!p || p === '.') continue
    const prox = p === '..' ? atual.slice(0, atual.lastIndexOf('/')) || '/' : `${atual === '/' ? '' : atual}/${p}`
    if (!CAMINHOS.includes(prox)) return { passos, erro: `bash: cd: ${alvo}: No such file or directory` }
    atual = prox
    passos.push(atual)
  }
  return { passos, final: atual }
}

const EXEMPLOS = ['docs', '..', '../..', '/var/log', '~', '../rafael', 'docs/../fotos', '/etc/nginx', 'var/log']

function Caminhos() {
  const [cwd, setCwd] = useState('/home/marina')
  const [alvo, setAlvo] = useState('../..')
  const [passo, setPasso] = useState(99)
  const r = resolver(cwd, alvo)

  useEffect(() => {
    setPasso(0)
    const t = setInterval(() => setPasso((p) => { if (p >= r.passos.length) { clearInterval(t); return p } return p + 1 }), 420)
    return () => clearInterval(t)
  }, [alvo, cwd, r.passos.length])

  const visitado = r.passos.slice(0, passo + 1)
  const linhas: { caminho: string; nome: string; nivel: number }[] = []
  const andar = (n: NoArv, base: string, nivel: number) => {
    const c = base || '/'
    linhas.push({ caminho: c, nome: n.nome || '/', nivel })
    for (const f of n.filhos ?? []) andar(f, `${base}/${f.nome}`, nivel + 1)
  }
  andar(ARVORE, '', 0)

  return (
    <div className="vis caminhos">
      <div className="cam-grade">
        <div className="cam-arvore">
          {linhas.map((l) => (
            <button key={l.caminho} className={`cam-no ${l.caminho === cwd ? 'aqui' : ''} ${visitado.includes(l.caminho) ? 'visitado' : ''} ${r.final === l.caminho && passo >= r.passos.length - 1 ? 'destino' : ''}`} style={{ paddingLeft: 10 + l.nivel * 16 }} onClick={() => setCwd(l.caminho)} title="Clique para estar aqui">
              {l.nivel ? '└ ' : ''}{l.nome}{l.caminho !== '/' ? '/' : ''}
              {l.caminho === cwd && <em>você está aqui</em>}
            </button>
          ))}
        </div>
        <div className="cam-lado">
          <div className="rotulo">digite um caminho</div>
          <div className="cam-entrada"><span>$ cd</span><input value={alvo} onChange={(e) => setAlvo(e.target.value)} spellCheck={false} aria-label="Caminho" /></div>
          <div className="cam-exemplos">{EXEMPLOS.map((e) => <button key={e} className={alvo === e ? 'ativo' : ''} onClick={() => setAlvo(e)}>{e}</button>)}</div>
          <div className="rotulo" style={{ marginTop: 12 }}>passo a passo</div>
          <ol className="cam-passos">
            {r.passos.slice(0, passo + 1).map((p, k) => <li key={k}><code>{p}</code>{k === 0 && <span>{alvo.startsWith('/') ? 'começa na raiz, porque o caminho começa com /' : alvo.startsWith('~') ? 'o ~ vira /home/marina' : 'começa onde você está: caminho relativo'}</span>}</li>)}
          </ol>
          {r.erro && passo >= r.passos.length ? <p className="lab-evento ruim">{r.erro}<br /><span className="vis-nota">Relativo a {cwd}, esse caminho não existe. Com uma / no começo, ele seria procurado a partir da raiz.</span></p> : r.final && passo >= r.passos.length - 1 ? <p className="lab-evento">Chegou em <code>{r.final}</code>.</p> : null}
        </div>
      </div>
      <p className="vis-nota">Clique numa pasta da árvore para mudar onde você está, e veja o mesmo caminho dar em lugares diferentes. Só o caminho que começa com <code>/</code> é absoluto: vale de qualquer lugar.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaShell({
  abertura: 'Você acabou de entrar no garagem-01. Explore: onde você está, o que tem aqui e como ir e voltar.',
  arquivos: {
    '/home/marina/docs/contratos/contrato-acme.pdf': { c: 'pdf', tam: 48211, dias: 20 },
    '/home/marina/docs/contratos/contrato-beta.pdf': { c: 'pdf', tam: 51032, dias: 18 },
    '/home/marina/docs/notas.txt': { c: 'trocar o certificado sexta\n', dias: 1 },
    '/home/marina/Relatórios 2026/janeiro.ods': { c: 'x', tam: 21400, dias: 300 },
    '/home/marina/fotos/': {},
    '/home/marina/.bashrc': { c: '# ~/.bashrc\nalias ll=\'ls -l\'\n', dias: 400 },
    '/home/marina/.ssh/authorized_keys': { c: 'ssh-ed25519 AAAA… voce@notebook\n', dias: 90 },
    '/var/log/nginx/access.log': { c: 'GET /\n', tam: 1840221 },
    '/var/log/syslog': { c: 'ok\n', tam: 512000 },
    '/etc/hostname': 'garagem-01\n',
  },
  tarefas: [
    { texto: 'Descubra onde você está', comando: 'pwd', combina: /^pwd$/ },
    { texto: 'Liste o que tem aqui, inclusive os ocultos', comando: 'ls -la', combina: /^ls\s+-\w*a/ },
    { texto: 'Entre na pasta docs', comando: 'cd docs', combina: /^cd\s+(\.\/)?docs\/?$/ },
    { texto: 'Vá para /var/log com um caminho absoluto', comando: 'cd /var/log', combina: /^cd\s+\/var\/log\/?$/ },
    { texto: 'Volte para onde estava antes', comando: 'cd -', combina: /^cd\s+-$/ },
    { texto: 'Entre na pasta com espaço no nome (use o Tab!)', comando: 'cd ~/Relatórios\\ 2026', combina: /^cd\s+.*Relat/ },
    { texto: 'Volte para casa de qualquer lugar', comando: 'cd', combina: /^cd(\s+~)?$/ },
  ],
})

export const aulaNavegar: Aula = {
  id: 'bash-navegar',
  numero: 1,
  titulo: 'Andar pelo sistema',
  resumo: 'O prompt, os caminhos absolutos e relativos, e os comandos que você usa cem vezes por dia.',
  aprende: ['ler o prompt', 'pwd, ls e cd', 'caminho absoluto x relativo', '~, . e ..', 'Tab, histórico e atalhos'],
  minutos: 9,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 6h6l2 2h8v10H4z" /><path d="M10 13h6M13 10l3 3-3 3" /></svg>
  ),
  antes: ['fhs'],
  secoes: [
    { id: 'prompt', titulo: 'O prompt', conteudo: (<><p>Antes de cada comando, o terminal mostra o <b>prompt</b>. Ele responde três perguntas que você deve conferir antes de qualquer comando perigoso: quem eu sou, em que máquina estou e onde estou.</p><Prompt /></>) },
    { id: 'caminhos', titulo: 'Caminhos', conteudo: (<><p>Todo arquivo tem um endereço na árvore. Um caminho <b>absoluto</b> começa em <code>/</code> e funciona de qualquer lugar. Um <b>relativo</b> parte de onde você está: <code>..</code> sobe um nível, <code>.</code> é a pasta atual e <code>~</code> é a sua casa.</p><Caminhos /></>) },
    {
      id: 'atalhos', titulo: 'Tab, histórico e atalhos',
      conteudo: (
        <>
          <p>Quem trabalha no terminal quase não digita nomes inteiros. Para cada situação, qual atalho resolve?</p>
          <Classificar
            instrucao="Escolha o atalho."
            grupos={[
              { id: 'tab', nome: 'Tab', cor: '#FF6B1A' },
              { id: 'cima', nome: '↑', cor: '#7DA3C8' },
              { id: 'ctrlr', nome: 'Ctrl+R', cor: '#5FC48A' },
              { id: 'ctrlc', nome: 'Ctrl+C', cor: '#F0453A' },
              { id: 'ctrll', nome: 'Ctrl+L', cor: '#F2C14E' },
            ]}
            itens={[
              { texto: 'Completar o nome de um arquivo comprido', grupo: 'tab', explica: 'Digite o começo e aperte Tab. Se houver mais de uma opção, Tab duas vezes lista todas.' },
              { texto: 'Repetir o comando que acabou de rodar', grupo: 'cima', explica: 'A seta para cima percorre o histórico, do mais recente ao mais antigo.' },
              { texto: 'Achar um comando que você rodou semana passada', grupo: 'ctrlr', explica: 'Ctrl+R busca no histórico enquanto você digita. Ctrl+R de novo vai para o resultado anterior.' },
              { texto: 'Parar um comando que travou ou está demorando', grupo: 'ctrlc', explica: 'Ctrl+C interrompe o programa em execução. (Não é copiar!)' },
              { texto: 'Limpar a tela', grupo: 'ctrll', explica: 'O mesmo que o comando clear.' },
              { texto: 'Entrar numa pasta com espaço no nome sem errar', grupo: 'tab', explica: 'O Tab completa e já coloca a barra antes do espaço: Relatórios\\ 2026.' },
            ]}
          />
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Formato do prompt', 'marina@garagem-01:~$', '[marina@db-02 ~]$'],
    ['Atalho ll (ls -l)', 'vem comentado no ~/.bashrc', 'já existe'],
    ['Configuração do seu shell', '~/.bashrc', '~/.bashrc'],
    ['Shell padrão', 'bash', 'bash'],
  ],
  investigacoes: [
    {
      titulo: 'A pasta "sumiu"',
      sintoma: 'O tutorial diz para rodar cd var/log, mas dá "No such file or directory". E na pasta de relatórios aparece "too many arguments".',
      quem: 'Rafael, estagiário',
      etapas: [
        {
          pergunta: 'O cd var/log falhou. O que conferir primeiro?',
          opcoes: [
            { cmd: 'pwd', saida: '/home/rafael', nota: 'Ele está em /home/rafael. Sem a barra no começo, var/log é procurado como /home/rafael/var/log, que não existe.', certa: true },
            { cmd: 'sudo cd var/log', saida: 'sudo: cd: command not found', nota: 'O cd é embutido no shell, não um programa, e o problema não é permissão.' },
            { cmd: 'ls /var', saida: 'backups  cache  lib  local  log  mail  opt  spool  tmp', nota: 'A pasta existe. O problema é o caminho que ele digitou.' },
          ],
        },
        {
          pergunta: 'Como ir para lá de qualquer lugar?',
          opcoes: [
            { cmd: 'cd /var/log', saida: '', nota: 'Caminho absoluto: começa na raiz, funciona de onde quer que você esteja.', certa: true },
            { cmd: 'cd ../var/log', saida: 'bash: cd: ../var/log: No such file or directory', nota: 'De /home/rafael, ../ leva a /home. Seriam dois níveis: ../../var/log. Funciona, mas o absoluto é mais claro.' },
          ],
        },
        {
          pergunta: 'Agora: cd Relatórios 2026 responde "too many arguments". Por quê?',
          opcoes: [
            { cmd: 'cd "Relatórios 2026"', saida: '', nota: 'O espaço separa argumentos: o cd recebeu dois, "Relatórios" e "2026". Com aspas (ou Relatórios\\ 2026), vira um só.', certa: true },
            { cmd: 'cd Relatórios2026', saida: 'bash: cd: Relatórios2026: No such file or directory', nota: 'Tirar o espaço muda o nome. A pasta se chama "Relatórios 2026".' },
          ],
        },
      ],
      causa: 'Dois clássicos: um caminho relativo digitado como se fosse absoluto (faltou a / do começo) e um nome com espaço sem aspas.',
      solucao: ['pwd   # onde estou?', 'cd /var/log   # absoluto, com a / no começo', 'cd "Relatórios 2026"   # ou use o Tab, que escapa o espaço sozinho'],
    },
  ],
  cola: [
    ['pwd', 'onde estou'],
    ['ls -la', 'tudo da pasta, com detalhes e ocultos'],
    ['cd /caminho/absoluto', 'ir para um lugar a partir da raiz'],
    ['cd ..', 'subir um nível'],
    ['cd -', 'voltar para a pasta anterior'],
    ['cd  ·  cd ~', 'voltar para casa'],
    ['Tab · Tab Tab', 'completar · listar as opções'],
    ['Ctrl+R', 'buscar no histórico'],
    ['history', 'os últimos comandos'],
  ],
  quiz: [
    { texto: 'Você está em /home/marina/docs. Para onde leva cd ../..?', opcoes: ['/home', '/', '/home/marina', '/docs'], certa: 0, explica: 'Cada .. sobe um nível: docs → marina → home.' },
    { texto: 'Qual destes caminhos funciona igual, não importa onde você esteja?', opcoes: ['var/log', '../log', '/var/log', './log'], certa: 2, explica: 'Só o que começa com / é absoluto.' },
    { texto: 'O prompt termina em # em vez de $. O que isso quer dizer?', opcoes: ['Você está numa pasta especial', 'Você é o root', 'O comando anterior falhou', 'A conexão é por SSH'], certa: 1, explica: 'O # indica o root. Vale dobrar a atenção antes de cada comando.' },
    { texto: 'Por que cd Meus Documentos dá "too many arguments"?', opcoes: ['A pasta não existe', 'O espaço separou o nome em dois argumentos', 'Falta sudo', 'Nomes com maiúscula não funcionam'], certa: 1, explica: 'Use aspas, uma barra antes do espaço, ou deixe o Tab completar.' },
  ],
}
