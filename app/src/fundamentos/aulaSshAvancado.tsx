import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaRede } from './praticaShell'
import type { Aula } from './tipos'

// ---------- chave x senha ----------

const PASSOS_CHAVE = [
  { quem: 'você', txt: 'ssh deploy@web-01', nota: 'O cliente abre a conexão e diz qual chave pública quer usar.' },
  { quem: 'servidor', txt: 'procura a chave em ~deploy/.ssh/authorized_keys', nota: 'O ssh-copy-id colocou a sua chave pública ali. Se não estiver, o servidor recusa essa chave.' },
  { quem: 'servidor', txt: 'manda um desafio aleatório', nota: 'Algo que só quem tem a chave privada consegue assinar.' },
  { quem: 'você', txt: 'assina com a chave privada (~/.ssh/id_ed25519)', nota: 'A chave privada nunca sai da sua máquina. Só a assinatura viaja.' },
  { quem: 'servidor', txt: 'confere a assinatura com a chave pública → entra', nota: 'Sem senha trafegando e sem senha para adivinhar. Por isso, depois de configurar as chaves, se desliga o login por senha.' },
]

function ComoChave() {
  const [i, setI] = useState(0)
  return (
    <div className="vis como-chave">
      <ol className="ck-passos">
        {PASSOS_CHAVE.map((p, k) => (
          <li key={k} className={`${p.quem === 'você' ? 'cli' : 'srv'} ${k === i ? 'ativo' : ''} ${k < i ? 'feito' : ''}`}>
            <b>{p.quem}</b><span>{p.txt}</span>
          </li>
        ))}
      </ol>
      <p className="lab-evento">{PASSOS_CHAVE[i].nota}</p>
      <div className="lab-eventos"><button className="botao pequeno" onClick={() => setI(0)}>Recomeçar</button><button className="botao pequeno principal" disabled={i === PASSOS_CHAVE.length - 1} onClick={() => setI(i + 1)}>Próximo →</button></div>
    </div>
  )
}

// ---------- montar o ~/.ssh/config ----------

function MontarConfig() {
  const [c, setC] = useState({ alias: 'web', host: '10.0.2.21', user: 'deploy', porta: '2222', chave: '~/.ssh/id_ed25519', pulo: false })
  const muda = (k: keyof typeof c) => (e: React.ChangeEvent<HTMLInputElement>) => setC({ ...c, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const longo = `ssh${c.porta && c.porta !== '22' ? ` -p ${c.porta}` : ''}${c.chave ? ` -i ${c.chave}` : ''}${c.pulo ? ' -J bastiao.acme.cloud' : ''} ${c.user ? c.user + '@' : ''}${c.host}`
  const bloco = [`Host ${c.alias || '?'}`, `    HostName ${c.host}`, c.user && `    User ${c.user}`, c.porta && c.porta !== '22' && `    Port ${c.porta}`, c.chave && `    IdentityFile ${c.chave}`, c.pulo && '    ProxyJump bastiao.acme.cloud'].filter(Boolean).join('\n')
  return (
    <div className="vis montar-config">
      <div className="sc-campos">
        <label>apelido<input value={c.alias} onChange={muda('alias')} /></label>
        <label>endereço<input value={c.host} onChange={muda('host')} /></label>
        <label>usuário<input value={c.user} onChange={muda('user')} /></label>
        <label>porta<input value={c.porta} onChange={muda('porta')} /></label>
        <label>chave<input value={c.chave} onChange={muda('chave')} /></label>
        <label className="sc-check"><input type="checkbox" checked={c.pulo} onChange={muda('pulo')} />passar pelo bastião</label>
      </div>
      <div className="sc-lados">
        <div><small>sem config, toda vez:</small><pre className="tela-mini">$ {longo}</pre></div>
        <div><small>~/.ssh/config</small><pre className="tela-mini">{bloco}</pre><small>e depois, só:</small><pre className="tela-mini">$ ssh {c.alias}{'\n'}$ scp arquivo {c.alias}:/tmp/</pre></div>
      </div>
      <p className="vis-nota">O apelido vale para tudo que usa SSH por baixo: ssh, scp, sftp, rsync e git.</p>
    </div>
  )
}

// ---------- túneis ----------

const TUNEIS = {
  L: { nome: '-L: trazer uma porta de lá para cá', cmd: 'ssh -N -L 5433:db-01:5432 web', nos: ['seu notebook', 'web-01', 'db-01'], portas: ['127.0.0.1:5433', 'ssh :22', ':5432'], nota: 'O banco só aceita conexões de dentro da rede. Você conecta em localhost:5433 e o web-01 repassa para o db-01:5432. É o túnel mais usado no dia a dia.' },
  R: { nome: '-R: levar uma porta daqui para lá', cmd: 'ssh -N -R 8080:localhost:3000 web', nos: ['seu notebook', 'web-01', ''], portas: [':3000', ':8080 (lá)', ''], nota: 'Quem acessar a porta 8080 do web-01 chega na sua aplicação rodando no notebook. Útil para mostrar algo local ou receber um webhook.' },
  D: { nome: '-D: um proxy para tudo', cmd: 'ssh -N -D 1080 bastiao', nos: ['seu navegador', 'bastião', 'qualquer site interno'], portas: ['SOCKS 127.0.0.1:1080', 'ssh :22', ''], nota: 'O navegador configurado com o proxy SOCKS 127.0.0.1:1080 sai pela rede do bastião. Bom para abrir painéis internos sem VPN.' },
}

function Tuneis() {
  const [t, setT] = useState<keyof typeof TUNEIS>('L')
  const x = TUNEIS[t]
  return (
    <div className="vis tuneis">
      <div className="cam-exemplos">{(Object.keys(TUNEIS) as (keyof typeof TUNEIS)[]).map((k) => <button key={k} className={t === k ? 'ativo' : ''} onClick={() => setT(k)}>{TUNEIS[k].nome}</button>)}</div>
      <pre className="tela-mini">$ {x.cmd}</pre>
      <div className={`tu-caminho tu-${t}`}>
        {x.nos.filter(Boolean).map((n, i, arr) => (
          <span key={n} className="tu-par">
            <span className="ro-no">{n}<small>{x.portas[i]}</small></span>
            {i < arr.length - 1 && <span className={`tu-cano ${i === 0 ? 'ssh' : ''}`}>{i === 0 ? 'túnel SSH (criptografado)' : 'rede interna'}</span>}
          </span>
        ))}
      </div>
      <p className="lab-evento">{x.nota}</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaRede({
  abertura: 'Primeiro dia de acesso aos servidores. Você está no seu notebook. O web-01 (10.0.2.21) aceita o usuário deploy, ainda com senha. O banco db-01 (10.0.3.30) só é alcançável de dentro da rede dos servidores.',
  host: 'notebook',
  arquivos: { '/home/marina/relatorio.txt': 'relatório de acessos de dezembro\n' },
  mundo: {
    '10.0.2.21': { nome: 'web-01', ssh: { usuarios: ['deploy'], senha: true }, portas: [22, 80] },
    '10.0.3.30': { nome: 'db-01', interna: true, portas: [5432] },
  },
  tarefas: [
    { texto: 'Tente entrar no web-01 rodando um comando lá', comando: 'ssh deploy@10.0.2.21 hostname', combina: /^ssh\s+deploy@10\.0\.2\.21/ },
    { texto: 'Crie um par de chaves ed25519', comando: 'ssh-keygen -t ed25519', combina: /^ssh-keygen\s+.*-t\s+ed25519/ },
    { texto: 'Instale a chave pública no servidor (usa a senha uma última vez)', comando: 'ssh-copy-id deploy@10.0.2.21', combina: /^ssh-copy-id\s+.*deploy@10\.0\.2\.21/ },
    { texto: 'Entre de novo, agora com a chave', comando: 'ssh deploy@10.0.2.21 hostname', combina: /^ssh\s+(-\S+\s+)*deploy@10\.0\.2\.21\s+\S+/ },
    { texto: 'Crie o apelido web no ~/.ssh/config', comando: "printf 'Host web\\n  HostName 10.0.2.21\\n  User deploy\\n' >> ~/.ssh/config", combina: /Host\s+web.*>>?\s*\S*\.ssh\/config/ },
    { texto: 'Use o apelido', comando: 'ssh web uptime', combina: /^ssh\s+(-\S+\s+)*web(\s|$)/ },
    { texto: 'Copie o relatório para o /tmp do web-01', comando: 'scp relatorio.txt web:/tmp/', combina: /^scp\s+.*relatorio\.txt\s+web:/ },
    { texto: 'Abra um túnel: a porta local 5433 chega no Postgres do db-01', comando: 'ssh -f -N -L 5433:10.0.3.30:5432 web', combina: /^ssh\s+.*-L\s*5433:(10\.0\.3\.30|db-01):5432/ },
    { texto: 'Teste a porta local do túnel', comando: 'nc -zv localhost 5433', combina: /^(nc\s+.*5433|ss\s+-\w*l)/ },
  ],
})

export const aulaSshAvancado: Aula = {
  id: 'ssh-avancado',
  numero: 6,
  titulo: 'SSH a fundo',
  resumo: 'Chaves, atalhos, túneis e cópia de arquivos.',
  aprende: ['como a chave substitui a senha', 'ssh-keygen e ssh-copy-id', 'o ~/.ssh/config', 'scp e ProxyJump', 'túneis com -L, -R e -D', 'endurecer o sshd sem se trancar'],
  minutos: 13,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8M16 7l2 2M14 9l2 2" /></svg>
  ),
  antes: ['configurar-rede'],
  secoes: [
    { id: 'chaves', titulo: 'Chave no lugar da senha', conteudo: (<><p>Uma chave SSH é um par: a <b>privada</b> fica com você, a <b>pública</b> vai para o servidor. Siga um login:</p><ComoChave /><p className="vis-nota">Para não digitar a senha da chave toda hora, o <code>ssh-agent</code> guarda a chave destravada durante a sessão: <code>ssh-add</code> uma vez e pronto.</p></>) },
    { id: 'config', titulo: 'O ~/.ssh/config', conteudo: (<><p>Ninguém decora porta, usuário e IP de cada servidor. Monte um apelido:</p><MontarConfig /></>) },
    { id: 'tuneis', titulo: 'Túneis', conteudo: (<><p>O SSH carrega outras conexões dentro dele. Três jeitos:</p><Tuneis /></>) },
    {
      id: 'sshd', titulo: 'Endurecer o servidor',
      conteudo: (
        <>
          <p>O lado do servidor é o <code>sshd</code>, configurado em <code>/etc/ssh/sshd_config</code> (ou num arquivo em <code>sshd_config.d/</code>). Cada opção abaixo fecha ou abre uma porta:</p>
          <Classificar
            instrucao="Esta linha deixa o servidor mais seguro ou abre uma brecha?"
            grupos={[
              { id: 'fecha', nome: 'mais seguro', cor: '#5FC48A' },
              { id: 'abre', nome: 'abre brecha', cor: '#F0453A' },
            ]}
            itens={[
              { texto: 'PermitRootLogin no', grupo: 'fecha', explica: 'Ninguém entra direto como root; entra como você e usa sudo, que fica registrado.' },
              { texto: 'PasswordAuthentication no', grupo: 'fecha', explica: 'Acaba com a adivinhação de senha. Só depois de confirmar que a sua chave funciona.' },
              { texto: 'PermitEmptyPasswords yes', grupo: 'abre', explica: 'Conta sem senha entrando por SSH. Nunca.' },
              { texto: 'MaxAuthTries 3', grupo: 'fecha', explica: 'Menos tentativas por conexão.' },
              { texto: 'AllowUsers deploy marina', grupo: 'fecha', explica: 'Só esses usuários podem entrar, mesmo que outros existam.' },
              { texto: 'PasswordAuthentication yes num servidor exposto à internet', grupo: 'abre', explica: 'Robôs tentam senhas o dia inteiro em qualquer IP público.' },
            ]}
          />
          <p className="vis-nota alerta">A regra de ouro: rode <code>sudo sshd -t</code> antes de reiniciar, e mantenha a sessão atual aberta enquanto testa uma nova em outro terminal. Um erro de digitação no sshd_config com restart derruba o serviço, e você fica do lado de fora.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Serviço', 'ssh', 'sshd'],
    ['Pacote do servidor', 'openssh-server', 'openssh-server'],
    ['Drop-ins da distro', 'sshd_config.d/ (vazio)', 'sshd_config.d/50-redhat.conf'],
    ['Mudar a porta do sshd', 'só o Port no sshd_config', 'Port + semanage port -a -t ssh_port_t -p tcp 2222 (SELinux) + firewall'],
    ['Root por SSH (padrão)', 'só com chave (prohibit-password)', 'só com chave (prohibit-password)'],
  ],
  investigacoes: [
    {
      titulo: 'Depois de endurecer, ninguém mais entra',
      sintoma: 'O Diego desligou o login por senha no app-02 e reiniciou o sshd. Agora toda conexão nova dá "Connection refused". Por sorte, ele ainda tem uma sessão aberta.',
      quem: 'Diego, plantão',
      etapas: [
        {
          pergunta: 'O sshd está rodando?',
          opcoes: [
            { cmd: 'systemctl status ssh', saida: '× ssh.service - OpenBSD Secure Shell server\n     Active: failed (Result: exit-code)\n\nsshd[2210]: /etc/ssh/sshd_config line 58: unsupported option "nao".', nota: 'O restart falhou e o serviço caiu. A sessão do Diego continua viva porque já estava aberta antes.', certa: true },
            { cmd: 'ping -c 1 app-02', saida: '64 bytes from app-02 (10.0.2.32): icmp_seq=1 ttl=64 time=0.4 ms', nota: 'A máquina está no ar; o problema é o serviço.' },
          ],
        },
        {
          pergunta: 'O que tem na linha 58?',
          opcoes: [
            { cmd: 'sudo sshd -t', saida: '/etc/ssh/sshd_config line 58: unsupported option "nao".', nota: 'Escreveram "PasswordAuthentication nao". O sshd só entende yes ou no.', certa: true },
          ],
        },
        {
          pergunta: 'Depois de corrigir, como subir com segurança?',
          opcoes: [
            { cmd: "sudo sed -i 's/ nao$/ no/' /etc/ssh/sshd_config && sudo sshd -t && sudo systemctl restart ssh", saida: '', nota: 'O sshd -t sem saída quer dizer configuração válida, e o && só deixa reiniciar nesse caso. Depois, testar uma conexão nova antes de fechar a atual.', certa: true },
          ],
        },
      ],
      causa: 'Um valor inválido no sshd_config ("nao" em vez de "no"). O restart sem validar derrubou o sshd; só a sessão que já estava aberta continuou funcionando.',
      solucao: ["sudo sed -i 's/ nao$/ no/' /etc/ssh/sshd_config", 'sudo sshd -t && sudo systemctl restart ssh', 'ssh app-02   # de outro terminal, antes de fechar a sessão atual'],
    },
  ],
  cola: [
    ['ssh-keygen -t ed25519', 'criar um par de chaves'],
    ['ssh-copy-id usuario@host', 'instalar a chave pública no servidor'],
    ['ssh-add', 'carregar a chave no agente'],
    ['ssh -v host', 'ver a negociação (qual chave foi oferecida)'],
    ['ssh -J bastiao host', 'passar por um bastião'],
    ['scp arq host:/caminho/  ·  scp host:/arq .', 'copiar para lá / para cá'],
    ['ssh -N -L 5433:db:5432 host', 'túnel de uma porta remota para local'],
    ['sudo sshd -t', 'validar o sshd_config antes de reiniciar'],
  ],
  quiz: [
    { texto: 'Qual arquivo vai para o servidor?', opcoes: ['id_ed25519', 'id_ed25519.pub', 'known_hosts', 'os dois'], certa: 1, explica: 'Só a pública (.pub). A privada nunca sai da sua máquina.' },
    { texto: '"Permission denied (publickey)" significa:', opcoes: ['A rede está fora', 'O servidor não aceitou nenhuma chave oferecida e não aceita senha', 'A porta está errada', 'O sshd caiu'], certa: 1, explica: 'Ele chegou ao servidor e foi recusado. ssh -v mostra quais chaves foram oferecidas.' },
    { texto: 'Para acessar o Postgres (5432) do db-01, que só aceita conexões internas, passando pelo web:', opcoes: ['ssh -R 5432:db-01:5432 web', 'ssh -L 5433:db-01:5432 web', 'ssh -D 5432 db-01', 'scp db-01:5432 .'], certa: 1, explica: '-L traz a porta remota para uma porta local (5433).' },
    { texto: 'Antes de reiniciar o sshd depois de mudar a configuração:', opcoes: ['Fechar a sessão atual', 'sudo sshd -t', 'Reiniciar a máquina', 'Apagar o known_hosts'], certa: 1, explica: 'Valide primeiro e mantenha a sessão aberta até testar outra.' },
  ],
}
