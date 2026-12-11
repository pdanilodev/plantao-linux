import { useEffect, useState } from 'react'
import { Classificar } from './Interativos'
import type { Aula } from './tipos'

// ---------- rede: IP e porta ----------

const PORTAS = [
  { porta: 22, nome: 'SSH', texto: 'Acesso ao terminal. É por aqui que você entra.' },
  { porta: 80, nome: 'HTTP', texto: 'Site sem criptografia.' },
  { porta: 443, nome: 'HTTPS', texto: 'Site com criptografia.' },
  { porta: 5432, nome: 'PostgreSQL', texto: 'Banco de dados. Nunca deve ficar aberto para a internet.' },
]

function Rede() {
  const [porta, setPorta] = useState(22)
  const p = PORTAS.find((x) => x.porta === porta)!
  return (
    <div className="vis vis-rede">
      <div className="rede-cena">
        <div className="rede-no">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="5" width="18" height="11" rx="1.5" /><path d="M1.5 19h21" /></svg>
          <b>seu notebook</b>
          <span>192.168.1.23 em casa</span>
        </div>
        <div className="rede-fio"><span>internet</span><i /></div>
        <div className="rede-no muro">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 5h18v14H3zM3 9.7h18M3 14.3h18M8 5v4.7M15 9.7v4.6M8 14.3V19" /></svg>
          <b>firewall</b>
          <span>só deixa passar a 22</span>
        </div>
        <div className="rede-fio curto"><i /></div>
        <div className="rede-no servidor">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="4" y="3" width="16" height="7" rx="1.5" /><rect x="4" y="14" width="16" height="7" rx="1.5" /><circle cx="8" cy="6.5" r=".8" fill="currentColor" /><circle cx="8" cy="17.5" r=".8" fill="currentColor" /></svg>
          <b>garagem-01</b>
          <span>192.168.0.10</span>
          <div className="portas">
            {PORTAS.map((x) => (
              <button key={x.porta} className={porta === x.porta ? 'ativa' : ''} onClick={() => setPorta(x.porta)} onMouseEnter={() => setPorta(x.porta)}>
                :{x.porta}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="vis-detalhe">
        <div className="rotulo">porta {p.porta} · {p.nome}</div>
        <p>{p.texto}</p>
        <p className="vis-nota">O <b>IP</b> diz qual máquina; a <b>porta</b> diz qual programa dentro dela. Um servidor tem um IP e dezenas de portas, cada serviço escutando na sua. IPs que começam com 10., 172.16 a 172.31 ou 192.168. são <b>privados</b>: só valem dentro de uma rede.</p>
      </div>
    </div>
  )
}

// ---------- anatomia do comando ----------

const PARTES = [
  { txt: 'ssh', texto: 'O cliente SSH, que já vem no Linux, no macOS e no Windows 10 em diante.' },
  { txt: '-p 22', texto: 'A porta. 22 é o padrão, então quase sempre dá para omitir. Alguns servidores mudam para outra.' },
  { txt: 'marina', texto: 'O usuário dentro do servidor, não o seu usuário do notebook. Se omitir, o ssh usa o mesmo nome que você tem localmente.' },
  { txt: '@', texto: 'Separa o usuário do endereço: "marina em tal máquina".' },
  { txt: '192.168.0.10', texto: 'O endereço do servidor: um IP ou um nome, como garagem-01.acme.local, que o DNS traduz em IP.' },
]

function Anatomia() {
  const [i, setI] = useState(2)
  return (
    <div className="vis vis-anatomia">
      <div className="anatomia-cmd">
        {PARTES.map((p, k) => (
          <button key={k} className={i === k ? 'ativa' : ''} onClick={() => setI(k)} onMouseEnter={() => setI(k)}>{p.txt}</button>
        ))}
      </div>
      <p className="anatomia-texto">{PARTES[i].texto}</p>
    </div>
  )
}

// ---------- o que acontece ao conectar ----------

const ETAPAS = [
  { titulo: 'Abre a conexão', texto: 'Seu notebook bate na porta 22 do servidor. O firewall confere se essa porta está liberada e o sshd, o programa que escuta ali, atende.', tela: 'ssh marina@192.168.0.10' },
  { titulo: 'O servidor se apresenta', texto: 'O servidor mostra a impressão digital da chave dele. Na primeira vez o ssh pergunta se você confia. Ao responder yes, ela fica guardada em ~/.ssh/known_hosts. Se um dia mudar, o ssh avisa: pode ser outra máquina se passando pelo servidor.', tela: "The authenticity of host '192.168.0.10' can't be established.\nED25519 key fingerprint is SHA256:q3Vb8Kx…f2E.\nAre you sure you want to continue connecting (yes/no)? yes" },
  { titulo: 'Cria o canal cifrado', texto: 'Os dois combinam uma chave de sessão. Daqui em diante tudo o que passa, inclusive a senha, vai criptografado.', tela: "Warning: Permanently added '192.168.0.10' (ED25519) to the list of known hosts." },
  { titulo: 'Prova quem é você', texto: 'Com senha, você digita a senha do usuário marina. Com chave, seu notebook prova que tem a chave privada que combina com a pública guardada no servidor, sem nunca enviá-la.', tela: 'Authenticated to 192.168.0.10 using "publickey".' },
  { titulo: 'Abre o shell', texto: 'O servidor inicia um bash para você. O prompt muda: agora cada comando roda no garagem-01, não no seu notebook. Para sair, exit.', tela: 'Linux garagem-01 6.1.0-28-amd64 x86_64\nmarina@garagem-01:~$' },
]

function Conexao() {
  const [etapa, setEtapa] = useState(0)
  const [tocando, setTocando] = useState(false)
  useEffect(() => {
    if (!tocando) return
    if (etapa >= ETAPAS.length - 1) {
      setTocando(false)
      return
    }
    const t = setTimeout(() => setEtapa((e) => e + 1), 2600)
    return () => clearTimeout(t)
  }, [tocando, etapa])
  const e = ETAPAS[etapa]
  return (
    <div className="vis vis-conexao">
      <div className="conexao-trilho">
        <div className="conexao-ponta">notebook</div>
        <div className="conexao-linha">
          <div className={`pacote e${etapa}`} />
          {etapa >= 2 && <div className="tunel" />}
        </div>
        <div className="conexao-ponta">garagem-01:22</div>
      </div>
      <div className="etapas-mini">
        {ETAPAS.map((x, k) => (
          <button key={k} className={k === etapa ? 'ativa' : k < etapa ? 'feita' : ''} onClick={() => { setTocando(false); setEtapa(k) }}>
            <span>{k + 1}</span>{x.titulo}
          </button>
        ))}
      </div>
      <div className="conexao-corpo">
        <p>{e.texto}</p>
        <pre className="tela-mini">{e.tela}</pre>
      </div>
      <div className="vis-acoes">
        <button className="botao" onClick={() => setEtapa(Math.max(0, etapa - 1))} disabled={etapa === 0}>Anterior</button>
        <button className="botao principal" onClick={() => { if (etapa === ETAPAS.length - 1) setEtapa(0); setTocando(true) }}>{tocando ? 'Tocando…' : etapa === ETAPAS.length - 1 ? 'Ver de novo' : 'Tocar tudo'}</button>
        <button className="botao" onClick={() => setEtapa(Math.min(ETAPAS.length - 1, etapa + 1))} disabled={etapa === ETAPAS.length - 1}>Próxima</button>
      </div>
    </div>
  )
}

// ---------- senha x chave ----------

function SenhaChave() {
  const [modo, setModo] = useState<'senha' | 'chave'>('chave')
  return (
    <div className="vis vis-chave">
      <div className="abas-mini">
        <button className={modo === 'senha' ? 'ativa' : ''} onClick={() => setModo('senha')}>Com senha</button>
        <button className={modo === 'chave' ? 'ativa' : ''} onClick={() => setModo('chave')}>Com chave</button>
      </div>
      {modo === 'senha' ? (
        <div className="chave-grade">
          <div className="chave-lado">
            <div className="rotulo">no notebook</div>
            <p>Você digita a senha a cada conexão.</p>
          </div>
          <div className="chave-seta">senha cifrada →</div>
          <div className="chave-lado">
            <div className="rotulo">no servidor</div>
            <p>Confere com o hash guardado em <code>/etc/shadow</code>.</p>
          </div>
          <p className="vis-nota alerta">Senhas podem ser adivinhadas. Robôs tentam milhares por hora em qualquer porta 22 aberta na internet. Por isso servidores sérios desligam o login por senha.</p>
        </div>
      ) : (
        <div className="chave-grade">
          <div className="chave-lado">
            <div className="rotulo">no notebook · chave privada</div>
            <p><code>~/.ssh/id_ed25519</code></p>
            <p>Nunca sai do seu computador. Quem tiver esse arquivo entra como você.</p>
          </div>
          <div className="chave-seta">prova matemática →</div>
          <div className="chave-lado">
            <div className="rotulo">no servidor · chave pública</div>
            <p><code>~/.ssh/authorized_keys</code></p>
            <p>Pode ser copiada à vontade: só serve para conferir a prova.</p>
          </div>
          <div className="vis-nota">
            Criar o par: <code>ssh-keygen -t ed25519</code><br />
            Mandar a pública ao servidor: <code>ssh-copy-id marina@192.168.0.10</code><br />
            Desligar senha no servidor: <code>PasswordAuthentication no</code> em <code>/etc/ssh/sshd_config</code>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------- terminal ----------

const pratica: Aula['pratica'] = {
  abertura: 'Você está no seu notebook. Entre no garagem-01 (192.168.0.10) como marina.',
  prompt: 'voce@notebook:~$ ',
  tarefas: [
    { texto: 'Conecte no servidor', comando: 'ssh marina@192.168.0.10', combina: /^ssh\s+(-p\s*22\s+)?marina@(192\.168\.0\.10|garagem-01)/ },
    { texto: 'Confirme a impressão digital', comando: 'yes', combina: /^yes$/ },
    { texto: 'Confira em que máquina você está', comando: 'hostname', combina: /^hostname$/ },
    { texto: 'Veja o IP do servidor', comando: 'hostname -I', combina: /^(hostname\s+-I|ip\s+(-br\s+)?a(ddr)?)/ },
    { texto: 'Volte para o notebook', comando: 'exit', combina: /^(exit|logout)$/ },
  ],
  executar(linha, estado) {
    if (estado.perguntando) {
      if (linha === 'yes') {
        estado.perguntando = false
        estado.remoto = true
        estado.conhecido = true
        return {
          saida: "Warning: Permanently added '192.168.0.10' (ED25519) to the list of known hosts.\nLinux garagem-01 6.1.0-28-amd64 #1 SMP PREEMPT_DYNAMIC Debian 6.1.119-1 x86_64\n\nLast login: Mon Dec  8 09:12:44 2025 from 192.168.1.23",
          prompt: 'marina@garagem-01:~$ ',
        }
      }
      estado.perguntando = false
      return { saida: 'Host key verification failed.', prompt: 'voce@notebook:~$ ' }
    }
    const ssh = linha.match(/^ssh\s+(?:-p\s*(\d+)\s+)?(?:(\w+)@)?([\w.-]+)$/)
    if (ssh && !estado.remoto) {
      const [, porta, usuario, host] = ssh
      if (porta && porta !== '22') return { saida: `ssh: connect to host ${host} port ${porta}: Connection refused` }
      if (host !== '192.168.0.10' && host !== 'garagem-01') return { saida: `ssh: connect to host ${host} port 22: No route to host\n(o servidor desta aula é o 192.168.0.10)` }
      if (usuario && usuario !== 'marina') return { saida: `${usuario}@${host}: Permission denied (publickey).\n(a sua chave está cadastrada para o usuário marina)` }
      if (!usuario) return { saida: `voce@${host}: Permission denied (publickey).\n(sem usuário, o ssh usou "voce", o nome do notebook; no servidor o usuário é marina)` }
      if (estado.conhecido) {
        estado.remoto = true
        return { saida: 'Linux garagem-01 6.1.0-28-amd64 x86_64\nLast login: Mon Dec  8 09:20:02 2025 from 192.168.1.23', prompt: 'marina@garagem-01:~$ ' }
      }
      estado.perguntando = true
      return {
        saida: "The authenticity of host '192.168.0.10 (192.168.0.10)' can't be established.\nED25519 key fingerprint is SHA256:q3Vb8KxHn2mL0rT7wYcPz5uDsA9gEeJ1kF4hN6iBf2E.\nThis key is not known by any other names.",
        prompt: 'Are you sure you want to continue connecting (yes/no/[fingerprint])? ',
      }
    }
    if (ssh && estado.remoto) return { saida: '(você já está no garagem-01; para voltar, use exit)' }
    if (/^(exit|logout)$/.test(linha)) {
      if (!estado.remoto) return { saida: '(você já está no notebook)' }
      estado.remoto = false
      return { saida: 'logout\nConnection to 192.168.0.10 closed.', prompt: 'voce@notebook:~$ ' }
    }
    const remoto = Boolean(estado.remoto)
    if (linha === 'hostname') return { saida: remoto ? 'garagem-01' : 'notebook' }
    if (linha === 'whoami') return { saida: remoto ? 'marina' : 'voce' }
    if (/^hostname\s+-I$/.test(linha)) return { saida: remoto ? '192.168.0.10' : '192.168.1.23' }
    if (/^ip\s+(-br\s+)?a(ddr)?/.test(linha))
      return { saida: remoto ? 'lo               UNKNOWN        127.0.0.1/8\nens18            UP             192.168.0.10/24' : 'lo               UNKNOWN        127.0.0.1/8\nwlan0            UP             192.168.1.23/24' }
    if (/^ls\s+(-\w+\s+)?~\/\.ssh/.test(linha) || linha === 'ls .ssh')
      return { saida: remoto ? 'authorized_keys' : estado.conhecido ? 'id_ed25519  id_ed25519.pub  known_hosts' : 'id_ed25519  id_ed25519.pub' }
    if (/^cat\s+~\/\.ssh\/id_ed25519\.pub/.test(linha) && !remoto) return { saida: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBq8f0m3TzV7yXcK2rNw1hDgL5uJp9sE4aQ6bR0vY3tM voce@notebook' }
    if (/^cat\s+~\/\.ssh\/authorized_keys/.test(linha) && remoto) return { saida: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBq8f0m3TzV7yXcK2rNw1hDgL5uJp9sE4aQ6bR0vY3tM voce@notebook' }
    if (/^cat\s+~\/\.ssh\/id_ed25519$/.test(linha)) return { saida: '(a chave privada é segredo: nunca mostre nem copie para outro lugar)' }
    if (/^ssh-keygen/.test(linha)) return { saida: remoto ? '(crie a chave no notebook, não no servidor)' : 'Generating public/private ed25519 key pair.\n(você já tem um par em ~/.ssh: id_ed25519 e id_ed25519.pub)' }
    if (/^cat\s+\/etc\/os-release/.test(linha)) return { saida: remoto ? 'PRETTY_NAME="Debian GNU/Linux 12 (bookworm)"' : 'PRETTY_NAME="Ubuntu 24.04.1 LTS"' }
    return { saida: `${linha.split(' ')[0]}: este terminal de prática só conhece os comandos da aula. Tente uma das tarefas ao lado.` }
  },
}

export const aulaSsh: Aula = {
  id: 'ssh',
  numero: 2,
  titulo: 'Entrar na máquina',
  resumo: 'IP, porta e SSH: como você chega no terminal de um servidor que está em outro lugar.',
  aprende: ['IP e porta', 'o comando ssh, parte por parte', 'impressão digital e known_hosts', 'senha x chave'],
  minutos: 7,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 10l3 2-3 2M12.5 15H17" /></svg>
  ),
  secoes: [
    { id: 'rede', titulo: 'IP e porta', conteudo: (<><p>Para falar com um servidor, você precisa de duas coisas: o endereço da máquina e a porta do serviço. Passe o mouse nas portas do servidor.</p><Rede /></>) },
    { id: 'anatomia', titulo: 'O comando ssh', conteudo: (<><p>SSH é o jeito padrão de abrir um terminal em outra máquina pela rede, com tudo criptografado. Clique em cada parte do comando.</p><Anatomia /></>) },
    { id: 'conexao', titulo: 'O que acontece ao conectar', conteudo: (<><p>Entre apertar Enter e ver o prompt do servidor acontecem cinco coisas. Toque a animação ou avance passo a passo.</p><Conexao /></>) },
    {
      id: 'erros', titulo: 'Leia o erro',
      conteudo: (
        <>
          <p>Quando o ssh falha, a mensagem já diz em que camada está o problema. Saber ler isso economiza meia hora de chamado. Para cada erro, escolha a causa mais provável.</p>
          <Classificar
            instrucao="Qual é a causa mais provável de cada mensagem?"
            grupos={[
              { id: 'servico', nome: 'sshd parado ou outra porta', cor: '#F2C14E' },
              { id: 'firewall', nome: 'firewall ou rede', cor: '#F0453A' },
              { id: 'chave', nome: 'usuário ou chave', cor: '#7DA3C8' },
              { id: 'mudou', nome: 'servidor mudou', cor: '#FF6B1A' },
              { id: 'nome', nome: 'nome (DNS)', cor: '#5FC48A' },
            ]}
            itens={[
              { texto: 'Connection refused', grupo: 'servico', explica: 'A máquina respondeu "não tem ninguém aqui": chegou nela, mas nada escuta na porta 22. O sshd está parado ou foi movido para outra porta.' },
              { texto: 'Connection timed out', grupo: 'firewall', explica: 'Ninguém respondeu: algo no caminho descarta os pacotes, ou a máquina está desligada.' },
              { texto: 'No route to host', grupo: 'firewall', explica: 'Rede fora, ou um firewall que recusa ativamente. O firewalld do Rocky responde assim quando a porta não está liberada.' },
              { texto: 'Permission denied (publickey)', grupo: 'chave', explica: 'A conexão funcionou; a autenticação não. Usuário errado, chave não cadastrada no authorized_keys ou permissões erradas no ~/.ssh.' },
              { texto: 'REMOTE HOST IDENTIFICATION HAS CHANGED!', grupo: 'mudou', explica: 'A chave do servidor não é a que você guardou no known_hosts. Pode ser reinstalação, ou alguém no meio do caminho. Confirme antes de apagar a linha com ssh-keygen -R.' },
              { texto: 'Could not resolve hostname web-02', grupo: 'nome', explica: 'O nome não virou IP. Teste com o IP direto e olhe o DNS ou o /etc/hosts.' },
            ]}
          />
        </>
      ),
    },
    { id: 'chave', titulo: 'Senha ou chave', conteudo: (<><p>Há dois jeitos de provar quem você é. Em servidor de produção, o certo é a chave.</p><SenhaChave /><p className="vis-nota">No capítulo 2, os servidores internos só aceitam conexão vinda do <b>bastion</b>, uma máquina de entrada. Para pular por ele num comando só: <code>ssh -J voce@bastion marina@10.0.1.33</code>.</p></>) },
  ],
  pratica,
  diferencas: [
    ['Pacote do servidor', 'openssh-server', 'openssh-server'],
    ['Nome do serviço', 'ssh', 'sshd'],
    ['Configuração', '/etc/ssh/sshd_config', '/etc/ssh/sshd_config'],
    ['Log de logins', '/var/log/auth.log', '/var/log/secure'],
    ['Liberar no firewall', 'sudo ufw allow ssh', 'sudo firewall-cmd --permanent --add-service=ssh'],
  ],
  investigacoes: [
    {
      titulo: 'Ninguém consegue entrar no web-02',
      sintoma: 'Desde a manutenção de ontem, o ssh para o web-02 dá "No route to host". O site está no ar normalmente.',
      quem: 'time de desenvolvimento',
      etapas: [
        {
          pergunta: 'O site responde, então a máquina está ligada. O que você testa primeiro?',
          opcoes: [
            { cmd: 'ping -c 3 10.0.1.22', saida: '64 bytes from 10.0.1.22: icmp_seq=1 ttl=64 time=0.41 ms\n64 bytes from 10.0.1.22: icmp_seq=2 ttl=64 time=0.38 ms\n3 packets transmitted, 3 received, 0% packet loss', nota: 'A rede até a máquina funciona. O problema é com a porta 22, não com o caminho.', certa: true },
            { cmd: 'ssh-keygen -R 10.0.1.22', saida: '# Host 10.0.1.22 found: line 14\n/home/voce/.ssh/known_hosts updated.', nota: 'Isso apaga a chave guardada do servidor. Só ajuda quando o erro é "IDENTIFICATION HAS CHANGED".' },
            { cmd: 'ssh root@10.0.1.22', saida: 'ssh: connect to host 10.0.1.22 port 22: No route to host', nota: 'Trocar o usuário não muda nada: a conexão nem chega na etapa de usuário.' },
          ],
        },
        {
          pergunta: 'Pelo console da VM você entrou no web-02 (um Rocky 9). O que olhar?',
          opcoes: [
            { cmd: 'sudo systemctl status sshd', saida: '● sshd.service - OpenSSH server daemon\n     Active: active (running) since Mon 09:02:11', nota: 'O sshd está rodando. Se estivesse parado, o erro seria "Connection refused".' },
            { cmd: 'sudo firewall-cmd --list-services', saida: 'cockpit dhcpv6-client http https', nota: 'O ssh não está na lista. O firewalld recusa a conexão, e é por isso que aparece "No route to host".', certa: true },
            { cmd: 'cat /etc/ssh/sshd_config', saida: '#Port 22\nPermitRootLogin no\nPasswordAuthentication no', nota: 'Porta padrão, sem nada estranho. O sshd não é o problema.' },
          ],
        },
        {
          pergunta: 'Como liberar o ssh de um jeito que sobreviva ao próximo reboot?',
          opcoes: [
            { cmd: 'sudo firewall-cmd --add-service=ssh', saida: 'success', nota: 'Funciona agora, mas some no próximo reload ou reboot: foi assim que a regra se perdeu na manutenção de ontem.' },
            { cmd: 'sudo firewall-cmd --permanent --add-service=ssh && sudo firewall-cmd --reload', saida: 'success\nsuccess', nota: 'Grava na configuração permanente e recarrega. Agora vale hoje e depois de reiniciar.', certa: true },
            { cmd: 'sudo systemctl stop firewalld', saida: '', nota: 'Desligar o firewall inteiro resolve o ssh e expõe todo o resto.' },
          ],
        },
      ],
      causa: 'Na manutenção, as regras do firewalld foram recarregadas e a liberação do ssh, feita sem --permanent, se perdeu. O firewalld passou a recusar a porta 22.',
      solucao: ['sudo firewall-cmd --list-services', 'sudo firewall-cmd --permanent --add-service=ssh', 'sudo firewall-cmd --reload'],
    },
  ],
  cola: [
    ['ssh usuario@host', 'entrar'],
    ['ssh -p 2222 usuario@host', 'entrar numa porta diferente'],
    ['ssh -v usuario@host', 'mostrar cada etapa da conexão (ótimo para diagnóstico)'],
    ['ssh-keygen -t ed25519', 'criar seu par de chaves'],
    ['ssh-copy-id usuario@host', 'mandar a chave pública para o servidor'],
    ['ssh-keygen -R host', 'esquecer a chave guardada de um servidor'],
    ['ssh -J voce@bastion usuario@10.0.1.33', 'pular por uma máquina de entrada'],
    ['nc -zv host 22', 'testar se a porta responde'],
    ['sudo ss -tlnp | grep :22', 'no servidor: quem escuta na porta 22'],
  ],
  quiz: [
    { texto: 'O ssh responde "Connection refused". Qual a causa mais provável?', opcoes: ['Firewall descartando pacotes', 'Chave errada', 'O sshd parado ou escutando em outra porta', 'DNS'], certa: 2, explica: 'Refused quer dizer que a máquina respondeu, mas ninguém escuta na porta. Firewall que descarta dá timeout; chave errada dá Permission denied.' },
    { texto: 'No comando ssh marina@192.168.0.10, quem é marina?', opcoes: ['O nome do servidor', 'O usuário dentro do servidor', 'O seu usuário no notebook', 'A senha'], certa: 1, explica: 'O que vem antes do @ é o usuário com que você entra no servidor.' },
    { texto: 'Em que porta o SSH escuta, por padrão?', opcoes: ['80', '443', '22', '3389'], certa: 2, explica: '22. A 80 e a 443 são de sites; a 3389 é a área de trabalho remota do Windows.' },
    { texto: 'Para entrar com chave, onde fica a chave pública?', opcoes: ['No ~/.ssh/authorized_keys do servidor', 'No ~/.ssh/known_hosts do notebook', 'No /etc/passwd', 'Em lugar nenhum: só a privada é usada'], certa: 0, explica: 'A pública vai para o authorized_keys do usuário no servidor. O known_hosts guarda as chaves dos servidores em que você já confiou.' },
    { texto: 'Você conecta num servidor conhecido e o ssh avisa que a impressão digital mudou. O que fazer?', opcoes: ['Responder yes e seguir', 'Parar e confirmar com quem cuida do servidor', 'Apagar o known_hosts inteiro', 'Trocar a porta'], certa: 1, explica: 'Pode ser só uma reinstalação, mas também pode ser alguém se passando pelo servidor. Confirme antes de seguir.' },
  ],
}
