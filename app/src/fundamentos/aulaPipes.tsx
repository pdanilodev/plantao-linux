import { useMemo, useState } from 'react'
import { Classificar } from './Interativos'
import { praticaShell } from './praticaShell'
import { ShellAula } from './shell'
import type { Aula } from './tipos'

// Um log de acesso realista, usado no montador e no terminal.
const IPS = ['200.150.33.7', '10.0.1.21', '187.44.92.10', '200.150.33.7', '45.79.11.3', '200.150.33.7', '187.44.92.10', '10.0.1.21', '45.79.11.3', '200.150.33.7', '91.200.81.4', '45.79.11.3']
const ROTAS = ['/', '/login', '/api/pedidos', '/wp-login.php', '/api/estoque', '/.env', '/static/app.js', '/admin']
const STATUS = [200, 404, 200, 404, 500, 404, 200, 301]
export const ACCESS_LOG = Array.from({ length: 48 }, (_, i) => {
  const ip = IPS[(i * 5) % IPS.length]
  const r = ROTAS[(i * 3 + (ip.startsWith('45.') ? 3 : 0)) % ROTAS.length]
  // Depois das 9h (um deploy ruim), a API começa a devolver 500.
  const st = r === '/wp-login.php' || r === '/.env' ? 404 : i >= 26 && r.startsWith('/api') ? 500 : STATUS[(i * 7) % STATUS.length] === 500 ? (i === 12 ? 500 : 200) : STATUS[(i * 7) % STATUS.length]
  const h = i < 26 ? 8 : 9
  const m = Math.floor(((i < 26 ? i : i - 26) * 60) / 26)
  const bytes = i % 10 === 7 ? 1500 : 200 + ((i * 131) % 4000)
  return `${ip} - - [11/Dec/2026:${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String((i * 17) % 60).padStart(2, '0')} -0300] "GET ${r} HTTP/1.1" ${st} ${bytes}`
}).join('\n') + '\n'

// ---------- três canais ----------

const SAIDA = ['/etc/nginx/nginx.conf', '/etc/ssh/sshd_config', '/etc/systemd/journald.conf']
const ERROS = ["find: '/etc/ssl/private': Permission denied", "find: '/etc/polkit-1/rules.d': Permission denied"]
const VARIANTES = [
  { cmd: 'find /etc -name "*.conf"', tela: [...SAIDA.slice(0, 1), ERROS[0], ...SAIDA.slice(1), ERROS[1]], arq: [], nome: '', nota: 'Sem redirecionar, os dois canais caem na tela, misturados.' },
  { cmd: 'find /etc -name "*.conf" > lista.txt', tela: ERROS, arq: SAIDA, nome: 'lista.txt', nota: 'O > leva só a saída normal (canal 1). Os erros (canal 2) continuam aparecendo.' },
  { cmd: 'find /etc -name "*.conf" 2> /dev/null', tela: SAIDA, arq: [], nome: '', nota: 'O 2> desvia os erros. /dev/null é um "ralo": o que vai para lá some. Tela limpa.' },
  { cmd: 'find /etc -name "*.conf" > lista.txt 2> erros.txt', tela: [], arq: SAIDA, nome: 'lista.txt  +  erros.txt', nota: 'Cada canal num arquivo. Comum em scripts que rodam sozinhos.' },
  { cmd: 'find /etc -name "*.conf" > tudo.txt 2>&1', tela: [], arq: [...SAIDA, ...ERROS], nome: 'tudo.txt', nota: 'O 2>&1 manda o canal 2 para onde o 1 está indo. É assim que um log de script guarda também os erros. A ordem importa: o > vem antes.' },
]

function TresCanais() {
  const [i, setI] = useState(0)
  const v = VARIANTES[i]
  return (
    <div className="vis canais">
      <div className="canais-diag">
        <div className="cn-caixa entrada"><b>0 · stdin</b><span>teclado ou o que vem de um |</span></div>
        <div className="cn-seta" />
        <div className="cn-caixa prog"><b>find</b></div>
        <div className="cn-saidas">
          <div className="cn-caixa ok"><b>1 · stdout</b><span>o resultado</span></div>
          <div className="cn-caixa erro"><b>2 · stderr</b><span>os erros</span></div>
        </div>
      </div>
      <div className="cam-exemplos">{VARIANTES.map((x, k) => <button key={k} className={i === k ? 'ativo' : ''} onClick={() => setI(k)}>{x.cmd.replace('find /etc -name "*.conf"', '…')}</button>)}</div>
      <div className="canais-res">
        <div>
          <div className="rotulo">na tela</div>
          <pre className="tela-mini">{`$ ${v.cmd}\n${v.tela.map((l) => (l.startsWith('find:') ? `⚠ ${l}` : l)).join('\n') || '(nada)'}`}</pre>
        </div>
        <div>
          <div className="rotulo">no arquivo {v.nome && <code>{v.nome}</code>}</div>
          <pre className="tela-mini">{v.arq.length ? v.arq.join('\n') : '(nenhum arquivo)'}</pre>
        </div>
      </div>
      <p className="lab-evento">{v.nota}</p>
    </div>
  )
}

// ---------- montador de pipeline ----------

const ETAPAS = [
  { cmd: 'cat access.log', fixa: true, explica: 'Joga o log inteiro na saída.' },
  { cmd: 'grep \' 404 \'', explica: 'Deixa passar só as linhas com status 404 (página não encontrada).' },
  { cmd: "cut -d' ' -f1", explica: 'De cada linha, fica só o primeiro campo: o IP.' },
  { cmd: 'sort', explica: 'Ordena, para os IPs iguais ficarem juntos.' },
  { cmd: 'uniq -c', explica: 'Junta as linhas iguais vizinhas e conta quantas eram.' },
  { cmd: 'sort -rn', explica: 'Ordena pelo número, do maior para o menor.' },
  { cmd: 'head -3', explica: 'Fica com as três primeiras linhas.' },
]

function Montador() {
  const [ativas, setAtivas] = useState<boolean[]>(ETAPAS.map(() => true))
  const [ver, setVer] = useState(ETAPAS.length - 1)
  const shell = useMemo(() => new ShellAula({ cwd: '/var/log/nginx', arquivos: { '/var/log/nginx/access.log': ACCESS_LOG } }), [])
  const usadas = ETAPAS.map((e, i) => ({ ...e, i })).filter((e) => ativas[e.i])
  const ateAqui = usadas.filter((e) => e.i <= ver)
  const saida = shell.rodar(ateAqui.map((e) => e.cmd).join(' | '))
  const n = saida ? saida.replace(/\n$/, '').split('\n').length : 0

  return (
    <div className="vis montador">
      <div className="mont-etapas">
        {ETAPAS.map((e, i) => (
          <div key={i} className={`mont-etapa ${ativas[i] ? '' : 'off'} ${ver === i ? 'vendo' : ''}`}>
            {i > 0 && <span className="mont-pipe">|</span>}
            <button className="mont-cmd" onClick={() => ativas[i] && setVer(i)} title="Ver a saída até aqui"><code>{e.cmd}</code></button>
            {!e.fixa && <label className="mont-liga"><input type="checkbox" checked={ativas[i]} onChange={(x) => { const a = [...ativas]; a[i] = x.target.checked; setAtivas(a); if (!x.target.checked && ver === i) setVer(ETAPAS.length - 1) }} /></label>}
          </div>
        ))}
      </div>
      <div className="mont-saida">
        <div className="rotulo">saída depois de <code>{ETAPAS[ver].cmd}</code> · {n} {n === 1 ? 'linha' : 'linhas'}</div>
        <pre className="tela-mini">{saida.replace(/\n$/, '') || '(vazio)'}</pre>
        <p className="lab-evento">{ETAPAS[ver].explica}</p>
      </div>
      <p className="vis-nota">Clique em cada etapa para ver os dados naquele ponto, e desligue etapas para ver o que muda. Experimente tirar o primeiro sort: o uniq -c só junta linhas vizinhas e a contagem sai errada.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaShell({
  abertura: 'O site está lento e o log de acesso cresceu. Descubra quem está batendo nele, só com pipes.',
  cwd: '/var/log/nginx',
  arquivos: { '/var/log/nginx/access.log': ACCESS_LOG, '/var/log/nginx/error.log': '2026/12/11 09:12:01 [error] 812#812: *5 open() "/usr/share/nginx/html/.env" failed (2: No such file or directory)\n' },
  tarefas: [
    { texto: 'Conte as linhas do log', comando: 'wc -l access.log', combina: /^(wc\s+-l\s+access|cat\s+access\.log\s*\|\s*wc\s+-l)/ },
    { texto: 'Conte só os 404', comando: "grep ' 404 ' access.log | wc -l", combina: /grep.*404.*\|\s*wc/ },
    { texto: 'Liste só os IPs', comando: "cut -d' ' -f1 access.log", combina: /^cut\s+-d/ },
    { texto: 'Os 3 IPs que mais acessam', comando: "cut -d' ' -f1 access.log | sort | uniq -c | sort -rn | head -3", combina: /uniq\s+-c.*sort\s+-\w*n/ },
    { texto: 'Guarde o resultado num arquivo', comando: "cut -d' ' -f1 access.log | sort | uniq -c | sort -rn > ~/top-ips.txt", combina: />\s*\S+/ },
    { texto: 'Acrescente uma linha ao final sem apagar', comando: 'echo "gerado em $(date)" >> ~/top-ips.txt', combina: />>/ },
    { texto: 'Rode algo que dá erro e esconda o erro', comando: 'ls /nao-existe 2>/dev/null', combina: /2>\s*\/dev\/null/ },
  ],
})

export const aulaPipes: Aula = {
  id: 'pipes',
  numero: 5,
  titulo: 'Redirecionamento e pipes',
  resumo: 'Juntar comandos pequenos para responder perguntas grandes, e mandar cada saída para onde ela deve ir.',
  aprende: ['stdin, stdout e stderr', '>, >>, 2> e 2>&1', 'o pipe |', 'sort, uniq, cut, wc', 'tee e xargs'],
  minutos: 11,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M3 12h4M10 12h4M17 12h4" /><rect x="7" y="9" width="3" height="6" rx="1" /><rect x="14" y="9" width="3" height="6" rx="1" /></svg>
  ),
  antes: ['ler-editar'],
  secoes: [
    { id: 'canais', titulo: 'Três canais', conteudo: (<><p>Todo programa tem três canais: a <b>entrada</b> (0), a <b>saída</b> normal (1) e a saída de <b>erros</b> (2). Normalmente os dois de saída vão para a tela, misturados. Os redirecionamentos mudam isso. Troque a variante e veja o que vai para onde:</p><TresCanais /></>) },
    { id: 'pipeline', titulo: 'O pipe, etapa por etapa', conteudo: (<><p>O <code>|</code> liga a saída de um comando à entrada do próximo. Cada comando faz uma coisa pequena; juntos, respondem perguntas como "quem mais recebeu erro 404?". Veja os dados mudando a cada etapa:</p><Montador /></>) },
    {
      id: 'qual', titulo: 'Qual operador?',
      conteudo: (
        <>
          <p>Para cada situação, o operador certo:</p>
          <Classificar
            instrucao="Escolha o operador."
            grupos={[
              { id: 'pipe', nome: '|', cor: '#FF6B1A' },
              { id: 'maior', nome: '>', cor: '#7DA3C8' },
              { id: 'anexa', nome: '>>', cor: '#5FC48A' },
              { id: 'erro', nome: '2>', cor: '#F0453A' },
              { id: 'tee', nome: '| tee', cor: '#F2C14E' },
            ]}
            itens={[
              { texto: 'Filtrar a saída do ps com o grep', grupo: 'pipe', explica: 'ps aux | grep nginx: a saída de um vira a entrada do outro.' },
              { texto: 'Salvar uma lista num arquivo novo', grupo: 'maior', explica: 'O > cria o arquivo, ou apaga o conteúdo se ele já existir.' },
              { texto: 'Acrescentar uma linha num log sem apagar o resto', grupo: 'anexa', explica: 'O >> escreve no fim. Trocar por > por engano apaga o log inteiro.' },
              { texto: 'Esconder os "Permission denied" do find', grupo: 'erro', explica: '2> /dev/null joga só os erros fora.' },
              { texto: 'Ver na tela e salvar no arquivo ao mesmo tempo', grupo: 'tee', explica: 'O tee copia o que passa para um arquivo e deixa seguir para a tela.' },
              { texto: 'Gravar num arquivo protegido com sudo', grupo: 'tee', explica: 'sudo echo x > /etc/arq não funciona: quem abre o arquivo é o seu shell, sem sudo. O certo: echo x | sudo tee /etc/arq.' },
            ]}
          />
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['/bin/sh, usado por scripts com #!/bin/sh', 'dash (mais simples que o bash)', 'bash'],
    ['Redirecionar os dois canais de uma vez', 'comando &> arquivo (no bash)', 'comando &> arquivo'],
    ['Pipes e redirecionamentos', 'iguais em todo Linux', 'iguais em todo Linux'],
  ],
  investigacoes: [
    {
      titulo: 'O log do backup sai vazio',
      sintoma: 'O backup da madrugada falhou, mas o arquivo de log dele está vazio. O cron roda: /opt/backup.sh > /var/log/backup.log',
      quem: 'Marina, plantão da noite',
      etapas: [
        {
          pergunta: 'Como o script se comporta quando roda na mão?',
          opcoes: [
            { cmd: '/opt/backup.sh > /tmp/teste.log', saida: "tar: /srv/dados: Cannot open: Permission denied\ntar: Exiting with failure status due to previous errors", nota: 'O erro aparece na tela, mesmo com o >: ele sai pelo canal 2, que o > não captura.', certa: true },
            { cmd: 'cat /var/log/backup.log', saida: '', nota: 'Vazio, como disseram. A pergunta é por quê.' },
          ],
        },
        {
          pergunta: 'Como fazer o log guardar também os erros?',
          opcoes: [
            { cmd: '/opt/backup.sh > /var/log/backup.log 2>&1', saida: '', nota: 'O 2>&1 manda os erros para o mesmo lugar da saída normal. Agora o log conta tudo.', certa: true },
            { cmd: '/opt/backup.sh 2>&1 > /var/log/backup.log', saida: 'tar: /srv/dados: Cannot open: Permission denied', nota: 'A ordem importa: aqui o 2>&1 foi aplicado quando a saída ainda era a tela. Os erros continuam fora do log.' },
            { cmd: '/opt/backup.sh >> /var/log/backup.log', saida: '', nota: 'O >> acrescenta em vez de apagar, o que é bom para log, mas ainda não captura o canal 2.' },
          ],
        },
      ],
      causa: 'O > só redireciona a saída normal (canal 1). As mensagens de erro do tar saíam pelo canal 2, que no cron não vai para lugar nenhum.',
      solucao: ['/opt/backup.sh >> /var/log/backup.log 2>&1', 'ou: /opt/backup.sh &>> /var/log/backup.log (só no bash)'],
    },
  ],
  cola: [
    ['comando > arquivo', 'salvar a saída (apaga o que havia)'],
    ['comando >> arquivo', 'acrescentar no fim'],
    ['comando 2> /dev/null', 'descartar os erros'],
    ['comando > log 2>&1', 'saída e erros no mesmo arquivo'],
    ['a | b', 'a saída de a vira a entrada de b'],
    ['comando | tee arquivo', 'ver e salvar ao mesmo tempo'],
    ['echo linha | sudo tee -a /etc/arq', 'escrever em arquivo protegido'],
    ["cut -d' ' -f1 log | sort | uniq -c | sort -rn | head", 'os valores mais frequentes de uma coluna'],
  ],
  quiz: [
    { texto: 'Você rodou relatorio > saida.txt duas vezes. O que ficou no arquivo?', opcoes: ['As duas execuções', 'Só a segunda', 'Nada', 'Um erro'], certa: 1, explica: 'O > apaga e reescreve. Para acumular, >>.' },
    { texto: 'Por que sort | uniq -c, e não só uniq -c?', opcoes: ['O uniq é lento', 'O uniq só junta linhas iguais que estão vizinhas', 'O sort conta', 'Tanto faz'], certa: 1, explica: 'Sem ordenar antes, linhas iguais espalhadas são contadas separadas.' },
    { texto: 'Os erros de um comando continuam aparecendo na tela mesmo com > arquivo. Por quê?', opcoes: ['O arquivo está cheio', 'Os erros saem pelo canal 2', 'Falta sudo', 'O > está errado'], certa: 1, explica: 'O > só pega o canal 1. Para os erros: 2> ou 2>&1.' },
    { texto: 'sudo echo "x" > /etc/arquivo dá "Permission denied". Qual o jeito certo?', opcoes: ['sudo sudo echo', 'echo "x" | sudo tee /etc/arquivo', 'chmod 777 /etc', 'echo "x" >> /etc/arquivo'], certa: 1, explica: 'O redirecionamento é feito pelo seu shell, sem sudo. O tee roda com sudo e escreve o arquivo.' },
  ],
}
