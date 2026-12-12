import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaServicos } from './praticaShell'
import type { Aula } from './tipos'

// ---------- FTP ativo e passivo ----------

function AtivoPassivo() {
  const [modo, setModo] = useState<'ativo' | 'passivo'>('passivo')
  const [nat, setNat] = useState(true)
  const dadosOk = modo === 'passivo' || !nat
  return (
    <div className="vis ftp-modos">
      <div className="cam-exemplos">
        <button className={modo === 'ativo' ? 'ativo' : ''} onClick={() => setModo('ativo')}>modo ativo</button>
        <button className={modo === 'passivo' ? 'ativo' : ''} onClick={() => setModo('passivo')}>modo passivo</button>
      </div>
      <div className="fm-cena">
        <div className="ro-no">cliente{nat && <small>atrás de NAT/firewall</small>}</div>
        <div className="fm-canais">
          <div className="fm-canal ok"><span>controle</span><i>cliente → servidor:21</i><em>USER, PASS (em texto puro), LIST, RETR</em></div>
          <div className={`fm-canal ${dadosOk ? 'ok' : 'nao'}`}><span>dados</span><i>{modo === 'ativo' ? 'servidor:20 → cliente:porta alta' : 'cliente → servidor:porta alta (ex.: 40000-40100)'}</i><em>{dadosOk ? 'a listagem e os arquivos passam aqui' : 'o NAT do cliente descarta a conexão que vem de fora: o login funciona, o ls trava'}</em></div>
        </div>
        <div className="ro-no destino">servidor FTP</div>
      </div>
      <div className="fw-controles"><label><input type="checkbox" checked={nat} onChange={(e) => setNat(e.target.checked)} /> cliente atrás de NAT ou firewall (quase sempre)</label></div>
      <p className={`lab-evento ${dadosOk ? '' : 'ruim'}`}>{modo === 'passivo' ? 'No passivo, as duas conexões partem do cliente. Em troca, o servidor precisa liberar no firewall a faixa de portas passivas (pasv_min_port e pasv_max_port no vsftpd).' : dadosOk ? 'Sem NAT, o ativo funciona: o servidor consegue abrir a conexão de volta.' : 'O sintoma clássico do FTP: conecta, autentica e trava no primeiro comando que mostra uma listagem.'}</p>
    </div>
  )
}

// ---------- terminal ----------

const SSHD = `Include /etc/ssh/sshd_config.d/*.conf
PermitRootLogin prohibit-password
PasswordAuthentication yes
UsePAM yes
X11Forwarding yes
Subsystem sftp internal-sftp

# parceiros externos: só SFTP, presos na própria pasta
Match Group sftponly
    ChrootDirectory /srv/sftp/%u
    ForceCommand internal-sftp
    AllowTcpForwarding no
    X11Forwarding no
`

const pratica = praticaServicos({
  abertura: 'Um parceiro precisa mandar planilhas para a empresa todo dia. Nada de FTP: vai ser SFTP, preso numa pasta, sem shell. O files-01 (Debian) já tem o bloco Match no sshd_config. Falta o resto.',
  host: 'files-01',
  sshdConfig: SSHD,
  arquivos: {
    '/srv/sftp/': { dono: 'root', perm: 'drwxr-xr-x' },
    '/home/marina/notas.csv': 'data,valor\n2026-12-11,1820.50\n',
  },
  tarefas: [
    { texto: 'Veja o bloco Match no fim do sshd_config', comando: 'tail -n 6 /etc/ssh/sshd_config', combina: /^(tail|cat|grep\s+.*)\s.*\/etc\/ssh\/sshd_config/ },
    { texto: 'Valide a configuração do sshd', comando: 'sudo sshd -t', combina: /^sudo\s+sshd\s+-t/ },
    { texto: 'Crie o grupo sftponly', comando: 'sudo groupadd sftponly', combina: /^sudo\s+groupadd\s+sftponly/ },
    { texto: 'Crie o usuário do parceiro, sem shell', comando: 'sudo useradd -m -d /srv/sftp/parceiro -G sftponly -s /usr/sbin/nologin parceiro', combina: /^sudo\s+useradd\s+.*-G\s+sftponly.*parceiro/ },
    { texto: 'Tente entrar como o parceiro', comando: 'echo ls | sftp parceiro@localhost', combina: /^(echo\s+.*\|\s*)?sftp\s+parceiro@localhost/ },
    { texto: 'Veja o motivo no log do sshd', comando: 'sudo journalctl -u ssh', combina: /^sudo\s+journalctl\s+.*-u\s+ssh/ },
    { texto: 'Confira dono e permissão da pasta', comando: 'ls -ld /srv/sftp/parceiro', combina: /^(sudo\s+)?ls\s+-\w*d\w*\s+\/srv\/sftp\/parceiro/ },
    { texto: 'A raiz do chroot precisa ser do root', comando: 'sudo chown root:root /srv/sftp/parceiro', combina: /^sudo\s+chown\s+root(:root)?\s+\/srv\/sftp\/parceiro\/?$/ },
    { texto: 'Crie uma pasta onde o parceiro pode gravar', comando: 'sudo mkdir /srv/sftp/parceiro/entrada && sudo chown parceiro /srv/sftp/parceiro/entrada', combina: /mkdir\s+.*\/srv\/sftp\/parceiro\/entrada.*chown\s+parceiro/ },
    { texto: 'Teste de novo, enviando um arquivo', comando: "printf 'cd entrada\\nput notas.csv\\nls\\n' | sftp parceiro@localhost", combina: /^printf\s+.*put\s+notas\.csv.*\|\s*sftp\s+parceiro@localhost/ },
  ],
})

export const aulaFtp: Aula = {
  id: 'ftp',
  numero: 8,
  titulo: 'FTP e SFTP',
  resumo: 'Por que o FTP ainda aparece, por que ele dá trabalho, e como oferecer SFTP preso numa pasta.',
  aprende: ['como o FTP funciona e seus problemas', 'modo ativo e passivo', 'vsftpd, se não houver escolha', 'SFTP com chroot e sem shell'],
  minutos: 11,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M12 15V4M8 8l4-4 4 4" /><rect x="4" y="14" width="16" height="6" rx="1.5" /><circle cx="8" cy="17" r=".6" fill="currentColor" /></svg>
  ),
  antes: ['ssh-avancado', 'usuarios'],
  secoes: [
    { id: 'modos', titulo: 'As duas conexões do FTP', conteudo: (<><p>O FTP usa uma conexão para comandos e outra para os dados. É daí que vêm quase todos os problemas:</p><AtivoPassivo /></>) },
    {
      id: 'qual', titulo: 'FTP, FTPS ou SFTP?',
      conteudo: (
        <Classificar
          instrucao="Qual protocolo tem esta característica?"
          grupos={[
            { id: 'ftp', nome: 'FTP', cor: '#F0453A' },
            { id: 'ftps', nome: 'FTPS (FTP + TLS)', cor: '#F2C14E' },
            { id: 'sftp', nome: 'SFTP (pelo SSH)', cor: '#5FC48A' },
          ]}
          itens={[
            { texto: 'Senha trafega em texto puro', grupo: 'ftp', explica: 'Qualquer um no caminho lê com um tcpdump.' },
            { texto: 'Uma porta só (22), sem faixa passiva para liberar', grupo: 'sftp', explica: 'Tudo vai dentro da conexão SSH.' },
            { texto: 'Criptografado, mas ainda com as duas conexões e as portas passivas', grupo: 'ftps', explica: 'O TLS ainda dificulta firewalls que inspecionam o FTP.' },
            { texto: 'Aceita as mesmas chaves e a mesma configuração do SSH', grupo: 'sftp', explica: 'E o chroot é feito pelo próprio sshd.' },
            { texto: 'Exigido por um sistema legado que só fala esse protocolo, mas com certificado', grupo: 'ftps', explica: 'Quando não há escolha, ao menos use TLS (ssl_enable=YES no vsftpd).' },
          ]}
        />
      ),
    },
    {
      id: 'chroot', titulo: 'SFTP preso numa pasta',
      conteudo: (
        <>
          <p>O sshd tem um servidor SFTP embutido (<code>internal-sftp</code>). Com um bloco <code>Match</code>, um grupo de usuários fica preso numa pasta, sem shell e sem túneis:</p>
          <pre className="tela-mini">{'Match Group sftponly\n    ChrootDirectory /srv/sftp/%u\n    ForceCommand internal-sftp\n    AllowTcpForwarding no'}</pre>
          <p className="vis-nota alerta">A regra que mais derruba: a pasta do chroot, e todas acima dela, precisam ser do root e não graváveis por mais ninguém. O usuário grava numa subpasta dele. Senão, o sshd recusa com "bad ownership or modes for chroot directory".</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Servidor FTP', 'vsftpd (/etc/vsftpd.conf)', 'vsftpd (/etc/vsftpd/vsftpd.conf)'],
    ['Serviço do SSH', 'ssh', 'sshd'],
    ['SFTP com chroot e SELinux', 'não se aplica', 'em pastas fora do padrão: setsebool -P ssh_chroot_rw_homedirs on ou rótulo certo'],
    ['Firewall para FTP passivo', 'ufw allow 21/tcp e a faixa passiva', 'firewall-cmd --add-service=ftp (o módulo de conntrack cuida do passivo)'],
  ],
  investigacoes: [
    {
      titulo: 'O FTP conecta e trava no ls',
      sintoma: 'O fornecedor diz que consegue logar no nosso FTP, mas o programa dele trava em "Retrieving directory listing...".',
      quem: 'Compras',
      etapas: [
        {
          pergunta: 'O que o vsftpd anuncia para o modo passivo?',
          opcoes: [
            { cmd: 'grep pasv /etc/vsftpd.conf', saida: 'pasv_enable=YES\npasv_min_port=40000\npasv_max_port=40100', nota: 'O passivo usa as portas 40000 a 40100.', certa: true },
          ],
        },
        {
          pergunta: 'O firewall deixa essas portas entrarem?',
          opcoes: [
            { cmd: 'sudo ufw status', saida: 'To                         Action      From\n--                         ------      ----\n22/tcp                     ALLOW       Anywhere\n21/tcp                     ALLOW       Anywhere', nota: 'Só a 21. A conexão de dados, na faixa passiva, é bloqueada: login funciona, listagem não.', certa: true },
          ],
        },
      ],
      causa: 'A faixa de portas do modo passivo não estava liberada no firewall. O canal de controle (21) funciona, o de dados não.',
      solucao: ['sudo ufw allow 40000:40100/tcp', 'e, se possível, oferecer SFTP no lugar'],
    },
  ],
  cola: [
    ['sftp usuario@host', 'sessão SFTP (put, get, ls, cd)'],
    ['sftp -b lote.txt usuario@host', 'comandos de um arquivo, para scripts'],
    ['Match Group x + ChrootDirectory + ForceCommand internal-sftp', 'SFTP preso numa pasta'],
    ['sudo chown root:root /srv/sftp/usuario', 'raiz do chroot do root'],
    ['sudo journalctl -u ssh', 'por que o login falhou'],
    ['sudo sshd -t', 'validar antes de recarregar'],
  ],
  quiz: [
    { texto: 'Login FTP funciona, mas o ls trava. Causa mais comum:', opcoes: ['Senha errada', 'Conexão de dados bloqueada (passivo/firewall)', 'Disco cheio', 'DNS'], certa: 1, explica: 'O controle passa pela 21; os dados, por outra conexão.' },
    { texto: 'Por que preferir SFTP a FTP?', opcoes: ['É mais rápido sempre', 'Criptografia e uma porta só', 'Não precisa de usuário', 'Funciona sem rede'], certa: 1, explica: 'E reaproveita a infraestrutura do SSH.' },
    { texto: 'A pasta do ChrootDirectory precisa ser de quem?', opcoes: ['Do usuário', 'Do root, sem escrita para outros', 'De qualquer um', 'Do grupo sftponly'], certa: 1, explica: 'O usuário grava numa subpasta dele.' },
    { texto: 'O que ForceCommand internal-sftp impede?', opcoes: ['Upload', 'Shell e outros comandos pelo SSH', 'Download', 'Senha'], certa: 1, explica: 'A conta só serve para transferir arquivos.' },
  ],
}
