import { useState } from 'react'
import { ShellContas } from './contas'
import { Classificar } from './Interativos'
import { praticaContas } from './praticaShell'
import type { Aula } from './tipos'

// ---------- anatomia de uma regra ----------

const REGRA = [
  { txt: 'rafael', texto: 'Quem: um usuário. Com % na frente, um grupo inteiro: %sudo, %wheel, %dev.' },
  { txt: 'ALL', texto: 'Em que máquina a regra vale. Quase sempre ALL: o mesmo arquivo serve para todos os servidores.' },
  { txt: '=(root)', texto: 'Como quem ele pode rodar. (root) só como root; (ALL) como qualquer usuário; (ALL:ALL) qualquer usuário e qualquer grupo.' },
  { txt: '/usr/bin/systemctl restart nginx', texto: 'O quê: o comando, com o caminho completo. Só esse comando com esses argumentos. ALL seria qualquer comando. Para vários, separe com vírgula.' },
]

function Regra() {
  const [i, setI] = useState(3)
  return (
    <div className="vis vis-anatomia">
      <div className="anatomia-cmd">{REGRA.map((p, k) => <button key={k} className={i === k ? 'ativa' : ''} onClick={() => setI(k)} onMouseEnter={() => setI(k)}>{p.txt}</button>)}</div>
      <p className="anatomia-texto">{REGRA[i].texto}</p>
      <p className="vis-nota">A linha padrão de quem administra é <code>%sudo ALL=(ALL:ALL) ALL</code> no Debian e <code>%wheel ALL=(ALL) ALL</code> no Rocky: quem está no grupo pode tudo.</p>
    </div>
  )
}

// ---------- quem consegue? ----------

const PESSOAS = [
  { id: 'marina', nome: 'marina', papel: 'administra, está no grupo sudo' },
  { id: 'rafael', nome: 'rafael', papel: 'estagiário, com uma regra só dele' },
  { id: 'bruno', nome: 'bruno', papel: 'desenvolvedor, sem regra nenhuma' },
]
const COMANDOS = ['sudo systemctl restart nginx', 'sudo cat /etc/shadow', 'sudo -l', 'sudo -i']

function QuemConsegue() {
  const [pessoa, setPessoa] = useState('rafael')
  const [cmd, setCmd] = useState(COMANDOS[0])
  const sh = new ShellContas({
    host: 'web-01',
    usuario: pessoa,
    usuarios: { rafael: {}, bruno: { grupos: ['dev'] } },
    grupos: { dev: 1050 },
    sudoersD: { estagio: 'rafael  ALL=(root) /usr/bin/systemctl restart nginx\n' },
  })
  const prompt = sh.prompt()
  const saida = sh.rodar(cmd).trimEnd()
  const depois = sh.prompt()
  const log = sh.ler('/var/log/auth.log')!.trim().split('\n').filter(Boolean).pop() ?? ''
  const negado = /not in the sudoers|not allowed|may not run/.test(saida)
  return (
    <div className="vis quem-consegue">
      <div className="qc-grade">
        <div>
          <div className="rotulo">quem digita</div>
          <div className="qc-pessoas">
            {PESSOAS.map((p) => (
              <button key={p.id} className={pessoa === p.id ? 'ativo' : ''} onClick={() => setPessoa(p.id)}>
                <b>{p.nome}</b><span>{p.papel}</span>
              </button>
            ))}
          </div>
          <div className="rotulo" style={{ marginTop: 14 }}>o comando</div>
          <div className="cam-exemplos">{COMANDOS.map((c) => <button key={c} className={cmd === c ? 'ativo' : ''} onClick={() => setCmd(c)}>{c}</button>)}</div>
        </div>
        <div>
          <pre className="tela-mini">{`${prompt}${cmd}\n${saida ? saida + '\n' : ''}${depois}`}</pre>
          <div className={`qc-veredito ${negado ? 'nao' : 'sim'}`}>{negado ? '✕ negado' : '✓ permitido'}</div>
          <div className="rotulo" style={{ marginTop: 12 }}>a linha que ficou em /var/log/auth.log</div>
          <pre className="tela-mini qc-log">{log || '(nada: sudo -l só consulta)'}</pre>
        </div>
      </div>
      <p className="vis-nota">Repare que até a tentativa negada fica registrada. O sudo pede a senha da própria pessoa, não a do root, e lembra dela por 15 minutos.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaContas({
  abertura: 'O Rafael precisa reiniciar o nginx quando o deploy terminar, e só isso. Dê esse poder a ele, sem colocar no grupo sudo.',
  host: 'web-01',
  usuarios: { rafael: { nome: 'Rafael Dias' } },
  tarefas: [
    { texto: 'Veja o que você pode fazer com sudo', comando: 'sudo -l', combina: /^sudo\s+-l$/ },
    { texto: 'Escreva a regra num arquivo em /etc/sudoers.d', comando: "echo 'rafael ALL=(root) /usr/bin/systemctl restart nginx' | sudo tee /etc/sudoers.d/rafael", combina: /sudo\s+tee\s+(-a\s+)?\/etc\/sudoers\.d\/\w+/ },
    { texto: 'Deixe o arquivo com a permissão que o sudo exige', comando: 'sudo chmod 440 /etc/sudoers.d/rafael', combina: /^sudo\s+chmod\s+(0?440|u=r,g=r,o=)\s+\/etc\/sudoers\.d\// },
    { texto: 'Confira a sintaxe antes de sair', comando: 'sudo visudo -cf /etc/sudoers.d/rafael', combina: /^sudo\s+visudo\s+-c/ },
    { texto: 'Vire o Rafael e veja o que ele pode', comando: 'su - rafael', combina: /^su\s+(-\s+)?rafael/ },
    { texto: 'Como Rafael, tente reiniciar o nginx', comando: 'sudo systemctl restart nginx', combina: /^sudo\s+systemctl\s+restart\s+nginx$/ },
    { texto: 'Como Rafael, tente algo que não foi liberado', comando: 'sudo cat /etc/shadow', combina: /^sudo\s+(?!systemctl restart nginx)\S+/ },
  ],
})

export const aulaSudo: Aula = {
  id: 'sudo',
  numero: 2,
  titulo: 'sudo e root',
  resumo: 'Poder de administrador com rastro e com limite: quem pode o quê, e onde fica o registro.',
  aprende: ['root x usuário comum', 'o arquivo sudoers e o /etc/sudoers.d', 'visudo: editar sem quebrar', 'dar um comando só a alguém', 'o registro de cada sudo'],
  minutos: 10,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z" /><path d="M9.5 12.5 11 14l3.5-3.5" /></svg>
  ),
  antes: ['usuarios'],
  secoes: [
    {
      id: 'porque', titulo: 'Por que não entrar como root',
      conteudo: (
        <>
          <p>O root pode tudo, sem perguntar: apagar o sistema, ler qualquer senha, desligar a máquina. Trabalhar logado como root é ter essa arma destravada o tempo todo. O <code>sudo</code> resolve três problemas de uma vez:</p>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><b>Você só vira root quando precisa</b></td><td>o resto do tempo, um erro de digitação não destrói nada</td></tr>
              <tr><td><b>Cada pessoa usa a própria senha</b></td><td>ninguém precisa saber a senha do root, e quem sai da empresa perde o acesso junto com a conta</td></tr>
              <tr><td><b>Tudo fica registrado</b></td><td>quem rodou o quê, quando e em que pasta, em /var/log/auth.log ou /var/log/secure</td></tr>
              <tr><td><b>Dá para dar só um pedaço</b></td><td>o estagiário pode reiniciar o nginx sem poder ler o /etc/shadow</td></tr>
            </tbody>
          </table>
        </>
      ),
    },
    { id: 'regra', titulo: 'Lendo uma regra', conteudo: (<><p>O arquivo <code>/etc/sudoers</code> é uma lista de regras: quem pode rodar o quê, como quem. Passe pelas partes:</p><Regra /></>) },
    { id: 'quem', titulo: 'Quem consegue?', conteudo: (<><p>Três pessoas, quatro comandos, um sudoers de verdade. Teste as combinações e veja a resposta e o registro:</p><QuemConsegue /></>) },
    {
      id: 'jeitos', titulo: 'sudo, su e companhia',
      conteudo: (
        <>
          <p>Há vários jeitos de "virar" outra pessoa. Para cada situação, o certo:</p>
          <Classificar
            instrucao="Escolha o comando."
            grupos={[
              { id: 'sudo', nome: 'sudo comando', cor: '#FF6B1A' },
              { id: 'sudoi', nome: 'sudo -i', cor: '#F2C14E' },
              { id: 'sudou', nome: 'sudo -u usuário', cor: '#7DA3C8' },
              { id: 'visudo', nome: 'visudo', cor: '#5FC48A' },
            ]}
            itens={[
              { texto: 'Reiniciar um serviço uma vez', grupo: 'sudo', explica: 'O caso normal: um comando, como root, registrado.' },
              { texto: 'Fazer uma manutenção longa, com dezenas de comandos de root', grupo: 'sudoi', explica: 'Abre um shell de root (o prompt vira #). Saia com exit assim que terminar.' },
              { texto: 'Rodar o psql como o usuário postgres', grupo: 'sudou', explica: 'sudo -u postgres psql: roda como outro usuário, não como root.' },
              { texto: 'Mudar quem pode usar sudo', grupo: 'visudo', explica: 'O visudo confere a sintaxe antes de salvar. Um erro no sudoers tira o sudo de todo mundo.' },
              { texto: 'Mexer num arquivo do www-data sem virar root', grupo: 'sudou', explica: 'sudo -u www-data touch /var/www/x: o arquivo já nasce com o dono certo.' },
            ]}
          />
          <p className="vis-nota">E o <code>su -</code>? Ele pede a senha <b>do usuário de destino</b>. Para virar root, precisa da senha do root, que no Debian e Ubuntu costuma nem existir. É por isso que lá o caminho é o sudo.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Grupo com sudo total', '%sudo ALL=(ALL:ALL) ALL', '%wheel ALL=(ALL) ALL'],
    ['Senha do root', 'sem senha, travada (se criou um usuário na instalação)', 'definida na instalação'],
    ['Registro do sudo', '/var/log/auth.log', '/var/log/secure'],
    ['Mensagem de quem não tem sudo', 'is not in the sudoers file', '… This incident will be reported.'],
    ['Editor que o visudo abre', 'nano', 'vi'],
  ],
  investigacoes: [
    {
      titulo: 'Ninguém mais consegue usar sudo',
      sintoma: 'Editei o /etc/sudoers com o nano para dar acesso ao Rafael e agora o sudo não funciona para ninguém, nem para mim.',
      quem: 'Marina, administração',
      etapas: [
        {
          pergunta: 'O que o sudo diz?',
          opcoes: [
            { cmd: 'sudo whoami', saida: 'sudo: parse error in /etc/sudoers near line 23\nsudo: no valid sudoers sources found, quitting', nota: 'Um erro de sintaxe na linha 23. Como o sudo não confia num arquivo quebrado, ele se recusa a funcionar para todos.', certa: true },
          ],
        },
        {
          pergunta: 'Sem sudo, como virar root para consertar?',
          opcoes: [
            { cmd: 'pkexec visudo', saida: '==== AUTHENTICATING FOR org.freedesktop.policykit.exec ====\nAuthentication is needed to run `/usr/sbin/visudo\' as the super user\nPassword:', nota: 'No Ubuntu, o pkexec usa outro mecanismo (polkit) e não depende do sudoers. Com a sua senha, abre o visudo como root.', certa: true },
            { cmd: 'su -', saida: 'Password:\nsu: Authentication failure', nota: 'No Debian e Ubuntu o root não tem senha. No Rocky, onde tem, o su - resolveria.' },
            { cmd: 'sudo nano /etc/sudoers', saida: 'sudo: parse error in /etc/sudoers near line 23', nota: 'O sudo continua quebrado.' },
          ],
        },
        {
          pergunta: 'O visudo mostra a linha 23. O que está errado nela?',
          opcoes: [
            { cmd: 'sed -n 23p /etc/sudoers', saida: 'rafael ALL=(root) systemctl restart nginx,', nota: 'Dois erros: o comando precisa do caminho completo (/usr/bin/systemctl) e há uma vírgula sobrando no fim.', certa: true },
          ],
        },
      ],
      causa: 'O /etc/sudoers foi editado direto, sem o visudo, e uma linha com erro de sintaxe derrubou o sudo de todo mundo.',
      solucao: ['pkexec visudo   # ou, no Rocky, su - e visudo', 'corrigir: rafael ALL=(root) /usr/bin/systemctl restart nginx', 'daqui em diante: regras em /etc/sudoers.d/ e sempre visudo -cf para conferir'],
    },
  ],
  cola: [
    ['sudo comando', 'rodar um comando como root'],
    ['sudo -l', 'o que eu posso rodar'],
    ['sudo -i  ·  exit', 'shell de root, e sair dele'],
    ['sudo -u postgres psql', 'rodar como outro usuário'],
    ['sudo visudo', 'editar o sudoers conferindo a sintaxe'],
    ["echo 'regra' | sudo tee /etc/sudoers.d/nome", 'regra num arquivo separado'],
    ['sudo visudo -cf /etc/sudoers.d/nome', 'conferir um arquivo'],
    ['sudo grep sudo /var/log/auth.log', 'quem usou sudo (no Rocky: /var/log/secure)'],
  ],
  quiz: [
    { texto: 'Quando o sudo pede senha, é a senha de quem?', opcoes: ['Do root', 'De quem está digitando', 'Do administrador do sistema', 'Do grupo sudo'], certa: 1, explica: 'Cada pessoa usa a própria senha. Por isso ninguém precisa saber a do root.' },
    { texto: 'Por que editar o sudoers com visudo e não com nano direto?', opcoes: ['O nano não abre o arquivo', 'O visudo confere a sintaxe antes de salvar', 'O visudo é mais rápido', 'Não há diferença'], certa: 1, explica: 'Um erro de sintaxe derruba o sudo de todos. O visudo não deixa salvar um arquivo quebrado.' },
    { texto: 'Qual regra deixa o Rafael rodar só "systemctl restart nginx" como root?', opcoes: ['rafael ALL=(ALL) ALL', '%rafael ALL=(root) systemctl', 'rafael ALL=(root) /usr/bin/systemctl restart nginx', 'rafael restart nginx'], certa: 2, explica: 'Usuário, máquina, como quem, e o comando com o caminho completo e os argumentos.' },
    { texto: 'Onde ver quem usou sudo num servidor Rocky?', opcoes: ['/var/log/auth.log', '/var/log/secure', '/etc/sudoers', '~/.bash_history'], certa: 1, explica: 'No Rocky o log de autenticação é /var/log/secure; no Debian, /var/log/auth.log.' },
  ],
}
