import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaAuto } from './praticaShell'
import type { Aula } from './tipos'

// ---------- fail2ban ----------

function Fail2ban() {
  const [min, setMin] = useState(0)
  const [falhas, setFalhas] = useState<number[]>([])
  const [banidoAte, setBanidoAte] = useState<number | null>(null)
  const recentes = falhas.filter((t) => t > min - 10)
  const banido = banidoAte !== null && min < banidoAte
  const tentar = () => {
    if (banido) return
    const nova = [...falhas, min]
    setFalhas(nova)
    if (nova.filter((t) => t > min - 10).length >= 5) setBanidoAte(min + 60)
  }
  const passar = (m: number) => { const t = min + m; setMin(t); if (banidoAte !== null && t >= banidoAte) { setBanidoAte(null); setFalhas([]) } }
  return (
    <div className="vis fail2ban-vis">
      <div className="fb-config"><code>maxretry = 5</code><code>findtime = 10m</code><code>bantime = 1h</code></div>
      <div className="fb-linha">
        <span>203.0.113.66</span>
        <div className="fb-pontos">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < recentes.length ? 'cheio' : ''} />)}</div>
        <b className={banido ? 'ruim' : ''}>{banido ? `banido por mais ${banidoAte! - min} min` : `${recentes.length} falha(s) nos últimos 10 min`}</b>
      </div>
      <pre className="tela-mini fb-log">{banido ? `fail2ban.actions [sshd] Ban 203.0.113.66\n$ ssh root@servidor   (do atacante)\nssh: connect to host servidor port 22: Connection timed out` : recentes.length ? recentes.map((t) => `sshd: Failed password for root from 203.0.113.66 (minuto ${t})`).join('\n') : '(nenhuma falha recente)'}</pre>
      <div className="lab-eventos">
        <button className="botao pequeno principal" onClick={tentar} disabled={banido}>Tentar uma senha errada</button>
        <button className="botao pequeno" onClick={() => passar(5)}>Passar 5 minutos</button>
        <button className="botao pequeno" onClick={() => passar(30)}>Passar 30 minutos</button>
        <span className="fb-relogio">minuto {min}</span>
      </div>
      <p className="vis-nota">O fail2ban lê o log, conta falhas por IP dentro da janela (findtime) e, ao chegar no limite, cria uma regra no firewall bloqueando aquele IP por um tempo (bantime). Com login só por chave, as tentativas de senha nem têm chance; o fail2ban corta o barulho.</p>
    </div>
  )
}

// ---------- SELinux: o rótulo acompanha o arquivo ----------

function Rotulos() {
  const [como, setComo] = useState<'mv' | 'cp' | 'restorecon'>('mv')
  const tipo = como === 'mv' ? 'user_home_t' : 'httpd_sys_content_t'
  const ok = tipo === 'httpd_sys_content_t'
  return (
    <div className="vis rotulos">
      <div className="cam-exemplos">
        <button className={como === 'mv' ? 'ativo' : ''} onClick={() => setComo('mv')}>sudo mv ~/relatorio.html /var/www/html/</button>
        <button className={como === 'cp' ? 'ativo' : ''} onClick={() => setComo('cp')}>sudo cp ~/relatorio.html /var/www/html/</button>
        <button className={como === 'restorecon' ? 'ativo' : ''} onClick={() => setComo('restorecon')}>mv + sudo restorecon -Rv /var/www/html</button>
      </div>
      <div className="rt-cena">
        <div className="rt-proc"><b>nginx</b><code>httpd_t</code></div>
        <span className={`rt-seta ${ok ? 'ok' : 'nao'}`}>{ok ? 'pode ler' : 'negado'}</span>
        <div className="rt-arq"><b>/var/www/html/relatorio.html</b><code className={ok ? '' : 'ruim'}>{tipo}</code></div>
      </div>
      <p className={`lab-evento ${ok ? '' : 'ruim'}`}>
        {como === 'mv' ? 'O mv leva o arquivo com o rótulo que ele tinha no home (user_home_t). A política só deixa o processo httpd_t ler httpd_sys_content_t: 403, e uma linha AVC no audit.log. As permissões Unix estão certas; quem barrou foi o SELinux.' : como === 'cp' ? 'O cp cria um arquivo novo, que recebe o rótulo padrão da pasta de destino. Funciona.' : 'O restorecon reaplica o rótulo que a política define para aquele caminho. É a correção certa, em vez de desligar o SELinux.'}
      </p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaAuto({
  abertura: 'No web-03 (Rocky), o relatório publicado hoje dá 403, mas a página inicial abre. O Diego jura que as permissões estão certas. Na mesma máquina, um colega (10.0.2.77) diz que não consegue mais entrar por SSH.',
  host: 'web-03',
  familia: 'rocky',
  selinux: 'enforcing',
  web: { raiz: '/var/www/html', processo: 'nginx' },
  fail2ban: { banidos: ['45.155.205.12', '193.32.162.88', '10.0.2.77'] },
  arquivos: {
    '/var/www/html/index.html': '<h1>Acme Cloud</h1>\n',
    '/var/www/html/relatorio.html': { c: '<h1>Relatório de dezembro</h1>\n', dono: 'diego' },
  },
  rotulos: { '/var/www/html/relatorio.html': 'user_home_t' },
  tarefas: [
    { texto: 'Reproduza o erro', comando: 'curl -I http://localhost/relatorio.html', combina: /^curl\s+.*localhost\/relatorio\.html/ },
    { texto: 'Confira as permissões Unix', comando: 'ls -l /var/www/html', combina: /^ls\s+-\w*l\w*\s+\/var\/www\/html/ },
    { texto: 'O SELinux está ligado?', comando: 'getenforce', combina: /^(getenforce|sestatus)/ },
    { texto: 'Veja os rótulos de SELinux dos arquivos', comando: 'ls -Z /var/www/html', combina: /^ls\s+-\w*Z\w*\s+\/var\/www\/html/ },
    { texto: 'Procure a negação no log de auditoria', comando: 'sudo ausearch -m avc -ts recent', combina: /^sudo\s+(ausearch\s+-m\s+avc|grep\s+.*AVC|sealert)/ },
    { texto: 'Devolva o rótulo certo à pasta', comando: 'sudo restorecon -Rv /var/www/html', combina: /^sudo\s+restorecon\s+.*\/var\/www\/html/ },
    { texto: 'Teste de novo', comando: 'curl -I http://localhost/relatorio.html', combina: /^curl\s+.*localhost\/relatorio\.html/ },
    { texto: 'Agora o SSH: veja quem o fail2ban bloqueou', comando: 'sudo fail2ban-client status sshd', combina: /^sudo\s+fail2ban-client\s+status\s+sshd/ },
    { texto: 'Desbloqueie o colega', comando: 'sudo fail2ban-client set sshd unbanip 10.0.2.77', combina: /^sudo\s+fail2ban-client\s+set\s+sshd\s+unbanip\s+10\.0\.2\.77/ },
  ],
})

export const aulaSeguranca: Aula = {
  id: 'seguranca',
  numero: 4,
  titulo: 'Segurança básica',
  resumo: 'As camadas que todo servidor deveria ter, e como não brigar com elas.',
  aprende: ['atualizações automáticas de segurança', 'SSH sem senha e sem root', 'fail2ban', 'SELinux: modos, rótulos e o audit.log', 'AppArmor no Ubuntu'],
  minutos: 14,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>
  ),
  antes: ['ssh-avancado', 'firewall'],
  secoes: [
    {
      id: 'camadas', titulo: 'Camadas',
      conteudo: (
        <>
          <p>Nenhuma medida resolve tudo; cada uma fecha um tipo de ataque. Quem segura cada ameaça?</p>
          <Classificar
            instrucao="Qual camada protege contra isto?"
            grupos={[
              { id: 'upd', nome: 'atualizações automáticas', cor: '#5FC48A' },
              { id: 'ssh', nome: 'SSH só com chave', cor: '#7DA3C8' },
              { id: 'f2b', nome: 'fail2ban', cor: '#F2C14E' },
              { id: 'mac', nome: 'SELinux / AppArmor', cor: '#FF6B1A' },
            ]}
            itens={[
              { texto: 'Uma falha publicada ontem no OpenSSL', grupo: 'upd', explica: 'O pacote corrigido sai em horas; o unattended-upgrades ou o dnf-automatic aplicam sozinhos.' },
              { texto: 'Robôs testando senhas como "admin123" o dia inteiro', grupo: 'ssh', explica: 'Sem login por senha, não há o que adivinhar.' },
              { texto: 'Milhares de tentativas enchendo o log e gastando CPU', grupo: 'f2b', explica: 'Bloqueia o IP no firewall depois de algumas falhas.' },
              { texto: 'Um plugin do site invadido tentando ler /etc/shadow', grupo: 'mac', explica: 'Mesmo como root, o processo do servidor web só acessa o que a política permite.' },
              { texto: 'O servidor web comprometido tentando abrir conexão para fora', grupo: 'mac', explica: 'O SELinux limita até as portas que o processo pode usar.' },
            ]}
          />
        </>
      ),
    },
    {
      id: 'updates', titulo: 'Atualizações sem esperar por você',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td>Debian</td><td><code>apt install unattended-upgrades</code> e confira <code>/etc/apt/apt.conf.d/20auto-upgrades</code>; por padrão, aplica só as de segurança</td></tr>
            <tr><td>Rocky</td><td><code>dnf install dnf-automatic</code>, <code>upgrade_type = security</code> e <code>apply_updates = yes</code> em <code>/etc/dnf/automatic.conf</code>, depois <code>systemctl enable --now dnf-automatic.timer</code></td></tr>
            <tr><td>Kernel</td><td>só vale depois do reboot: <code>needrestart</code> (Debian) ou <code>needs-restarting -r</code> (Rocky) dizem se precisa</td></tr>
          </tbody>
        </table>
      ),
    },
    { id: 'fail2ban', titulo: 'fail2ban', conteudo: (<><p>Seja o atacante por um momento:</p><Fail2ban /></>) },
    {
      id: 'selinux', titulo: 'SELinux sem medo',
      conteudo: (
        <>
          <p>No Rocky, o SELinux vem ligado (<i>enforcing</i>). Cada processo e cada arquivo têm um <b>rótulo</b>, e a política diz qual rótulo de processo pode mexer em qual rótulo de arquivo. Ele age depois das permissões Unix: mesmo com <code>chmod 777</code>, a política pode negar.</p>
          <Rotulos />
          <p className="vis-nota alerta">"Desliga o SELinux" (setenforce 0) não é correção: é tirar a proteção para não ler o log. Use permissive só por alguns minutos, para confirmar que é ele, e depois corrija o rótulo. No Ubuntu, o mesmo papel é do AppArmor (<code>aa-status</code>, logs com "apparmor=DENIED").</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Controle de acesso obrigatório', 'AppArmor (Ubuntu), nenhum ativo por padrão no Debian', 'SELinux enforcing'],
    ['Atualizações automáticas', 'unattended-upgrades', 'dnf-automatic'],
    ['Log de autenticação', '/var/log/auth.log', '/var/log/secure'],
    ['fail2ban', 'apt install fail2ban', 'dnf install fail2ban (EPEL)'],
    ['Ver negações', 'journalctl | grep apparmor=DENIED', 'ausearch -m avc  ·  sealert -a /var/log/audit/audit.log'],
  ],
  investigacoes: [
    {
      titulo: 'O site mudou de pasta e só dá 403',
      sintoma: 'Movemos o site para um disco novo, em /dados/site, e ajustamos o root no nginx. Permissões 755 em tudo. Só dá 403.',
      quem: 'Thiago, desenvolvimento',
      etapas: [
        {
          pergunta: 'O que o nginx diz?',
          opcoes: [
            { cmd: 'sudo tail -1 /var/log/nginx/error.log', saida: '[error] 2201#2201: *7 open() "/dados/site/index.html" failed (13: Permission denied)', nota: '"Permission denied" com permissões abertas: cheiro de SELinux.', certa: true },
          ],
        },
        {
          pergunta: 'Qual o rótulo da pasta nova?',
          opcoes: [
            { cmd: 'ls -Zd /dados/site', saida: 'system_u:object_r:default_t:s0 /dados/site', nota: 'default_t: a política não sabe o que é essa pasta, e o nginx não pode ler.', certa: true },
          ],
        },
        {
          pergunta: 'O restorecon resolve?',
          opcoes: [
            { cmd: 'sudo restorecon -Rv /dados/site', saida: '', nota: 'Não muda nada: para a política, default_t é o rótulo certo de /dados. É preciso ensinar a regra para esse caminho.', certa: true },
          ],
        },
      ],
      causa: 'Uma pasta fora dos caminhos conhecidos (/var/www) recebe um rótulo genérico, que o processo do servidor web não pode ler.',
      solucao: ["sudo semanage fcontext -a -t httpd_sys_content_t '/dados/site(/.*)?'", 'sudo restorecon -Rv /dados/site', 'curl -I http://localhost/'],
    },
  ],
  cola: [
    ['getenforce  ·  sestatus', 'o SELinux está ligado?'],
    ['ls -Z  ·  ps -eZ', 'rótulos de arquivos e processos'],
    ['sudo ausearch -m avc -ts recent', 'as negações recentes'],
    ['sudo restorecon -Rv caminho', 'reaplicar o rótulo padrão'],
    ["sudo semanage fcontext -a -t tipo 'caminho(/.*)?'", 'regra de rótulo para um caminho novo'],
    ['sudo fail2ban-client status sshd', 'quem está banido'],
    ['sudo fail2ban-client set sshd unbanip IP', 'desbanir'],
  ],
  quiz: [
    { texto: 'O arquivo tem permissão 644, o nginx dá 403 e o audit.log tem "avc: denied". O que fazer?', opcoes: ['chmod 777', 'setenforce 0 de vez', 'Corrigir o rótulo (restorecon)', 'Reinstalar o nginx'], certa: 2, explica: 'O problema é o rótulo, não a permissão Unix.' },
    { texto: 'Por que um arquivo movido com mv do home fica com o rótulo errado?', opcoes: ['O mv apaga o rótulo', 'O mv mantém o rótulo antigo', 'O SELinux não vê arquivos movidos', 'É um bug do nginx'], certa: 1, explica: 'O mv carrega o rótulo; o cp recebe o da pasta de destino.' },
    { texto: 'O fail2ban bloqueia um IP:', opcoes: ['Apagando o usuário', 'Criando uma regra no firewall', 'Desligando o sshd', 'Mudando a porta'], certa: 1, explica: 'E remove a regra depois do bantime.' },
    { texto: 'O que é melhor contra adivinhação de senha no SSH?', opcoes: ['Senha mais longa', 'Mudar a porta', 'Desligar o login por senha e usar chave', 'Só fail2ban'], certa: 2, explica: 'Sem senha, não há o que adivinhar. Os outros ajudam, mas não resolvem.' },
  ],
}
