import { useMemo, useState } from 'react'
import { Classificar } from './Interativos'
import { praticaShell } from './praticaShell'
import { ShellAula } from './shell'
import { ACCESS_LOG } from './aulaPipes'
import type { Aula } from './tipos'

const AUTH = [
  'Dec 11 03:12:44 web01 sshd[2211]: Failed password for root from 45.79.11.3 port 51822 ssh2',
  'Dec 11 03:12:47 web01 sshd[2211]: Failed password for root from 45.79.11.3 port 51822 ssh2',
  'Dec 11 03:13:02 web01 sshd[2230]: Failed password for invalid user admin from 91.200.81.4 port 40112 ssh2',
  'Dec 11 08:01:15 web01 sshd[3102]: Accepted publickey for marina from 10.0.1.21 port 52200 ssh2',
  'Dec 11 08:30:09 web01 sudo:   marina : TTY=pts/0 ; PWD=/home/marina ; USER=root ; COMMAND=/usr/bin/systemctl restart nginx',
  'Dec 11 09:02:51 web01 sshd[3390]: Failed password for marina from 10.0.1.21 port 52410 ssh2',
  'Dec 11 09:02:58 web01 sshd[3390]: Accepted password for marina from 10.0.1.21 port 52410 ssh2',
  'Dec 11 09:10:33 web01 sshd[3501]: Failed password for invalid user oracle from 91.200.81.4 port 40990 ssh2',
]

// ---------- regex ----------

const PADROES = [
  { p: 'Failed', d: 'Texto literal: qualquer linha que contenha "Failed".' },
  { p: '^Dec 11 0[89]', d: '^ prende no começo da linha. [89] aceita um caractere da lista: 8 ou 9. Ou seja, das 8h às 9h59.' },
  { p: 'ssh2$', d: '$ prende no fim da linha.' },
  { p: 'invalid user [a-z]+', d: '[a-z]+ é "uma ou mais letras minúsculas": pega o nome que o atacante tentou.' },
  { p: '([0-9]{1,3}\\.){3}[0-9]{1,3}', d: 'Um endereço IP: grupos de 1 a 3 dígitos separados por ponto. O \\. é um ponto literal, porque . sozinho quer dizer "qualquer caractere".' },
  { p: 'Accepted (password|publickey)', d: '(a|b) aceita uma coisa ou outra.' },
]

function Regex() {
  const [p, setP] = useState(PADROES[0].p)
  const [i, setI] = useState(false)
  const [v, setV] = useState(false)
  const [o, setO] = useState(false)
  let re: RegExp | null = null
  let erro = ''
  try { re = new RegExp(p, i ? 'gi' : 'g') } catch { erro = 'grep: Unmatched ( or \\(' }
  const res = AUTH.map((l) => {
    if (!re || !p) return { l, ok: !v, partes: [l] as (string | { m: string })[] }
    re.lastIndex = 0
    const casa = new RegExp(p, i ? 'i' : '').test(l)
    const partes: (string | { m: string })[] = []
    let ult = 0
    for (const m of l.matchAll(re)) { if (!m[0]) break; partes.push(l.slice(ult, m.index), { m: m[0] }); ult = (m.index ?? 0) + m[0].length }
    partes.push(l.slice(ult))
    return { l, ok: v ? !casa : casa, partes, ms: partes.filter((x) => typeof x !== 'string') as { m: string }[] }
  })
  const desc = PADROES.find((x) => x.p === p)?.d
  const flags = `${i ? 'i' : ''}${v ? 'v' : ''}${o ? 'o' : ''}`
  const n = res.filter((r) => r.ok).length

  return (
    <div className="vis regex">
      <div className="cam-entrada">
        <span>$ grep -E{flags}</span>
        <input value={`${p}`} onChange={(e) => setP(e.target.value)} spellCheck={false} aria-label="Padrão" />
        <span>auth.log</span>
      </div>
      <div className="rx-ops">
        <label><input type="checkbox" checked={i} onChange={(e) => setI(e.target.checked)} /> <code>-i</code> ignora maiúsculas</label>
        <label><input type="checkbox" checked={v} onChange={(e) => setV(e.target.checked)} /> <code>-v</code> inverte</label>
        <label><input type="checkbox" checked={o} onChange={(e) => setO(e.target.checked)} disabled={v} /> <code>-o</code> só o trecho</label>
      </div>
      <div className="cam-exemplos">{PADROES.map((x) => <button key={x.p} className={p === x.p ? 'ativo' : ''} onClick={() => setP(x.p)}>{x.p}</button>)}</div>
      {desc && <p className="lab-evento">{desc}</p>}
      <div className="rx-linhas">
        {erro ? <div className="rx-erro">{erro}</div> : res.map((r, k) => (
          o && !v ? (r.ok && r.ms?.map((m, j) => <div key={`${k}-${j}`} className="rx-linha ok"><mark>{m.m}</mark></div>)) :
          <div key={k} className={`rx-linha ${r.ok ? 'ok' : 'fora'}`}>{v ? r.l : r.partes.map((x, j) => (typeof x === 'string' ? x : <mark key={j}>{x.m}</mark>))}</div>
        ))}
      </div>
      <p className="vis-nota">{n} de {AUTH.length} linhas passam. As apagadas são as que o grep não mostraria. Edite o padrão à vontade.</p>
    </div>
  )
}

// ---------- sed ----------

const CONF = 'Port 22\nPermitRootLogin yes\n#PasswordAuthentication yes\nX11Forwarding yes\n# fim\n'
const SEDS = [
  { c: "sed 's/yes/no/' sshd_config", d: 's/velho/novo/ troca a primeira ocorrência de cada linha. O arquivo original não muda: o resultado só aparece na tela.' },
  { c: "sed 's/^#PasswordAuthentication/PasswordAuthentication/' sshd_config", d: 'Tira o comentário de uma linha específica. O ^ garante que é o começo da linha.' },
  { c: "sed '/^#/d' sshd_config", d: '/padrão/d apaga as linhas que casam: aqui, os comentários.' },
  { c: "sed -n '2p' sshd_config", d: '-n silencia a saída normal, e 2p imprime só a linha 2.' },
  { c: "sed 's/Port 22/Port 2222/' sshd_config", d: 'O mesmo que você fez no vim, numa linha só. Com -i, a mudança é gravada no arquivo.' },
]

function Sed() {
  const [k, setK] = useState(0)
  const sh = useMemo(() => new ShellAula({ cwd: '/home/marina', arquivos: { '/home/marina/sshd_config': CONF } }), [])
  return (
    <div className="vis sed">
      <div className="cam-exemplos">{SEDS.map((s, j) => <button key={j} className={k === j ? 'ativo' : ''} onClick={() => setK(j)}>{s.c.replace(' sshd_config', '')}</button>)}</div>
      <div className="canais-res">
        <div><div className="rotulo">sshd_config (original)</div><pre className="tela-mini">{CONF.trimEnd()}</pre></div>
        <div><div className="rotulo">$ {SEDS[k].c}</div><pre className="tela-mini">{sh.rodar(SEDS[k].c).trimEnd()}</pre></div>
      </div>
      <p className="lab-evento">{SEDS[k].d}</p>
      <p className="vis-nota">Antes de usar <code>sed -i</code> num arquivo de verdade, rode sem o -i para ver o resultado, ou use <code>sed -i.bak</code>, que guarda uma cópia.</p>
    </div>
  )
}

// ---------- awk ----------

const CAMPOS = ['IP', '-', '-', 'data', 'fuso', 'método', 'caminho', 'protocolo', 'status', 'bytes']

function Awk() {
  const [col, setCol] = useState(9)
  const [modo, setModo] = useState<'mostrar' | 'filtrar' | 'somar'>('mostrar')
  const sh = useMemo(() => new ShellAula({ cwd: '/var/log/nginx', arquivos: { '/var/log/nginx/access.log': ACCESS_LOG } }), [])
  const cmd = modo === 'mostrar' ? `awk '{print $1, $${col}}' access.log | head -6` : modo === 'filtrar' ? `awk '$9 == 404 {print $1, $7}' access.log | head -6` : `awk '{s += $10} END {print s}' access.log`
  const ex = ACCESS_LOG.split('\n')[0].split(' ')
  return (
    <div className="vis awk">
      <div className="awk-linha">
        {ex.map((c, j) => (
          <button key={j} className={`awk-campo ${col === j + 1 && modo === 'mostrar' ? 'ativo' : ''}`} onClick={() => { setCol(j + 1); setModo('mostrar') }}>
            <i>${j + 1}</i>{c}<small>{CAMPOS[j]}</small>
          </button>
        ))}
      </div>
      <div className="cam-exemplos">
        <button className={modo === 'mostrar' ? 'ativo' : ''} onClick={() => setModo('mostrar')}>mostrar colunas</button>
        <button className={modo === 'filtrar' ? 'ativo' : ''} onClick={() => setModo('filtrar')}>filtrar por valor</button>
        <button className={modo === 'somar' ? 'ativo' : ''} onClick={() => setModo('somar')}>somar uma coluna</button>
      </div>
      <pre className="tela-mini">{`$ ${cmd}\n${sh.rodar(cmd).trimEnd()}`}</pre>
      <p className="vis-nota">O awk separa cada linha em campos pelos espaços: $1 é o primeiro, $NF o último. Clique num campo para mostrá-lo ao lado do IP. Na soma, o resultado é o total de bytes enviados.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaShell({
  abertura: 'Alguém está tentando entrar no servidor por SSH. Use o auth.log para descobrir quem.',
  cwd: '/var/log',
  arquivos: { '/var/log/auth.log': AUTH.join('\n') + '\n', '/var/log/nginx/access.log': ACCESS_LOG },
  tarefas: [
    { texto: 'Mostre as tentativas que falharam', comando: 'grep "Failed password" auth.log', combina: /^grep\s+.*Failed/ },
    { texto: 'Conte as falhas', comando: 'grep -c "Failed password" auth.log', combina: /^grep\s+-\w*c|grep.*Failed.*\|\s*wc\s+-l/ },
    { texto: 'Veja as linhas que não são do sshd', comando: 'grep -v sshd auth.log', combina: /^grep\s+-\w*v/ },
    { texto: 'Extraia só os IPs das falhas', comando: "grep Failed auth.log | grep -oE '([0-9]{1,3}\\.){3}[0-9]{1,3}'", combina: /grep\s+-\w*o\w*\s|awk/ },
    { texto: 'Liste IP e status do access.log com awk', comando: "awk '{print $1, $9}' nginx/access.log", combina: /^awk\s+'\{print/ },
    { texto: 'Troque "Failed" por "FALHA" só na saída', comando: "sed 's/Failed/FALHA/' auth.log", combina: /^sed\s+'s\// },
  ],
})

export const aulaTexto: Aula = {
  id: 'texto',
  numero: 6,
  titulo: 'grep, sed e awk',
  resumo: 'As três ferramentas que transformam um log de milhares de linhas numa resposta.',
  aprende: ['grep: filtrar linhas', 'expressões regulares básicas', 'sed: trocar e apagar', 'awk: colunas, filtros e somas'],
  minutos: 13,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 6h16M4 12h10M4 18h6" /><circle cx="17" cy="17" r="3" /><path d="M19.2 19.2 21 21" /></svg>
  ),
  antes: ['pipes'],
  secoes: [
    {
      id: 'quem', titulo: 'Quem faz o quê',
      conteudo: (
        <>
          <p>As três trabalham linha por linha, mas cada uma tem um papel. Para cada tarefa, qual delas?</p>
          <Classificar
            instrucao="Escolha a ferramenta."
            grupos={[
              { id: 'grep', nome: 'grep', cor: '#FF6B1A' },
              { id: 'sed', nome: 'sed', cor: '#7DA3C8' },
              { id: 'awk', nome: 'awk', cor: '#5FC48A' },
            ]}
            itens={[
              { texto: 'Só as linhas com "error"', grupo: 'grep', explica: 'Filtrar linhas é o trabalho do grep.' },
              { texto: 'Trocar http:// por https:// num arquivo', grupo: 'sed', explica: "sed 's|http://|https://|g'. Dá para usar | como separador quando o texto tem barras." },
              { texto: 'Somar a coluna de bytes de um log', grupo: 'awk', explica: 'O awk entende colunas e faz contas.' },
              { texto: 'Apagar as linhas de comentário', grupo: 'sed', explica: "sed '/^#/d'. O grep -v '^#' também mostraria sem os comentários, mas o sed pode gravar no arquivo com -i." },
              { texto: 'Mostrar o 1º e o 7º campo de cada linha', grupo: 'awk', explica: "awk '{print $1, $7}'" },
              { texto: 'Procurar uma palavra em todos os arquivos de /etc', grupo: 'grep', explica: 'grep -r palavra /etc' },
            ]}
          />
        </>
      ),
    },
    { id: 'regex', titulo: 'grep e expressões regulares', conteudo: (<><p>O grep aceita <b>expressões regulares</b>: padrões que descrevem texto. Com <code>-E</code>, a sintaxe é a estendida, mais fácil de ler. Teste os padrões no auth.log de um servidor:</p><Regex /></>) },
    { id: 'sed', titulo: 'sed: editar sem abrir', conteudo: (<><p>O sed edita texto a caminho da saída, sem abrir editor nenhum. É assim que se muda uma configuração em dez servidores com um comando só:</p><Sed /></>) },
    { id: 'awk', titulo: 'awk: pensar em colunas', conteudo: (<><p>Quando o dado tem colunas (logs, saída do <code>ps</code>, do <code>df</code>), o awk é a ferramenta. Esta é uma linha do access.log, já separada em campos:</p><Awk /></>) },
  ],
  pratica,
  diferencas: [
    ['awk instalado de fábrica', 'mawk (mais rápido, menos recursos)', 'gawk (GNU awk, completo)'],
    ['Log de autenticação (SSH, sudo)', '/var/log/auth.log', '/var/log/secure'],
    ['grep, sed', 'versões GNU', 'versões GNU'],
  ],
  investigacoes: [
    {
      titulo: 'Em que hora os erros 500 começaram?',
      sintoma: 'Os clientes reclamaram de erro no site de manhã. Preciso saber em que horário os 500 se concentraram.',
      quem: 'Lúcia, produto',
      etapas: [
        {
          pergunta: 'Primeiro: quantos erros 500 há no log?',
          opcoes: [
            { cmd: "awk '$9 == 500' access.log | wc -l", saida: '6', nota: 'O awk compara o campo 9 (status) exatamente. Mais seguro que grep 500, que também pegaria "500" no tamanho ou no caminho.', certa: true },
            { cmd: 'grep 500 access.log | wc -l', saida: '11', nota: 'Pegou linhas a mais: o texto 500 também aparece em outros campos, como no tamanho 1500 de algumas respostas.' },
          ],
        },
        {
          pergunta: 'Como agrupar por hora?',
          opcoes: [
            { cmd: "awk '$9 == 500 {print $4}' access.log | cut -d: -f2 | sort | uniq -c", saida: '      1 08\n      5 09', nota: 'O awk filtra pelo status e mostra a data, [11/Dec/2026:09:14:22. Cortando nos dois-pontos, o 2º pedaço é a hora. Depois, a contagem de sempre.', certa: true },
            { cmd: "grep ' 500 ' access.log | cut -d: -f2 | sort | uniq -c", saida: '      1 08\n      5 09', nota: 'Também funciona: aqui o espaço em volta do 500 evita pegar o 1500. Muitos caminhos levam à mesma resposta.', certa: true },
          ],
        },
      ],
      causa: 'Cinco dos seis erros 500 aconteceram entre 9h e 10h, todos na /api. Com o horário, dá para cruzar com o que mudou nessa janela, como um deploy.',
      solucao: ["awk '$9 == 500' access.log | wc -l", "awk '$9 == 500 {print $4}' access.log | cut -d: -f2 | sort | uniq -c", "awk '$9 == 500 {print $7}' access.log | sort | uniq -c   # quais caminhos"],
    },
  ],
  cola: [
    ['grep -i texto arq', 'linhas com texto, sem ligar para maiúsculas'],
    ['grep -v texto arq', 'linhas sem o texto'],
    ['grep -c texto arq', 'contar as linhas'],
    ["grep -E 'a|b' arq", 'regex estendida: a ou b'],
    ["grep -oE 'padrão' arq", 'só o trecho que casou'],
    ["sed 's/velho/novo/g' arq", 'trocar todas as ocorrências (na saída)'],
    ["sed -i.bak 's/a/b/' arq", 'gravar no arquivo, guardando uma cópia'],
    ["awk '{print $1, $NF}' arq", 'primeira e última coluna'],
    ["awk '$9 == 404' arq", 'filtrar por valor de uma coluna'],
    ["awk '{s+=$10} END {print s}' arq", 'somar uma coluna'],
  ],
  quiz: [
    { texto: 'Na regex, o que significa ^ no começo do padrão?', opcoes: ['Qualquer caractere', 'Começo da linha', 'Negação', 'Fim da linha'], certa: 1, explica: '^ prende o padrão no começo da linha; $ no fim.' },
    { texto: "O que faz sed 's/foo/bar/' arquivo?", opcoes: ['Grava bar no arquivo', 'Mostra o arquivo com o primeiro foo de cada linha trocado', 'Apaga as linhas com foo', 'Procura foo'], certa: 1, explica: 'Sem -i, o sed só mostra o resultado. Sem g no fim, troca a primeira ocorrência de cada linha.' },
    { texto: "awk '{print $3}' mostra:", opcoes: ['A terceira linha', 'O terceiro campo de cada linha', 'Três linhas', 'O terceiro caractere'], certa: 1, explica: 'O awk divide cada linha em campos, por espaços, e $3 é o terceiro.' },
    { texto: 'Por que awk \'$9 == 500\' é melhor que grep 500 para achar erros 500?', opcoes: ['É mais rápido', 'Compara só a coluna do status', 'O grep não aceita números', 'Não é melhor'], certa: 1, explica: 'O grep acha "500" em qualquer lugar da linha, como no tamanho ou no caminho.' },
  ],
}
