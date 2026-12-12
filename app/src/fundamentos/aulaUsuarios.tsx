import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaContas } from './praticaShell'
import type { Aula } from './tipos'

// ---------- os três arquivos ----------

const ARQUIVOS = {
  passwd: {
    caminho: '/etc/passwd',
    quem: 'qualquer um pode ler (644)',
    campos: [
      { txt: 'ana', texto: 'O login: o nome que a pessoa digita para entrar.' },
      { txt: 'x', texto: 'Antigamente a senha ficava aqui, e o arquivo é legível por todos. Hoje o x diz: a senha (o hash dela) está no /etc/shadow.' },
      { txt: '1001', texto: 'O UID, o número do usuário. É o número que o sistema guarda nos arquivos, não o nome. Pessoas começam em 1000; abaixo disso são contas do sistema. O root é 0.' },
      { txt: '1001', texto: 'O GID do grupo primário: o grupo que os arquivos novos dessa pessoa recebem. Quase sempre um grupo com o mesmo nome dela.' },
      { txt: 'Ana Lima', texto: 'Comentário (o campo GECOS): normalmente o nome completo. É o que aparece em alguns programas.' },
      { txt: '/home/ana', texto: 'A pasta pessoal. É para onde a pessoa vai ao entrar e o que o ~ representa.' },
      { txt: '/bin/bash', texto: 'O shell de login. Contas de serviço usam /usr/sbin/nologin: existem, são donas de arquivos, mas ninguém entra com elas.' },
    ],
  },
  shadow: {
    caminho: '/etc/shadow',
    quem: 'só o root e o grupo shadow (640)',
    campos: [
      { txt: 'ana', texto: 'O mesmo login do /etc/passwd.' },
      { txt: '$y$j9T$Qm1…', texto: 'O hash da senha, nunca a senha. Começando com ! a conta está travada (passwd -l). Um * é conta que nunca teve senha.' },
      { txt: '20433', texto: 'Dia da última troca de senha, contado em dias desde 1/1/1970.' },
      { txt: '0', texto: 'Mínimo de dias entre trocas.' },
      { txt: '90', texto: 'Máximo de dias que a senha vale. Depois disso, o login obriga a trocar. 99999 é "nunca expira".' },
      { txt: '7', texto: 'Quantos dias antes do vencimento o sistema começa a avisar.' },
      { txt: '::', texto: 'Campos de inatividade e de data de expiração da conta (chage -E). Vazios: não expira.' },
    ],
  },
  group: {
    caminho: '/etc/group',
    quem: 'qualquer um pode ler (644)',
    campos: [
      { txt: 'dev', texto: 'O nome do grupo.' },
      { txt: 'x', texto: 'Senha de grupo: quase nunca usada.' },
      { txt: '1050', texto: 'O GID, o número do grupo.' },
      { txt: 'ana,bruno', texto: 'Os membros que têm este grupo como secundário. Quem tem o grupo como primário não aparece aqui: está no 4º campo do /etc/passwd.' },
    ],
  },
}

function TresArquivos() {
  const [arq, setArq] = useState<keyof typeof ARQUIVOS>('passwd')
  const [i, setI] = useState(2)
  const a = ARQUIVOS[arq]
  const campo = a.campos[Math.min(i, a.campos.length - 1)]
  return (
    <div className="vis vis-anatomia tres-arquivos">
      <div className="cam-exemplos">
        {(Object.keys(ARQUIVOS) as (keyof typeof ARQUIVOS)[]).map((k) => <button key={k} className={arq === k ? 'ativo' : ''} onClick={() => { setArq(k); setI(1) }}>{ARQUIVOS[k].caminho}</button>)}
        <span className="ta-quem">{a.quem}</span>
      </div>
      <div className="anatomia-cmd ta-linha">
        {a.campos.map((c, k) => (
          <span key={k} className="ta-campo">
            {k > 0 && <i>:</i>}
            <button className={Math.min(i, a.campos.length - 1) === k ? 'ativa' : ''} onClick={() => setI(k)} onMouseEnter={() => setI(k)}>{c.txt}</button>
          </span>
        ))}
      </div>
      <p className="anatomia-texto">{campo.texto}</p>
      <p className="vis-nota">Cada linha é uma conta, com os campos separados por dois-pontos. Você quase nunca edita esses arquivos na mão: os comandos useradd, usermod e passwd fazem isso por você.</p>
    </div>
  )
}

// ---------- o -G que apaga ----------

const INICIAIS = ['bruno', 'sudo', 'dev']

function GrupoQueApaga() {
  const [grupos, setGrupos] = useState(INICIAIS)
  const [ultimo, setUltimo] = useState<{ cmd: string; tirou: string[]; pos: string[] }>()
  const rodar = (cmd: string, anexar: boolean) => {
    const novos = anexar ? [...new Set([...grupos, 'docker'])] : ['bruno', 'docker']
    setUltimo({ cmd, tirou: grupos.filter((g) => !novos.includes(g)), pos: novos })
    setGrupos(novos)
  }
  return (
    <div className="vis grupo-apaga">
      <div className="ga-cartao">
        <div className="rotulo">groups bruno</div>
        <div className="ga-chips">
          {[...new Set([...INICIAIS, 'docker', ...grupos])].map((g) => {
            const tem = grupos.includes(g)
            const saiu = ultimo?.tirou.includes(g)
            return <span key={g} className={`ga-chip ${tem ? 'tem' : ''} ${saiu ? 'saiu' : ''} ${g === 'bruno' ? 'prim' : ''}`}>{g}{g === 'bruno' && <small>primário</small>}</span>
          })}
        </div>
      </div>
      <div className="ga-acoes">
        <button className="lx-acao" onClick={() => rodar('sudo usermod -aG docker bruno', true)}><code>sudo usermod -aG docker bruno</code></button>
        <button className="lx-acao" onClick={() => rodar('sudo usermod -G docker bruno', false)}><code>sudo usermod -G docker bruno</code></button>
        <button className="botao pequeno fantasma" onClick={() => { setGrupos(INICIAIS); setUltimo(undefined) }}>Recomeçar</button>
      </div>
      {ultimo && (
        <p className={`lab-evento ${ultimo.tirou.length ? 'ruim' : ''}`}>
          {ultimo.tirou.length
            ? <>Sem o <code>-a</code>, o <code>-G</code> <b>substitui</b> a lista: o Bruno entrou no docker e saiu de {ultimo.tirou.map((g, k) => <span key={g}>{k ? ' e ' : ''}<code>{g}</code></span>)}. Perdeu o sudo sem ninguém perceber.</>
            : <>Com <code>-a</code> (append), o grupo é acrescentado e os outros ficam. É quase sempre isso que você quer.</>}
        </p>
      )}
      <p className="vis-nota">O grupo primário (bruno) não muda com -G. E a pessoa só "sente" o grupo novo na próxima vez que entrar: quem já está logado continua com os grupos antigos até sair e entrar de novo.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaContas({
  abertura: 'A Ana começou hoje no time de desenvolvimento. Crie a conta dela do jeito certo. Você é a marina, do grupo sudo.',
  host: 'app-01',
  grupos: { dev: 1050, docker: 998 },
  usuarios: { bruno: { grupos: ['dev'], nome: 'Bruno Reis' }, estagiario: { nome: 'conta antiga' } },
  tarefas: [
    { texto: 'Veja quem você é e seus grupos', comando: 'id', combina: /^(id|groups)\b/ },
    { texto: 'Crie a conta da ana, com home, bash e no grupo dev', comando: 'sudo useradd -m -s /bin/bash -G dev ana', combina: /^sudo\s+(useradd|adduser)\b.*ana/ },
    { texto: 'Confira a linha dela no /etc/passwd', comando: 'getent passwd ana', combina: /^(getent\s+passwd\s+ana|grep\s+ana\s+\/etc\/passwd)/ },
    { texto: 'Coloque a ana também no grupo docker, sem tirar dos outros', comando: 'sudo usermod -aG docker ana', combina: /^sudo\s+usermod\s+(-aG|-a\s+-G|-Ga)\s+docker\s+ana/ },
    { texto: 'Defina uma senha para ela', comando: 'sudo passwd ana', combina: /^sudo\s+passwd\s+ana$/ },
    { texto: 'Trave a conta do estagiário, que saiu', comando: 'sudo usermod -L estagiario', combina: /^sudo\s+(usermod\s+-L|passwd\s+-l)\s+estagiario/ },
    { texto: 'Confira os grupos da ana', comando: 'groups ana', combina: /^(groups|id)\s+ana/ },
  ],
})

export const aulaUsuarios: Aula = {
  id: 'usuarios',
  numero: 1,
  titulo: 'Usuários e grupos',
  resumo: 'Criar, organizar e travar contas, e entender os três arquivos onde elas moram.',
  aprende: ['/etc/passwd, /etc/shadow e /etc/group', 'UID, GID e contas de sistema', 'useradd, usermod e userdel', 'grupo primário e secundários', 'passwd, travar e expirar'],
  minutos: 11,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><circle cx="17" cy="9" r="2.4" /><path d="M16 14.2c2.4.1 4 1.6 4.5 4.3" /></svg>
  ),
  antes: ['arquivos'],
  secoes: [
    { id: 'arquivos', titulo: 'Onde as contas moram', conteudo: (<><p>Para o Linux, uma pessoa é um número (o UID) e um conjunto de grupos. Tudo isso fica em três arquivos de texto. Clique nos campos de cada um:</p><TresArquivos /></>) },
    {
      id: 'quem', titulo: 'Pessoa ou sistema?',
      conteudo: (
        <>
          <p>Um servidor tem dezenas de contas, e a maioria não é de gente: cada serviço roda com seu próprio usuário, para que uma falha nele não tenha acesso ao resto. Olhe a linha e decida:</p>
          <Classificar
            instrucao="Que tipo de conta é?"
            grupos={[
              { id: 'pessoa', nome: 'pessoa', cor: '#5FC48A' },
              { id: 'sistema', nome: 'serviço do sistema', cor: '#7DA3C8' },
              { id: 'root', nome: 'root', cor: '#F0453A' },
            ]}
            itens={[
              { texto: 'ana:x:1001:1001:Ana Lima:/home/ana:/bin/bash', grupo: 'pessoa', explica: 'UID a partir de 1000, home em /home e um shell de verdade.' },
              { texto: 'www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin', grupo: 'sistema', explica: 'O usuário do nginx e do Apache no Debian. UID baixo e nologin: ninguém entra com ela.' },
              { texto: 'root:x:0:0:root:/root:/bin/bash', grupo: 'root', explica: 'UID 0 é o root, seja qual for o nome. Qualquer conta com UID 0 tem poder total.' },
              { texto: 'postgres:x:113:121::/var/lib/postgresql:/bin/bash', grupo: 'sistema', explica: 'Conta de serviço com shell, para o administrador poder usar sudo -u postgres psql. UID abaixo de 1000.' },
              { texto: 'bruno:x:1002:1002::/home/bruno:/bin/bash', grupo: 'pessoa', explica: 'Uma pessoa, sem nome completo preenchido.' },
            ]}
          />
        </>
      ),
    },
    {
      id: 'comandos', titulo: 'Criar, mudar e remover',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>sudo useradd -m -s /bin/bash ana</code></td><td>cria a conta, com a pasta pessoal (-m) e o bash como shell</td></tr>
            <tr><td><code>sudo adduser ana</code></td><td>no Debian: um assistente que já cria a home e pergunta a senha</td></tr>
            <tr><td><code>sudo passwd ana</code></td><td>define ou troca a senha dela</td></tr>
            <tr><td><code>sudo usermod -aG dev ana</code></td><td>acrescenta a ana ao grupo dev</td></tr>
            <tr><td><code>sudo usermod -L ana</code> · <code>-U</code></td><td>trava e destrava a senha (a conta continua existindo)</td></tr>
            <tr><td><code>sudo chage -M 90 ana</code></td><td>a senha passa a vencer a cada 90 dias</td></tr>
            <tr><td><code>sudo userdel -r ana</code></td><td>remove a conta e a pasta pessoal. Os arquivos dela em outros lugares ficam com o UID sem dono</td></tr>
          </tbody>
        </table>
      ),
    },
    { id: 'apaga', titulo: 'O -G que apaga', conteudo: (<><p>O erro mais comum com grupos tem uma letra só. Coloque o Bruno no grupo docker dos dois jeitos e compare:</p><GrupoQueApaga /></>) },
  ],
  pratica,
  diferencas: [
    ['Grupo de quem pode usar sudo', 'sudo', 'wheel'],
    ['useradd cria a pasta pessoal?', 'não: precisa do -m (ou use adduser)', 'sim, por padrão'],
    ['Shell padrão do useradd', '/bin/sh (passe -s /bin/bash)', '/bin/bash'],
    ['Assistente amigável', 'adduser (pergunta tudo)', 'adduser é só outro nome do useradd'],
    ['Usuário do servidor web', 'www-data (UID 33)', 'apache ou nginx'],
    ['Permissão da pasta pessoal nova', '755 (outros podem listar)', '700 (só a pessoa)'],
  ],
  investigacoes: [
    {
      titulo: 'O Bruno perdeu o sudo',
      sintoma: 'Desde ontem não consigo usar sudo. Aparece "bruno is not in the sudoers file". Ontem eu ainda conseguia.',
      quem: 'Bruno, desenvolvimento',
      etapas: [
        {
          pergunta: 'Primeiro: em que grupos ele está?',
          opcoes: [
            { cmd: 'groups bruno', saida: 'bruno : bruno docker', nota: 'Ele não está mais no grupo sudo, nem no dev. Só no docker.', certa: true },
            { cmd: 'sudo cat /etc/sudoers', saida: '…\n%sudo\tALL=(ALL:ALL) ALL\n…', nota: 'O sudoers está normal: quem está no grupo sudo pode tudo. O problema é o Bruno não estar mais nele.' },
          ],
        },
        {
          pergunta: 'O que aconteceu ontem? O histórico de quem administra ajuda.',
          opcoes: [
            { cmd: "sudo grep usermod /var/log/auth.log", saida: 'Dec 10 17:42:10 app-01 sudo:   marina : TTY=pts/2 ; PWD=/home/marina ; USER=root ; COMMAND=/usr/sbin/usermod -G docker bruno\nDec 10 17:42:10 app-01 usermod[8812]: change user \'bruno\' groups', nota: 'Aí está: usermod -G sem o -a. O -G substituiu a lista de grupos inteira pelo docker.', certa: true },
          ],
        },
        {
          pergunta: 'Como devolver os grupos dele?',
          opcoes: [
            { cmd: 'sudo usermod -aG sudo,dev bruno', saida: '', nota: 'Com -a, acrescenta sem tirar o docker. Ele precisa sair e entrar de novo para os grupos valerem na sessão.', certa: true },
            { cmd: 'sudo usermod -G sudo,dev bruno', saida: '', nota: 'De novo sem -a: agora ele sairia do docker. Teria que listar todos: -G sudo,dev,docker.' },
          ],
        },
      ],
      causa: 'Um usermod -G sem o -a trocou a lista de grupos do Bruno em vez de acrescentar. Ele saiu do sudo e do dev.',
      solucao: ['sudo usermod -aG sudo,dev bruno', 'groups bruno   # conferir', 'o Bruno sai e entra de novo (ou usa newgrp) para a sessão pegar os grupos'],
    },
  ],
  cola: [
    ['id  ·  groups', 'quem sou eu e em que grupos estou'],
    ['getent passwd ana', 'a linha da conta (funciona também com LDAP)'],
    ['sudo useradd -m -s /bin/bash -G dev ana', 'criar conta completa'],
    ['sudo passwd ana', 'definir a senha'],
    ['sudo usermod -aG grupo ana', 'acrescentar grupo (nunca esqueça o -a)'],
    ['sudo usermod -L ana  ·  -U', 'travar e destravar'],
    ['sudo chage -l ana', 'ver vencimento da senha'],
    ['sudo userdel -r ana', 'remover conta e home'],
  ],
  quiz: [
    { texto: 'No /etc/passwd, o que o "x" no segundo campo quer dizer?', opcoes: ['A conta está travada', 'O hash da senha está no /etc/shadow', 'A conta não tem senha', 'É um usuário do sistema'], certa: 1, explica: 'O /etc/passwd é legível por todos; os hashes ficam no /etc/shadow, que só o root lê.' },
    { texto: 'O que faz sudo usermod -G docker ana?', opcoes: ['Acrescenta o docker aos grupos dela', 'Deixa a ana só com o docker como grupo secundário', 'Troca o grupo primário', 'Cria o grupo docker'], certa: 1, explica: 'Sem -a, a lista é substituída. Para acrescentar: usermod -aG docker ana.' },
    { texto: 'Para o sistema, quem é o root?', opcoes: ['Quem se chama root', 'Quem está no grupo sudo', 'A conta com UID 0', 'O primeiro usuário criado'], certa: 2, explica: 'O que vale é o número. Qualquer conta com UID 0 tem poder total.' },
    { texto: 'Você adicionou a Ana ao grupo dev, mas ela ainda não consegue abrir a pasta do grupo. O mais provável:', opcoes: ['O comando não funcionou', 'Ela precisa sair e entrar de novo', 'Falta reiniciar o servidor', 'Grupos só valem para o root'], certa: 1, explica: 'Os grupos de uma sessão são definidos no login. Uma sessão nova pega o grupo.' },
  ],
}
