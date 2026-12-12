import { useState } from 'react'
import { praticaAuto } from './praticaShell'
import type { Aula } from './tipos'

export const SCRIPT_CONFERE = `#!/bin/bash
# Confere se os serviços passados estão rodando.
set -euo pipefail

if [ $# -eq 0 ]; then
    echo "uso: $0 servico [servico...]"
    exit 2
fi

falhas=0
for s in "$@"; do
    if systemctl is-active --quiet "$s"; then
        echo "OK      $s"
    else
        echo "FALHOU  $s"
        falhas=$((falhas + 1))
    fi
done

echo "$falhas serviço(s) com problema"
[ "$falhas" -eq 0 ]
`

// ---------- anatomia ----------

const PARTES = [
  { de: 1, ate: 1, nome: 'shebang', txt: 'Diz qual programa interpreta o arquivo quando você roda ./confere.sh. Sem ela, quem roda é o shell atual, e um script escrito para bash pode quebrar no sh.' },
  { de: 2, ate: 2, nome: 'comentário', txt: 'Tudo depois do # é ignorado. Uma linha dizendo o que o script faz poupa o próximo plantonista de ler tudo.' },
  { de: 3, ate: 3, nome: 'freios', txt: '-e para no primeiro comando que falhar, -u trata variável não definida como erro, -o pipefail faz um pipeline falhar se qualquer parte falhar. Comece todo script assim.' },
  { de: 5, ate: 8, nome: 'validar a entrada', txt: '$# é a quantidade de argumentos e $0 é o nome do script. Sem argumentos, o script explica como usar e sai com código 2 (uso errado).' },
  { de: 10, ate: 10, nome: 'variável', txt: 'Sem espaços em volta do =. "falhas = 0" o bash entende como rodar o comando falhas com os argumentos = e 0.' },
  { de: 11, ate: 18, nome: 'laço e condição', txt: '"$@" é a lista de argumentos, cada um inteiro. O if testa o código de saída do comando: 0 é verdadeiro, qualquer outro número é falso.' },
  { de: 16, ate: 16, nome: 'conta', txt: '$(( )) faz aritmética com inteiros.' },
  { de: 20, ate: 21, nome: 'código de saída', txt: 'A última linha decide o código de saída do script: 0 se nada falhou, 1 se algo falhou. É isso que o cron, o systemd ou o monitoramento vão olhar.' },
]

function Anatomia() {
  const [p, setP] = useState(2)
  const linhas = SCRIPT_CONFERE.replace(/\n$/, '').split('\n')
  const atual = PARTES[p]
  return (
    <div className="vis anatomia-script">
      <pre className="tela-mini as-codigo">
        {linhas.map((l, i) => {
          const k = PARTES.findIndex((x) => i + 1 >= x.de && i + 1 <= x.ate && x === PARTES[p]) >= 0 ? p : PARTES.findIndex((x) => i + 1 >= x.de && i + 1 <= x.ate)
          return (
            <span key={i} className={`as-linha ${k === p ? 'ativa' : ''} ${k >= 0 ? 'clicavel' : ''}`} onClick={() => k >= 0 && setP(k)}>
              <i>{i + 1}</i>{l || ' '}{'\n'}
            </span>
          )
        })}
      </pre>
      <div className="as-explica">
        <b>{atual.nome}</b>
        <p>{atual.txt}</p>
        <div className="lab-eventos">
          <button className="botao pequeno" disabled={p === 0} onClick={() => setP(p - 1)}>←</button>
          <button className="botao pequeno" disabled={p === PARTES.length - 1} onClick={() => setP(p + 1)}>→</button>
        </div>
      </div>
    </div>
  )
}

// ---------- aspas ----------

const VALORES = [
  { rotulo: 'relatorio.txt', v: 'relatorio.txt' },
  { rotulo: 'relatório final.txt (com espaço)', v: 'relatório final.txt' },
  { rotulo: 'vazia', v: '' },
]

function Aspas() {
  const [i, setI] = useState(1)
  const v = VALORES[i].v
  const semAspas = v ? v.split(/\s+/) : []
  const comAspas = [v]
  const resultado = (args: string[]) => {
    if (!args.length) return { txt: 'rm: missing operand', ruim: true }
    if (args.length > 1) return { txt: `rm: cannot remove '${args[0]}': No such file or directory\nrm: cannot remove '${args[1]}': No such file or directory`, ruim: true }
    if (!args[0]) return { txt: "rm: cannot remove '': No such file or directory", ruim: false }
    return { txt: `(apagou "${args[0]}")`, ruim: false }
  }
  const a = resultado(semAspas), b = resultado(comAspas)
  return (
    <div className="vis aspas-vis">
      <div className="cam-exemplos">{VALORES.map((x, k) => <button key={k} className={i === k ? 'ativo' : ''} onClick={() => setI(k)}>ARQ = {x.rotulo}</button>)}</div>
      <div className="aq-lados">
        <div className={a.ruim ? 'ruim' : ''}>
          <code>rm $ARQ</code>
          <div className="aq-args">{semAspas.length ? semAspas.map((x, k) => <span key={k}>{x}</span>) : <em>nenhum argumento</em>}</div>
          <pre className="tela-mini">{a.txt}</pre>
        </div>
        <div className={b.ruim ? 'ruim' : ''}>
          <code>rm "$ARQ"</code>
          <div className="aq-args">{comAspas.map((x, k) => <span key={k}>{x || '(texto vazio)'}</span>)}</div>
          <pre className="tela-mini">{b.txt}</pre>
        </div>
      </div>
      <p className="vis-nota">Sem aspas, o bash quebra o valor nos espaços e some com o vazio. É assim que um <code>rm $ARQ</code> apaga dois arquivos que não devia, ou um <code>[ $X = sim ]</code> vira "unary operator expected". Regra prática: variável sempre entre aspas duplas.</p>
    </div>
  )
}

// ---------- os freios ----------

const CENARIOS = {
  cd: {
    nome: 'o cd que falha',
    codigo: ['PASTA=/var/backups/app', 'cd "$PASTA"', 'rm -rf ./*', 'echo "limpo"'],
    sem: ['+ PASTA=/var/backups/app', '+ cd /var/backups/app', 'limpa.sh: line 2: cd: /var/backups/app: No such file or directory', '+ rm -rf ./*', '   (o script estava em /root: apagou tudo de lá)', '+ echo limpo', 'limpo'],
    com: ['+ PASTA=/var/backups/app', '+ cd /var/backups/app', 'limpa.sh: line 2: cd: /var/backups/app: No such file or directory', '(o set -e parou aqui; código de saída 1)'],
    freio: 'e' as const,
  },
  u: {
    nome: 'variável com erro de digitação',
    codigo: ['PASTA=/var/backups/app', 'rm -rf "$PSTA"/*', 'echo "limpo"'],
    sem: ['+ PASTA=/var/backups/app', '+ rm -rf /*', '   ($PSTA não existe e vale vazio: "$PSTA"/* virou /*)', '+ echo limpo', 'limpo'],
    com: ['+ PASTA=/var/backups/app', 'limpa.sh: line 2: PSTA: unbound variable', '(o set -u parou antes do rm; código de saída 1)'],
    freio: 'u' as const,
  },
}

function Freios() {
  const [c, setC] = useState<keyof typeof CENARIOS>('cd')
  const [f, setF] = useState({ e: false, u: false })
  const x = CENARIOS[c]
  const protegido = f[x.freio]
  return (
    <div className="vis freios">
      <div className="cam-exemplos">{(Object.keys(CENARIOS) as (keyof typeof CENARIOS)[]).map((k) => <button key={k} className={c === k ? 'ativo' : ''} onClick={() => setC(k)}>{CENARIOS[k].nome}</button>)}</div>
      <div className="fr-grade">
        <pre className="tela-mini">
          <span className="fr-set">{`#!/bin/bash\n${f.e || f.u ? `set -${f.e ? 'e' : ''}${f.u ? 'u' : ''}` : '# (sem set)'}\n`}</span>
          {x.codigo.join('\n')}
        </pre>
        <pre className={`tela-mini fr-saida ${protegido ? '' : 'ruim'}`}>{`$ bash -x limpa.sh\n${(protegido ? x.com : x.sem).join('\n')}`}</pre>
      </div>
      <div className="fw-controles">
        <label><input type="checkbox" checked={f.e} onChange={(e) => setF({ ...f, e: e.target.checked })} /> set -e (parar no primeiro erro)</label>
        <label><input type="checkbox" checked={f.u} onChange={(e) => setF({ ...f, u: e.target.checked })} /> set -u (variável indefinida é erro)</label>
      </div>
      <p className={`lab-evento ${protegido ? '' : 'ruim'}`}>{protegido ? 'O script parou no primeiro sinal de problema. Melhor um script que para do que um que segue no escuro.' : 'O bash, por padrão, segue em frente depois de um erro. Ligue o freio certo e veja a diferença.'}</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaAuto({
  abertura: 'O Rafael deixou um script para conferir serviços depois do deploy, mas ninguém nunca rodou. Ele está na sua pasta: confere.sh.',
  host: 'app-01',
  arquivos: { '/home/marina/confere.sh': { c: SCRIPT_CONFERE, perm: '-rw-r--r--' } },
  servicos: {
    nginx: { descricao: 'A high performance web server and a reverse proxy server', ativo: true, habilitado: true },
    postgresql: { descricao: 'PostgreSQL RDBMS', ativo: false, habilitado: true },
  },
  tarefas: [
    { texto: 'Leia o script', comando: 'cat confere.sh', combina: /^(cat|less|head)\s+.*confere\.sh/ },
    { texto: 'Tente rodar o script', comando: './confere.sh nginx', combina: /^\.\/confere\.sh/ },
    { texto: 'Dê permissão de execução', comando: 'chmod +x confere.sh', combina: /^chmod\s+(u?\+x|7\d\d|\d*5\d)\s+.*confere\.sh/ },
    { texto: 'Rode sem argumentos', comando: './confere.sh', combina: /^\.\/confere\.sh\s*$/ },
    { texto: 'Veja o código de saída', comando: 'echo $?', combina: /^echo\s+\$\?$/ },
    { texto: 'Confira três serviços', comando: './confere.sh nginx cron postgresql', combina: /^\.\/confere\.sh\s+\S+\s+\S+/ },
    { texto: 'Veja o código de saída de novo', comando: 'echo $?', combina: /^echo\s+\$\?$/ },
    { texto: 'Rode linha por linha, mostrando cada comando', comando: 'bash -x confere.sh nginx', combina: /^bash\s+-\w*x\w*\s+.*confere\.sh/ },
    { texto: 'Instale para todo mundo, como um comando', comando: 'sudo cp confere.sh /usr/local/bin/confere', combina: /^sudo\s+(cp|install)\s+.*confere\.sh\s+\/usr\/local\/bin\// },
    { texto: 'Use pelo nome, de qualquer pasta', comando: 'confere nginx cron', combina: /^confere\s+\S+/ },
  ],
})

export const aulaShellScript: Aula = {
  id: 'shell-script',
  numero: 1,
  titulo: 'Shell script',
  resumo: 'Transformar a sequência de comandos que você digita toda semana num programa.',
  aprende: ['shebang e permissão de execução', 'variáveis, argumentos e aspas', 'if, test e códigos de saída', 'for, while e funções', 'set -euo pipefail', 'depurar com bash -x'],
  minutos: 14,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4M9 12l2 2-2 2M13 16h3" /></svg>
  ),
  antes: ['pipes', 'permissoes'],
  secoes: [
    { id: 'anatomia', titulo: 'Anatomia de um script', conteudo: (<><p>Um script é um arquivo de texto com comandos, um por linha, que o bash executa em ordem. Clique nas partes deste:</p><Anatomia /></>) },
    {
      id: 'sintaxe', titulo: 'O essencial da sintaxe',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>NOME=valor</code> · <code>"$NOME"</code></td><td>criar e usar uma variável (sem espaço no =)</td></tr>
            <tr><td><code>$1 $2 … · "$@" · $# · $0</code></td><td>argumentos, todos eles, quantos são, nome do script</td></tr>
            <tr><td><code>$(comando)</code></td><td>a saída de um comando, para guardar numa variável</td></tr>
            <tr><td><code>[ -f arq ]  [ -d dir ]  [ -z "$x" ]</code></td><td>existe arquivo, existe pasta, texto vazio</td></tr>
            <tr><td><code>[ "$a" = "$b" ]  [ "$n" -gt 5 ]</code></td><td>comparar texto; comparar números (-eq -ne -lt -gt)</td></tr>
            <tr><td><code>if cmd; then … elif … else … fi</code></td><td>o if testa o código de saída do comando</td></tr>
            <tr><td><code>for x in lista; do … done</code></td><td>repetir para cada item</td></tr>
            <tr><td><code>while read -r linha; do … done &lt; arq</code></td><td>ler um arquivo linha por linha</td></tr>
            <tr><td><code>nome() {'{'} … {'}'}</code></td><td>função; dentro dela, $1 é o argumento da função</td></tr>
            <tr><td><code>exit 0</code> · <code>exit 1</code></td><td>terminar dizendo se deu certo (0) ou não (outro número)</td></tr>
          </tbody>
        </table>
      ),
    },
    { id: 'aspas', titulo: 'Aspas: o erro mais comum', conteudo: (<><p>Escolha o valor da variável e compare:</p><Aspas /></>) },
    { id: 'freios', titulo: 'set -euo pipefail', conteudo: (<><p>Dois scripts de limpeza que parecem inofensivos. Veja o que cada freio evita:</p><Freios /></>) },
  ],
  pratica,
  diferencas: [
    ['/bin/sh', 'dash (mais simples que o bash)', 'bash'],
    ['Consequência', 'script com recursos do bash e #!/bin/sh quebra', 'o mesmo script funciona, e só quebra quando for para um Debian'],
    ['Onde instalar scripts próprios', '/usr/local/bin (já no PATH)', '/usr/local/bin (já no PATH)'],
    ['Verificador de scripts', 'apt install shellcheck', 'dnf install ShellCheck (EPEL)'],
  ],
  investigacoes: [
    {
      titulo: 'O script funciona no Rocky e não no Debian',
      sintoma: 'O script de limpeza roda há anos nos servidores Rocky. Copiamos para o Debian novo e ele dá erro logo no começo.',
      quem: 'Bruno, infraestrutura',
      etapas: [
        {
          pergunta: 'Qual o erro?',
          opcoes: [
            { cmd: './limpa.sh', saida: './limpa.sh: 5: [[: not found\n./limpa.sh: 9: Syntax error: "(" unexpected', nota: 'Erros sem o "line": quem está rodando não é o bash. [[ ]] e arrays são do bash.', certa: true },
            { cmd: 'ls -l limpa.sh', saida: '-rwxr-xr-x 1 bruno bruno 812 Dec 12 09:10 limpa.sh', nota: 'Permissão de execução ok.' },
          ],
        },
        {
          pergunta: 'Que interpretador o script pede?',
          opcoes: [
            { cmd: 'head -1 limpa.sh', saida: '#!/bin/sh', nota: 'Ele pede /bin/sh. No Rocky, /bin/sh é o bash; no Debian, é o dash.', certa: true },
          ],
        },
        {
          pergunta: 'Confirmando',
          opcoes: [
            { cmd: 'ls -l /bin/sh', saida: 'lrwxrwxrwx 1 root root 4 Jan 10  2025 /bin/sh -> dash', nota: 'O script sempre usou recursos do bash, mas nunca declarou isso.', certa: true },
          ],
        },
      ],
      causa: 'O script usa recursos do bash ([[ ]], arrays) mas tem #!/bin/sh. No Rocky isso passa porque /bin/sh é o bash; no Debian, /bin/sh é o dash.',
      solucao: ["sed -i '1s|.*|#!/bin/bash|' limpa.sh", 'shellcheck limpa.sh   # aponta esse e outros problemas'],
    },
  ],
  cola: [
    ['#!/bin/bash  +  set -euo pipefail', 'começo de todo script'],
    ['chmod +x script.sh  ·  ./script.sh', 'tornar executável e rodar'],
    ['bash -x script.sh', 'rodar mostrando cada comando'],
    ['bash -n script.sh', 'só conferir a sintaxe'],
    ['echo $?', 'código de saída do último comando'],
    ['"$var"  ·  "$@"', 'sempre com aspas'],
    ['shellcheck script.sh', 'achar erros comuns antes de rodar'],
  ],
  quiz: [
    { texto: 'Você rodou ./backup.sh e veio "Permission denied". O que falta?', opcoes: ['sudo', 'chmod +x backup.sh', 'A shebang', 'Rodar com sh'], certa: 1, explica: 'Para rodar pelo caminho, o arquivo precisa ter permissão de execução.' },
    { texto: 'ARQ="nota fiscal.pdf". O que faz rm $ARQ?', opcoes: ['Apaga "nota fiscal.pdf"', 'Tenta apagar "nota" e "fiscal.pdf"', 'Dá erro de sintaxe', 'Nada'], certa: 1, explica: 'Sem aspas, o valor é quebrado nos espaços.' },
    { texto: 'Com set -e, o que acontece quando um comando falha?', opcoes: ['Ele é repetido', 'O script para ali', 'Ele é ignorado', 'O script pede confirmação'], certa: 1, explica: 'O script termina com o código de erro, em vez de seguir no escuro.' },
    { texto: 'Num if, o que conta como verdadeiro?', opcoes: ['Saída com texto', 'Código de saída 0', 'Código de saída 1', 'Qualquer saída'], certa: 1, explica: '0 é sucesso. É por isso que "if grep -q erro log" funciona.' },
  ],
}
