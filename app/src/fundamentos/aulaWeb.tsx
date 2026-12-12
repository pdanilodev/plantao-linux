import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaServicos } from './praticaShell'
import type { Aula } from './tipos'

// ---------- qual server, qual location ----------

const CONF = [
  { t: 'server {', bloco: 'loja' },
  { t: '    listen 80;', bloco: 'loja' },
  { t: '    server_name loja.acme.cloud;', bloco: 'loja', nome: 'loja.acme.cloud' },
  { t: '    root /srv/loja;', bloco: 'loja' },
  { t: '    location / {', bloco: 'loja', loc: '/' },
  { t: '        try_files $uri $uri/ =404;', bloco: 'loja', loc: '/' },
  { t: '    }', bloco: 'loja', loc: '/' },
  { t: '    location /api/ {', bloco: 'loja', loc: '/api/' },
  { t: '        proxy_pass http://127.0.0.1:3000;', bloco: 'loja', loc: '/api/' },
  { t: '    }', bloco: 'loja', loc: '/api/' },
  { t: '}', bloco: 'loja' },
  { t: '', bloco: '' },
  { t: 'server {', bloco: 'padrao' },
  { t: '    listen 80 default_server;', bloco: 'padrao' },
  { t: '    server_name _;', bloco: 'padrao' },
  { t: '    root /var/www/html;', bloco: 'padrao' },
  { t: '}', bloco: 'padrao' },
]

const PEDIDOS = [
  { rotulo: 'loja.acme.cloud/', host: 'loja.acme.cloud', path: '/' },
  { rotulo: 'loja.acme.cloud/api/produtos', host: 'loja.acme.cloud', path: '/api/produtos' },
  { rotulo: 'loja.acme.cloud/promo.html', host: 'loja.acme.cloud', path: '/promo.html' },
  { rotulo: 'http://203.0.113.10/ (pelo IP)', host: '203.0.113.10', path: '/' },
]

function VirtualHosts() {
  const [p, setP] = useState(PEDIDOS[0])
  const [api, setApi] = useState(true)
  const bloco = p.host === 'loja.acme.cloud' ? 'loja' : 'padrao'
  const loc = bloco === 'loja' ? (p.path.startsWith('/api/') ? '/api/' : '/') : undefined
  const res = bloco === 'padrao' ? { cod: '200', txt: 'a página padrão "Welcome to nginx!" de /var/www/html: nenhum server_name casou, então o default_server respondeu.' }
    : loc === '/api/' ? (api ? { cod: '200', txt: 'repassado para a aplicação na porta 3000, que respondeu.' } : { cod: '502', txt: 'Bad Gateway: o nginx tentou a porta 3000 e ninguém atendeu. O problema é a aplicação, não o nginx.' })
    : p.path === '/promo.html' ? { cod: '404', txt: 'o arquivo /srv/loja/promo.html não existe (try_files terminou em =404).' }
    : { cod: '200', txt: 'arquivo /srv/loja/index.html.' }
  return (
    <div className="vis vhosts">
      <div className="cam-exemplos">{PEDIDOS.map((x) => <button key={x.rotulo} className={p === x ? 'ativo' : ''} onClick={() => setP(x)}>{x.rotulo}</button>)}</div>
      <div className="vh-grade">
        <pre className="tela-mini vh-conf">{CONF.map((l, i) => <span key={i} className={`vh-l ${l.bloco === bloco ? 'vh-ativo' : ''} ${l.bloco === bloco && l.loc === loc ? 'vh-loc' : ''} ${l.nome && l.bloco === bloco ? 'vh-nome' : ''}`}>{l.t || ' '}{'\n'}</span>)}</pre>
        <div className="vh-lado">
          <div className="fw-pacote"><span>pedido</span><code>Host: {p.host} · GET {p.path}</code></div>
          <p className={`lab-evento ${res.cod === '200' ? '' : 'ruim'}`}><b>{res.cod}.</b> {res.txt}</p>
          <label className="vh-api"><input type="checkbox" checked={api} onChange={(e) => setApi(e.target.checked)} /> aplicação da porta 3000 rodando</label>
        </div>
      </div>
      <p className="vis-nota">O nginx escolhe o bloco <code>server</code> pelo cabeçalho Host, que o navegador manda com o nome digitado. Dentro dele, escolhe o <code>location</code> de prefixo mais longo.</p>
    </div>
  )
}

// ---------- terminal ----------

const CONF_LOJA = `server {
    listen 80;
    server_name loja.acme.cloud;

    root /srv/loja
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
    }
}
`

const pratica = praticaServicos({
  abertura: 'A loja nova vai ao ar hoje no web-04 (Debian). O Diego deixou a configuração pronta em sites-available e a aplicação da API instalada como serviço loja-api. Falta publicar.',
  host: 'web-04',
  nginx: true,
  apps: { 3000: { servico: 'loja-api', resposta: '{"produtos": 128, "status": "ok"}' } },
  arquivos: {
    '/etc/nginx/sites-available/loja': CONF_LOJA,
    '/srv/loja/index.html': '<h1>Loja Acme</h1>\n<p>Ofertas de dezembro</p>\n',
  },
  tarefas: [
    { texto: 'Veja os sites disponíveis e os ativos', comando: 'ls /etc/nginx/sites-available /etc/nginx/sites-enabled', combina: /^ls\s+.*sites-(available|enabled)/ },
    { texto: 'Leia a configuração da loja', comando: 'cat /etc/nginx/sites-available/loja', combina: /^(cat|less)\s+.*sites-available\/loja/ },
    { texto: 'Ative o site com um link', comando: 'sudo ln -s /etc/nginx/sites-available/loja /etc/nginx/sites-enabled/', combina: /^sudo\s+ln\s+-s\s+.*sites-available\/loja\s+.*sites-enabled/ },
    { texto: 'Teste a configuração antes de aplicar', comando: 'sudo nginx -t', combina: /^sudo\s+nginx\s+-t/ },
    { texto: 'Corrija a linha que o nginx apontou', comando: "sudo sed -i 's|root /srv/loja$|root /srv/loja;|' /etc/nginx/sites-available/loja", combina: /^sudo\s+sed\s+-i\s+.*root.*\/srv\/loja;.*sites-available\/loja/ },
    { texto: 'Teste de novo', comando: 'sudo nginx -t', combina: /^sudo\s+nginx\s+-t/ },
    { texto: 'Aplique sem derrubar ninguém', comando: 'sudo systemctl reload nginx', combina: /^sudo\s+(systemctl\s+reload\s+nginx|nginx\s+-s\s+reload)/ },
    { texto: 'Peça a página como se fosse o navegador', comando: "curl -H 'Host: loja.acme.cloud' http://localhost/", combina: /^curl\s+.*Host:\s*loja\.acme\.cloud.*localhost\/?$/ },
    { texto: 'Agora a API', comando: "curl -H 'Host: loja.acme.cloud' http://localhost/api/produtos", combina: /^curl\s+.*Host:\s*loja\.acme\.cloud.*\/api\// },
    { texto: 'Veja o que o nginx registrou', comando: 'sudo tail -n 1 /var/log/nginx/error.log', combina: /^sudo\s+(tail|cat|less|grep).*\/var\/log\/nginx\/error\.log/ },
    { texto: 'Suba a aplicação', comando: 'sudo systemctl start loja-api', combina: /^sudo\s+systemctl\s+(start|restart)\s+loja-api/ },
    { texto: 'Teste a API de novo', comando: "curl -H 'Host: loja.acme.cloud' http://localhost/api/produtos", combina: /^curl\s+.*Host:\s*loja\.acme\.cloud.*\/api\// },
  ],
})

export const aulaWeb: Aula = {
  id: 'web',
  numero: 1,
  titulo: 'Servidor web com nginx',
  resumo: 'Publicar sites, colocar uma aplicação atrás de um proxy reverso e ler os códigos de erro.',
  aprende: ['nginx e Apache', 'server blocks (virtual hosts)', 'nginx -t antes do reload', 'proxy reverso e o 502', 'HTTPS com Let\'s Encrypt', 'logs de acesso e de erro'],
  minutos: 14,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9" /><path d="m15 15 6 6" /></svg>
  ),
  antes: ['systemd', 'redes'],
  secoes: [
    { id: 'vhosts', titulo: 'Um servidor, vários sites', conteudo: (<><p>Um nginx atende vários sites no mesmo IP. Escolha um pedido e veja quem responde:</p><VirtualHosts /></>) },
    {
      id: 'arquivos', titulo: 'Onde fica cada coisa',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>/etc/nginx/nginx.conf</code></td><td>configuração geral; inclui os sites</td></tr>
            <tr><td><code>sites-available/</code> + link em <code>sites-enabled/</code></td><td>Debian: um arquivo por site, ativado com <code>ln -s</code></td></tr>
            <tr><td><code>conf.d/*.conf</code></td><td>Rocky (e também no Debian): todo .conf ali é carregado</td></tr>
            <tr><td><code>nginx -t</code> · <code>systemctl reload nginx</code></td><td>testar, depois aplicar sem derrubar conexões</td></tr>
            <tr><td><code>/var/log/nginx/access.log</code> · <code>error.log</code></td><td>cada pedido, e o porquê de cada erro</td></tr>
            <tr><td><code>certbot --nginx -d loja.acme.cloud</code></td><td>pede o certificado HTTPS e ajusta o site; renova sozinho por um timer</td></tr>
          </tbody>
        </table>
      ),
    },
    {
      id: 'codigos', titulo: 'Leia o código de erro',
      conteudo: (
        <>
          <p>O código já diz onde procurar. Associe:</p>
          <Classificar
            instrucao="Qual código o usuário vê?"
            grupos={[
              { id: '403', nome: '403 Forbidden', cor: '#F2C14E' },
              { id: '404', nome: '404 Not Found', cor: '#7DA3C8' },
              { id: '502', nome: '502 Bad Gateway', cor: '#F0453A' },
              { id: '504', nome: '504 Gateway Timeout', cor: '#FF6B1A' },
            ]}
            itens={[
              { texto: 'A aplicação atrás do nginx está parada', grupo: '502', explica: 'O nginx tentou conectar e foi recusado: connect() failed (111).' },
              { texto: 'A aplicação está de pé, mas uma consulta ao banco levou 2 minutos', grupo: '504', explica: 'O nginx desistiu de esperar (proxy_read_timeout).' },
              { texto: 'O usuário www-data não consegue ler o arquivo', grupo: '403', explica: 'Permissão: "(13: Permission denied)" no error.log.' },
              { texto: 'O root do site aponta para a pasta errada', grupo: '404', explica: 'O nginx procura o arquivo no lugar errado.' },
              { texto: 'Pasta sem index.html e sem autoindex', grupo: '403', explica: '"directory index … is forbidden".' },
            ]}
          />
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Pacote e serviço', 'nginx', 'nginx'],
    ['Onde ficam os sites', 'sites-available + sites-enabled', 'conf.d/*.conf'],
    ['Usuário do processo', 'www-data', 'nginx'],
    ['Apache', 'apache2, a2ensite, /etc/apache2', 'httpd, /etc/httpd/conf.d'],
    ['Proxy reverso e SELinux', 'não se aplica', 'setsebool -P httpd_can_network_connect 1'],
  ],
  investigacoes: [
    {
      titulo: 'HTTPS fora do ar numa segunda de manhã',
      sintoma: 'Desde a meia-noite, o navegador diz que a conexão com a loja não é segura. Ninguém mexeu em nada.',
      quem: 'Atendimento',
      etapas: [
        {
          pergunta: 'O que o certificado diz?',
          opcoes: [
            { cmd: 'echo | openssl s_client -connect loja.acme.cloud:443 2>/dev/null | openssl x509 -noout -enddate', saida: 'notAfter=Dec 14 02:59:59 2026 GMT', nota: 'Venceu à meia-noite. A renovação automática falhou em silêncio.', certa: true },
            { cmd: 'sudo nginx -t', saida: 'nginx: configuration file /etc/nginx/nginx.conf test is successful', nota: 'A configuração está ok.' },
          ],
        },
        {
          pergunta: 'Por que não renovou?',
          opcoes: [
            { cmd: 'systemctl list-timers certbot.timer', saida: 'NEXT                         LEFT  LAST  PASSED  UNIT           ACTIVATES\n-                            -     -     -       certbot.timer  certbot.service', nota: 'O timer está desligado: alguém o desativou durante um teste em setembro.', certa: true },
            { cmd: 'sudo journalctl -u certbot -n 2', saida: '-- No entries --', nota: 'Nem tentou renovar.' },
          ],
        },
      ],
      causa: 'O timer do certbot foi desligado. O certificado de 90 dias venceu sem renovação.',
      solucao: ['sudo certbot renew', 'sudo systemctl enable --now certbot.timer', 'sudo certbot renew --dry-run   # testar a renovação', 'monitorar a validade do certificado (alerta com 15 dias de antecedência)'],
    },
  ],
  cola: [
    ['sudo nginx -t', 'testar a configuração'],
    ['sudo systemctl reload nginx', 'aplicar sem derrubar conexões'],
    ['sudo ln -s /etc/nginx/sites-available/x /etc/nginx/sites-enabled/', 'ativar um site (Debian)'],
    ["curl -H 'Host: site' http://localhost/", 'testar um site pelo nome, do próprio servidor'],
    ['curl -I https://site', 'só os cabeçalhos'],
    ['sudo tail -f /var/log/nginx/error.log', 'acompanhar os erros'],
    ['sudo certbot --nginx -d site', 'HTTPS com Let\'s Encrypt'],
  ],
  quiz: [
    { texto: 'Depois de editar um site no nginx, o primeiro comando é:', opcoes: ['systemctl restart nginx', 'nginx -t', 'reboot', 'certbot renew'], certa: 1, explica: 'Testar antes. Um restart com erro derruba todos os sites.' },
    { texto: 'O site dá 502 Bad Gateway. Onde olhar primeiro?', opcoes: ['No DNS', 'Na aplicação atrás do proxy', 'No certificado', 'No firewall do cliente'], certa: 1, explica: 'O nginx está de pé; quem não respondeu foi o upstream.' },
    { texto: 'Dois sites no mesmo IP. Como o nginx sabe qual mostrar?', opcoes: ['Pela porta', 'Pelo cabeçalho Host', 'Pelo IP do cliente', 'Pelo primeiro arquivo'], certa: 1, explica: 'O server_name é comparado com o Host do pedido.' },
    { texto: 'reload x restart no nginx:', opcoes: ['São iguais', 'reload aplica a configuração sem derrubar conexões', 'restart é mais seguro', 'reload só serve para o Apache'], certa: 1, explica: 'O reload sobe processos novos com a configuração nova e deixa os antigos terminarem.' },
  ],
}
