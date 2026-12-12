import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaSistema } from './praticaShell'
import type { Aula } from './tipos'

// ---------- agora x no boot ----------

const COMANDOS = [
  { c: 'start', agora: true as boolean | undefined, boot: undefined as boolean | undefined, n: 'Sobe agora. No próximo boot, depende de estar habilitado.' },
  { c: 'stop', agora: false, boot: undefined, n: 'Para agora. Se estiver habilitado, volta no próximo boot.' },
  { c: 'restart', agora: true, boot: undefined, n: 'Para e sobe de novo: derruba as conexões abertas.' },
  { c: 'reload', agora: undefined, boot: undefined, n: 'Relê a configuração sem parar (quando o serviço suporta). Ninguém percebe.' },
  { c: 'enable', agora: undefined, boot: true, n: 'Liga no boot, mas não mexe no agora. O erro clássico: dar enable e achar que o serviço subiu.' },
  { c: 'disable', agora: undefined, boot: false, n: 'Desliga no boot. Se está rodando, continua rodando.' },
  { c: 'enable --now', agora: true, boot: true, n: 'Os dois de uma vez: sobe agora e no boot. O mais usado depois de instalar algo.' },
  { c: 'disable --now', agora: false, boot: false, n: 'Para agora e não volta no boot.' },
]

function AgoraBoot() {
  const [agora, setAgora] = useState(false)
  const [boot, setBoot] = useState(false)
  const [ultimo, setUltimo] = useState<string>()
  const [rebootou, setRebootou] = useState(false)
  const rodar = (x: (typeof COMANDOS)[number]) => {
    setRebootou(false)
    if (x.c === 'reload' && !agora) { setUltimo('nginx.service is not active, cannot reload.'); return }
    if (x.agora !== undefined) setAgora(x.agora)
    if (x.boot !== undefined) setBoot(x.boot)
    setUltimo(x.n)
  }
  return (
    <div className="vis agora-boot">
      <div className="ab-grade">
        <div className="ab-botoes">
          {COMANDOS.map((x) => <button key={x.c} className="lx-acao" onClick={() => rodar(x)}><code>sudo systemctl {x.c} nginx</code></button>)}
          <button className="botao pequeno fantasma" onClick={() => { setAgora(boot); setRebootou(true); setUltimo(boot ? 'Depois do reboot, o systemd subiu o nginx porque ele está habilitado.' : 'Depois do reboot, o nginx ficou parado: não estava habilitado. O site caiu e ninguém sabe por quê.') }}>⟳ Simular reboot</button>
        </div>
        <div className="ab-estado">
          <div className={`ab-chave ${agora ? 'on' : ''}`}><span>agora</span><b>{agora ? 'active (running)' : 'inactive (dead)'}</b><em>is-active</em></div>
          <div className={`ab-chave ${boot ? 'on' : ''}`}><span>no boot</span><b>{boot ? 'enabled' : 'disabled'}</b><em>is-enabled</em></div>
          {rebootou && <div className="ab-reboot">acabou de reiniciar</div>}
        </div>
      </div>
      {ultimo && <p className={`lab-evento ${ultimo.includes('caiu') || ultimo.includes('cannot') ? 'ruim' : ''}`}>{ultimo}</p>}
      <p className="vis-nota">São duas chaves independentes: o que está rodando agora e o que sobe quando a máquina liga.</p>
    </div>
  )
}

// ---------- anatomia de uma unit ----------

const UNIT = [
  { l: '[Unit]', t: 'A seção que descreve o serviço e suas relações com os outros.' },
  { l: 'Description=API de relatórios', t: 'O nome que aparece no systemctl status e no journal.' },
  { l: 'After=network-online.target postgresql.service', t: 'Ordem: só sobe depois da rede e do banco. After ordena, mas não obriga o outro a subir.' },
  { l: 'Wants=network-online.target', t: 'Pede que a rede esteja no ar. Requires= seria mais forte: se o outro falhar, este também falha.' },
  { l: '[Service]', t: 'Como rodar o programa.' },
  { l: 'User=relatorios', t: 'Roda como um usuário próprio, sem poder de root. Se for invadido, o estrago fica contido.' },
  { l: 'WorkingDirectory=/opt/relatorios', t: 'A pasta onde o programa começa.' },
  { l: 'ExecStart=/opt/relatorios/venv/bin/python app.py', t: 'O comando que sobe o serviço. Sempre com caminho completo.' },
  { l: 'Restart=on-failure', t: 'Se o programa cair com erro, o systemd sobe de novo sozinho.' },
  { l: 'RestartSec=5', t: 'Espera 5 segundos antes de tentar de novo, para não ficar num laço.' },
  { l: 'MemoryMax=1G', t: 'Limite de memória: passou disso, o systemd mata só este serviço, e não o banco ao lado.' },
  { l: '[Install]', t: 'O que o enable faz.' },
  { l: 'WantedBy=multi-user.target', t: 'O enable cria um link em multi-user.target.wants: no boot normal (com rede, sem tela gráfica), este serviço sobe.' },
]

function Unit() {
  const [i, setI] = useState(7)
  return (
    <div className="vis unit-anat">
      <div className="ua-grade">
        <pre className="ua-arquivo">
          <span className="ua-caminho"># /etc/systemd/system/relatorios.service</span>
          {UNIT.map((u, k) => <button key={k} className={`${k === i ? 'ativa' : ''} ${u.l.startsWith('[') ? 'secao' : ''}`} onClick={() => setI(k)} onMouseEnter={() => setI(k)}>{u.l}</button>)}
        </pre>
        <div className="ua-lado">
          <code>{UNIT[i].l}</code>
          <p>{UNIT[i].t}</p>
        </div>
      </div>
      <p className="vis-nota">Units suas vão em <code>/etc/systemd/system/</code>. As dos pacotes ficam em <code>/lib/systemd/system/</code>: não edite lá, use <code>sudo systemctl edit nginx</code>, que cria um arquivo de ajustes por cima. Depois de mudar uma unit: <code>sudo systemctl daemon-reload</code>.</p>
    </div>
  )
}

// ---------- terminal ----------

const CONF_QUEBRADA = 'server {\n    listen 80;\n    server_name loja.acme.cloud;\n    root /var/www/loja\n    index index.html;\n}\n'

const pratica = praticaSistema({
  abertura: 'Depois de uma mudança na configuração, o site da loja saiu do ar. O nginx não sobe.',
  host: 'web-01',
  arquivos: { '/etc/nginx/sites-enabled/loja': { c: CONF_QUEBRADA, dono: 'root' } },
  servicos: {
    nginx: {
      descricao: 'A high performance web server and a reverse proxy server', ativo: false, habilitado: true,
      processos: [{ user: 'root', cmd: 'nginx: master process /usr/sbin/nginx -g daemon on; master_process on;', cpu: 0, mem: 0.2, rss: 8 }, { user: 'www-data', cmd: 'nginx: worker process', cpu: 0.2, mem: 0.3, rss: 12 }],
      falha: ['nginx: [emerg] invalid number of arguments in "root" directive in /etc/nginx/sites-enabled/loja:4', 'nginx: configuration file /etc/nginx/nginx.conf test failed'],
      quebradoSe: { arquivo: '/etc/nginx/sites-enabled/loja', padrao: /root \/var\/www\/loja\n/ },
      teste: { cmd: 'nginx -t', ok: 'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful', erro: 'nginx: [emerg] invalid number of arguments in "root" directive in /etc/nginx/sites-enabled/loja:4\nnginx: configuration file /etc/nginx/nginx.conf test failed' },
    },
    ssh: { descricao: 'OpenBSD Secure Shell server', ativo: true, habilitado: true, processos: [] },
    cron: { descricao: 'Regular background program processing daemon', ativo: true, habilitado: true },
  },
  journal: [
    { t: 'Dec 12 09:15:02', unit: 'nginx', prio: 6, msg: 'Stopping nginx.service - A high performance web server and a reverse proxy server...' },
    { t: 'Dec 12 09:15:03', unit: 'nginx', prio: 6, msg: 'Starting nginx.service - A high performance web server and a reverse proxy server...' },
    { t: 'Dec 12 09:15:03', unit: 'nginx', prio: 3, msg: 'nginx: [emerg] invalid number of arguments in "root" directive in /etc/nginx/sites-enabled/loja:4' },
    { t: 'Dec 12 09:15:03', unit: 'nginx', prio: 3, msg: "nginx.service: Failed with result 'exit-code'." },
  ],
  tarefas: [
    { texto: 'Veja o estado do nginx', comando: 'systemctl status nginx', combina: /^(sudo\s+)?systemctl\s+status\s+nginx/ },
    { texto: 'Liste os serviços com falha', comando: 'systemctl list-units --failed', combina: /^(sudo\s+)?systemctl\s+(list-units\s+)?--failed/ },
    { texto: 'Leia o log do nginx', comando: 'sudo journalctl -u nginx -n 20', combina: /journalctl\s+.*-u\s+nginx/ },
    { texto: 'Teste a configuração', comando: 'sudo nginx -t', combina: /^sudo\s+nginx\s+-t/ },
    { texto: 'Corrija o ponto e vírgula que falta na linha 4', comando: "sudo sed -i 's|root /var/www/loja$|root /var/www/loja;|' /etc/nginx/sites-enabled/loja", combina: /^sudo\s+(sed\s+-i|nano|vim|vi)\b/ },
    { texto: 'Suba o nginx de novo', comando: 'sudo systemctl restart nginx', combina: /^sudo\s+systemctl\s+(re)?start\s+nginx/ },
    { texto: 'Confira que ele está ativo e habilitado no boot', comando: 'systemctl is-active nginx && systemctl is-enabled nginx', combina: /systemctl\s+is-(active|enabled)/ },
  ],
})

export const aulaSystemd: Aula = {
  id: 'systemd',
  numero: 4,
  titulo: 'Serviços com systemd',
  resumo: 'Subir, parar e consertar serviços, e escrever a unit do seu próprio programa.',
  aprende: ['start, stop, restart e reload', 'enable: o que sobe no boot', 'status e journalctl -u', 'anatomia de uma unit', 'systemctl edit e daemon-reload'],
  minutos: 12,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M12 3v8" /><path d="M7.5 6.2a7.5 7.5 0 1 0 9 0" /></svg>
  ),
  antes: ['processos'],
  secoes: [
    { id: 'chaves', titulo: 'Agora e no boot', conteudo: (<><p>O systemd é o processo número 1: ele sobe, vigia e para os serviços. Todo serviço tem duas chaves. Mexa nelas e depois simule um reboot:</p><AgoraBoot /></>) },
    {
      id: 'status', titulo: 'Lendo o status',
      conteudo: (
        <>
          <pre className="tela-mini vis">{`$ systemctl status nginx
× nginx.service - A high performance web server and a reverse proxy server
     Loaded: loaded (/lib/systemd/system/nginx.service; enabled; preset: enabled)
     Active: failed (Result: exit-code) since Sat 2026-12-12 09:15:03 -03; 2min ago
    Process: 4410 ExecStartPre=/usr/sbin/nginx -t -q (code=exited, status=1/FAILURE)

Dec 12 09:15:03 web-01 nginx[4410]: nginx: [emerg] invalid number of arguments in "root"…
Dec 12 09:15:03 web-01 systemd[1]: Failed to start nginx.service.`}</pre>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><b>Loaded</b></td><td>onde está a unit e se está habilitada (enabled) no boot</td></tr>
              <tr><td><b>Active</b></td><td>o estado agora: active (running), inactive (dead) ou failed, e desde quando</td></tr>
              <tr><td><b>as últimas linhas</b></td><td>o fim do log do serviço. Para ver mais: <code>journalctl -u nginx</code></td></tr>
            </tbody>
          </table>
        </>
      ),
    },
    { id: 'unit', titulo: 'Escrevendo uma unit', conteudo: (<><p>Para o seu próprio programa virar um serviço (subir no boot, reiniciar se cair, ter log), basta um arquivo de texto. Passe pelas linhas:</p><Unit /></>) },
    {
      id: 'qual', titulo: 'Qual comando?',
      conteudo: (
        <Classificar
          instrucao="Escolha o comando para cada situação."
          grupos={[
            { id: 'reload', nome: 'reload', cor: '#5FC48A' },
            { id: 'restart', nome: 'restart', cor: '#FF6B1A' },
            { id: 'daemon', nome: 'daemon-reload', cor: '#7DA3C8' },
            { id: 'enable', nome: 'enable --now', cor: '#F2C14E' },
          ]}
          itens={[
            { texto: 'Mudou um site no nginx e não quer derrubar quem está navegando', grupo: 'reload', explica: 'O nginx relê a configuração sem fechar conexões. Teste antes com nginx -t.' },
            { texto: 'Editou o arquivo .service de uma unit', grupo: 'daemon', explica: 'O systemd guarda as units em memória: precisa reler. Depois, restart no serviço.' },
            { texto: 'Acabou de instalar o PostgreSQL no Rocky', grupo: 'enable', explica: 'No Rocky nada sobe sozinho depois de instalar.' },
            { texto: 'Atualizou a versão do programa da API', grupo: 'restart', explica: 'Um programa novo só entra em uso depois de reiniciar o processo.' },
          ]}
        />
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Units dos pacotes', '/lib/systemd/system/', '/usr/lib/systemd/system/'],
    ['Units suas e ajustes', '/etc/systemd/system/', '/etc/systemd/system/'],
    ['Serviço sobe ao instalar o pacote?', 'sim', 'não (enable --now)'],
    ['Nome do serviço SSH', 'ssh', 'sshd'],
    ['Servidor web padrão', 'nginx ou apache2', 'nginx ou httpd'],
  ],
  investigacoes: [
    {
      titulo: 'Depois do reboot, a API não voltou',
      sintoma: 'Teve manutenção na madrugada, reiniciaram o servidor e a API de relatórios não subiu. Ontem ela estava rodando normalmente.',
      quem: 'Bruno, desenvolvimento',
      etapas: [
        {
          pergunta: 'O que o systemd diz?',
          opcoes: [
            { cmd: 'systemctl status relatorios', saida: '○ relatorios.service - API de relatórios\n     Loaded: loaded (/etc/systemd/system/relatorios.service; disabled; preset: enabled)\n     Active: inactive (dead)', nota: 'Não falhou: simplesmente não foi iniciada. E o Loaded diz "disabled": não está ligada no boot.', certa: true },
          ],
        },
        {
          pergunta: 'Como ela estava rodando ontem, então?',
          opcoes: [
            { cmd: "sudo grep relatorios /var/log/auth.log | tail -2", saida: 'Dec 10 16:02:11 app-01 sudo:   bruno : COMMAND=/usr/bin/systemctl daemon-reload\nDec 10 16:02:15 app-01 sudo:   bruno : COMMAND=/usr/bin/systemctl start relatorios', nota: 'Alguém criou a unit e deu start, mas nunca enable. Funcionou até o primeiro reboot.', certa: true },
          ],
        },
        {
          pergunta: 'A correção:',
          opcoes: [
            { cmd: 'sudo systemctl enable --now relatorios', saida: 'Created symlink /etc/systemd/system/multi-user.target.wants/relatorios.service → /etc/systemd/system/relatorios.service.', nota: 'Sobe agora e em todo boot daqui para frente.', certa: true },
          ],
        },
      ],
      causa: 'A unit foi iniciada com start, mas nunca habilitada com enable. No reboot, o systemd não tinha por que subir a API.',
      solucao: ['sudo systemctl enable --now relatorios', 'systemctl is-enabled relatorios   # enabled'],
    },
  ],
  cola: [
    ['systemctl status nome', 'estado e últimas linhas do log'],
    ['sudo systemctl start · stop · restart nome', 'agora'],
    ['sudo systemctl reload nome', 'reler a configuração sem parar'],
    ['sudo systemctl enable --now nome', 'agora e no boot'],
    ['systemctl list-units --failed', 'o que está quebrado'],
    ['journalctl -u nome -n 50', 'o log de um serviço'],
    ['sudo systemctl edit nome', 'ajustar uma unit de pacote'],
    ['sudo systemctl daemon-reload', 'depois de mexer numa unit'],
  ],
  quiz: [
    { texto: 'Deu "sudo systemctl enable nginx". O nginx está rodando agora?', opcoes: ['Sim', 'Não necessariamente: enable só liga no boot', 'Só depois de daemon-reload', 'Só se for Rocky'], certa: 1, explica: 'Para os dois: enable --now.' },
    { texto: 'Qual a diferença entre restart e reload?', opcoes: ['Nenhuma', 'restart para e sobe o processo; reload só relê a configuração', 'reload reinicia a máquina', 'restart só funciona no boot'], certa: 1, explica: 'reload não derruba conexões, mas nem todo serviço suporta.' },
    { texto: 'Onde ver por que um serviço falhou ao subir?', opcoes: ['ps aux', 'systemctl status e journalctl -u', '/etc/fstab', 'free -h'], certa: 1, explica: 'O status mostra as últimas linhas; o journalctl -u mostra o log inteiro do serviço.' },
    { texto: 'Editou /etc/systemd/system/api.service. O que fazer antes do restart?', opcoes: ['Nada', 'sudo systemctl daemon-reload', 'Reiniciar a máquina', 'sudo systemctl enable api'], certa: 1, explica: 'O systemd precisa reler as units do disco.' },
  ],
}
