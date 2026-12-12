import { useState } from 'react'
import { praticaServicos } from './praticaShell'
import type { Aula } from './tipos'

// ---------- montar uma linha do /etc/exports ----------

function Exports() {
  const [quem, setQuem] = useState<'host' | 'rede' | 'todos'>('rede')
  const [rw, setRw] = useState(true)
  const [squash, setSquash] = useState(true)
  const clientes = { host: '10.0.2.31', rede: '10.0.2.0/24', todos: '*' }[quem]
  const linha = `/srv/compartilhado  ${clientes}(${rw ? 'rw' : 'ro'},sync${squash ? '' : ',no_root_squash'})`
  const casos = [
    { quem: 'app-02 (10.0.2.31), usuário marina', pode: rw ? 'lê e grava, com as permissões dela' : 'só lê' },
    { quem: 'app-02, como root', pode: squash ? 'vira "nobody": não grava onde só o root grava' : 'é root no servidor também: pode tudo', ruim: !squash },
    { quem: 'notebook na rede 10.0.2.0/24', pode: quem === 'host' ? 'recusado: access denied by server' : rw ? 'lê e grava' : 'só lê' },
    { quem: 'qualquer máquina que alcance o servidor', pode: quem === 'todos' ? (rw ? 'lê e grava' : 'só lê') : 'recusado', ruim: quem === 'todos' },
  ]
  return (
    <div className="vis exports">
      <div className="ex-controles">
        <div className="cam-exemplos">
          {(['host', 'rede', 'todos'] as const).map((k) => <button key={k} className={quem === k ? 'ativo' : ''} onClick={() => setQuem(k)}>{k === 'host' ? 'só o app-02' : k === 'rede' ? 'a rede inteira' : 'qualquer um (*)'}</button>)}
        </div>
        <div className="fw-controles">
          <label><input type="checkbox" checked={rw} onChange={(e) => setRw(e.target.checked)} /> leitura e escrita (rw)</label>
          <label><input type="checkbox" checked={squash} onChange={(e) => setSquash(e.target.checked)} /> root_squash (o padrão)</label>
        </div>
      </div>
      <pre className="tela-mini">{`# /etc/exports\n${linha}\n\n$ sudo exportfs -ra`}</pre>
      <ul className="ex-casos">{casos.map((c) => <li key={c.quem} className={c.ruim ? 'ruim' : ''}><b>{c.quem}</b><span>{c.pode}</span></li>)}</ul>
    </div>
  )
}

// ---------- o NFS vê números, não nomes ----------

function Uids() {
  const [igual, setIgual] = useState(false)
  const uidCli = 1000
  const uidSrv = igual ? 1000 : 1001
  return (
    <div className="vis uids">
      <div className="ud-lados">
        <div><small>cliente app-02 · /etc/passwd</small><pre className="tela-mini">{`marina:x:${uidCli}:${uidCli}::/home/marina:/bin/bash\njoao:x:1001:1001::/home/joao:/bin/bash`}</pre></div>
        <div><small>servidor nfs-01 · /etc/passwd</small><pre className="tela-mini">{`marina:x:${uidSrv}:${uidSrv}::/home/marina:/bin/bash\n${igual ? 'joao:x:1001:1001' : 'joao:x:1000:1000'}::/home/joao:/bin/bash`}</pre></div>
      </div>
      <pre className={`tela-mini ${igual ? '' : 'ruim'}`}>{`marina@app-02:~$ touch /mnt/compartilhado/equipe/escala.txt\nmarina@app-02:~$ ls -l /mnt/compartilhado/equipe/escala.txt\n-rw-r--r-- 1 marina marina 0 Dec 12 09:20 escala.txt\n\nadmin@nfs-01:~$ ls -l /srv/compartilhado/equipe/escala.txt\n-rw-r--r-- 1 ${igual ? 'marina marina' : 'joao   joao  '} 0 Dec 12 09:20 escala.txt`}</pre>
      <label className="vh-api"><input type="checkbox" checked={igual} onChange={(e) => setIgual(e.target.checked)} /> UIDs iguais nas duas máquinas (LDAP, ou criadas com o mesmo -u)</label>
      <p className={`lab-evento ${igual ? '' : 'ruim'}`}>{igual ? 'Com os mesmos números dos dois lados, o dono é o mesmo em todo lugar.' : 'O arquivo foi gravado com o UID 1000. No servidor, 1000 é o joao. O NFS (sem Kerberos) confia nos números que o cliente manda.'}</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaServicos({
  abertura: 'O app-02 (10.0.2.15) precisa da pasta compartilhada da equipe, que fica no servidor de arquivos nfs-01 (10.0.2.50). Monte, teste e deixe permanente.',
  host: 'app-02',
  nfs: {
    '10.0.2.50': {
      '/srv/compartilhado': {
        clientes: '10.0.2.0/24',
        opcoes: 'rw,sync,root_squash',
        arquivos: {
          '.': { dono: 'root', modo: 0o755 },
          'LEIA.txt': { c: 'Pasta da equipe de plantão. Escalas em equipe/.\n', dono: 'root' },
          equipe: { dir: true, dono: 'marina', modo: 0o775 },
          'equipe/escala-dezembro.txt': { c: 'seg: marina\nter: diego\nqua: lucas\n', dono: 'marina' },
        },
      },
      '/srv/backup': { clientes: '10.0.2.60', opcoes: 'rw,sync,no_root_squash', arquivos: {} },
    },
  },
  tarefas: [
    { texto: 'Veja o que o servidor exporta', comando: 'showmount -e 10.0.2.50', combina: /^showmount\s+-e\s+10\.0\.2\.50/ },
    { texto: 'Crie o ponto de montagem', comando: 'sudo mkdir -p /mnt/compartilhado', combina: /^sudo\s+mkdir\s+.*\/mnt\/compartilhado/ },
    { texto: 'Monte o compartilhamento', comando: 'sudo mount -t nfs 10.0.2.50:/srv/compartilhado /mnt/compartilhado', combina: /^sudo\s+mount\s+.*10\.0\.2\.50:\/srv\/compartilhado\s+\/mnt\/compartilhado/ },
    { texto: 'Confira a montagem', comando: 'df -h /mnt/compartilhado', combina: /^(df|findmnt|mount)\b/ },
    { texto: 'Veja os arquivos e os donos', comando: 'ls -l /mnt/compartilhado', combina: /^ls\s+-\w*l\w*\s+\/mnt\/compartilhado/ },
    { texto: 'Tente criar um arquivo na raiz como root', comando: 'sudo touch /mnt/compartilhado/teste', combina: /^sudo\s+touch\s+\/mnt\/compartilhado\/\S+/ },
    { texto: 'Crie como você mesma, na pasta da equipe', comando: 'touch /mnt/compartilhado/equipe/plantao-marina.txt', combina: /^touch\s+\/mnt\/compartilhado\/equipe\/\S+/ },
    { texto: 'Deixe permanente no /etc/fstab', comando: "echo '10.0.2.50:/srv/compartilhado /mnt/compartilhado nfs defaults,_netdev 0 0' | sudo tee -a /etc/fstab", combina: /^echo\s+.*10\.0\.2\.50:\/srv\/compartilhado\s+\/mnt\/compartilhado\s+nfs.*tee\s+-a\s+\/etc\/fstab/ },
    { texto: 'Desmonte e monte tudo pelo fstab, para provar que funciona', comando: 'sudo umount /mnt/compartilhado && sudo mount -a', combina: /^sudo\s+umount\s+\/mnt\/compartilhado.*mount\s+-a|^sudo\s+mount\s+-a/ },
    { texto: 'Confira', comando: 'findmnt /mnt/compartilhado', combina: /^(findmnt|df|mount)/ },
  ],
})

export const aulaNfs: Aula = {
  id: 'nfs',
  numero: 2,
  titulo: 'NFS',
  resumo: 'Uma pasta de um servidor aparecendo como se fosse local em várias máquinas Linux.',
  aprende: ['servidor e cliente NFSv4', '/etc/exports e exportfs', 'montar na mão e no fstab', 'root_squash', 'UIDs iguais dos dois lados'],
  minutos: 11,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M3 7h6l2 2h10v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /><path d="M8 14h8M14 12l2 2-2 2" /></svg>
  ),
  antes: ['redes', 'permissoes'],
  secoes: [
    {
      id: 'como', titulo: 'Como funciona',
      conteudo: (
        <>
          <p>O servidor <b>exporta</b> uma pasta, dizendo quais clientes podem usá-la e como. O cliente <b>monta</b> essa pasta num diretório vazio, e a partir daí ela parece local: <code>ls</code>, <code>cp</code>, editores, tudo funciona igual. Por baixo, cada operação vira uma chamada pela rede, na porta 2049.</p>
          <Exports />
        </>
      ),
    },
    { id: 'uids', titulo: 'O NFS vê números', conteudo: (<><p>O dono de um arquivo é guardado como número (UID), não como nome. Veja o que acontece quando os números não batem:</p><Uids /></>) },
    {
      id: 'servidor', titulo: 'No servidor',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>/etc/exports</code></td><td><code>/srv/compartilhado 10.0.2.0/24(rw,sync)</code>: sem espaço entre o cliente e o parêntese</td></tr>
            <tr><td><code>sudo exportfs -ra</code></td><td>reaplica o /etc/exports sem reiniciar nada</td></tr>
            <tr><td><code>sudo exportfs -v</code></td><td>o que está exportado, com as opções efetivas</td></tr>
            <tr><td><code>showmount -e servidor</code></td><td>do cliente: o que está disponível para mim</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Pacote do servidor', 'nfs-kernel-server', 'nfs-utils'],
    ['Serviço do servidor', 'nfs-server (nfs-kernel-server)', 'nfs-server'],
    ['Pacote do cliente', 'nfs-common', 'nfs-utils'],
    ['Firewall do servidor', 'ufw allow from 10.0.2.0/24 to any port nfs', 'firewall-cmd --permanent --add-service=nfs'],
    ['Pastas do home pelo NFS (SELinux)', 'não se aplica', 'setsebool -P use_nfs_home_dirs 1'],
  ],
  investigacoes: [
    {
      titulo: 'O servidor não sobe depois do reboot',
      sintoma: 'O app-05 reiniciou para atualizar o kernel e não voltou. No console da nuvem aparece "emergency mode".',
      quem: 'Alerta do monitoramento',
      etapas: [
        {
          pergunta: 'O que o boot reclamou?',
          opcoes: [
            { cmd: 'journalctl -xb | grep -i failed | tail -3', saida: 'mount[512]: mount.nfs: Network is unreachable\nsystemd[1]: Failed to mount /mnt/relatorios.\nsystemd[1]: Dependency failed for Local File Systems.', nota: 'Uma montagem NFS foi tentada antes da rede subir, e ela era obrigatória para o boot.', certa: true },
          ],
        },
        {
          pergunta: 'Como está a linha no fstab?',
          opcoes: [
            { cmd: 'grep nfs /etc/fstab', saida: '10.0.2.50:/srv/relatorios  /mnt/relatorios  nfs  defaults  0 0', nota: 'Sem _netdev nem nofail: o systemd trata como disco local e para o boot se falhar.', certa: true },
          ],
        },
      ],
      causa: 'Uma montagem NFS no fstab sem _netdev e sem nofail. Quando a rede ou o servidor NFS falham no boot, a máquina para no modo de emergência.',
      solucao: ['10.0.2.50:/srv/relatorios  /mnt/relatorios  nfs  defaults,_netdev,nofail  0 0', 'sudo mount -a   # testar antes do próximo reboot'],
    },
  ],
  cola: [
    ['showmount -e servidor', 'o que o servidor exporta'],
    ['sudo mount -t nfs srv:/pasta /mnt/x', 'montar'],
    ['srv:/pasta /mnt/x nfs defaults,_netdev,nofail 0 0', 'linha do /etc/fstab'],
    ['sudo mount -a', 'testar o fstab sem reiniciar'],
    ['findmnt /mnt/x  ·  df -h', 'conferir montagens'],
    ['sudo exportfs -ra  ·  sudo exportfs -v', 'no servidor: aplicar e ver as exportações'],
  ],
  quiz: [
    { texto: 'Com root_squash, o root do cliente vira o quê no servidor?', opcoes: ['root', 'nobody', 'o dono da pasta', 'o primeiro usuário'], certa: 1, explica: 'É a proteção padrão: ser root numa máquina cliente não dá poder de root nos arquivos do servidor.' },
    { texto: 'Por que usar _netdev numa linha NFS do fstab?', opcoes: ['Para montar mais rápido', 'Para esperar a rede antes de montar', 'Para ativar a criptografia', 'Para usar NFSv3'], certa: 1, explica: 'E nofail evita que o boot pare se o servidor não responder.' },
    { texto: '"access denied by server while mounting" significa:', opcoes: ['Senha errada', 'Seu IP não está entre os clientes da exportação', 'A pasta local não existe', 'Falta o pacote'], certa: 1, explica: 'Confira o /etc/exports do servidor e o exportfs -v.' },
    { texto: 'Arquivos aparecem com o dono errado no NFS. Causa mais comum:', opcoes: ['Relógio', 'UIDs diferentes nas duas máquinas', 'Firewall', 'Disco cheio'], certa: 1, explica: 'O NFS guarda números. Mesmos usuários precisam ter os mesmos UIDs (ou LDAP).' },
  ],
}
