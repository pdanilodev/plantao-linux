import { useMemo, useState } from 'react'
import { Classificar } from './Interativos'
import { praticaShell } from './praticaShell'
import { ShellAula, type ArquivoInicial } from './shell'
import type { Aula } from './tipos'

// Um servidor pequeno, com datas e tamanhos variados, para o montador de find.
const ARQUIVOS: Record<string, ArquivoInicial | string> = {
  '/etc/nginx/nginx.conf': { c: 'worker_processes auto;\n', dias: 40 },
  '/etc/nginx/sites-enabled/loja.conf': { c: 'server { listen 80; server_name loja.acme.cloud; }\n', dias: 0 },
  '/etc/ssh/sshd_config': { c: 'Port 22\n', dias: 120 },
  '/etc/fstab': { c: 'UUID=1a2b / ext4 defaults 0 1\n', dias: 300 },
  '/etc/hosts': { c: '127.0.0.1 localhost\n', dias: 0 },
  '/var/log/syslog': { c: 'x', tam: 48_000_000, dias: 0 },
  '/var/log/syslog.1': { c: 'x', tam: 52_000_000, dias: 1 },
  '/var/log/nginx/access.log': { c: 'x', tam: 310_000_000, dias: 0 },
  '/var/log/nginx/access.log.1.gz': { c: 'x', tam: 21_000_000, dias: 1 },
  '/var/log/nginx/error.log': { c: 'x', tam: 90_000, dias: 0 },
  '/srv/loja/app.py': { c: 'print("loja")\n', dias: 3 },
  '/srv/loja/.env': { c: 'DB_PASS=troque\n', dias: 3, dono: 'www-data' },
  '/srv/loja/dump-antigo.sql': { c: 'x', tam: 1_400_000_000, dias: 200 },
  '/home/marina/backup.tar.gz': { c: 'x', tam: 830_000_000, dias: 60, dono: 'marina' },
  '/home/marina/notas.txt': { c: 'ver erro do nginx\n', dias: 2, dono: 'marina' },
  '/tmp/sess_8812': { c: 'x', tam: 200, dias: 9 },
}

const FILTROS = [
  { id: 'name', rotulo: '-name "*.conf"', arg: '-name "*.conf"', d: 'Pelo nome. Use aspas: sem elas, o shell expandiria o * antes do find ver.' },
  { id: 'type', rotulo: '-type f', arg: '-type f', d: 'Só arquivos comuns (d para diretórios, l para links).' },
  { id: 'size', rotulo: '-size +100M', arg: '-size +100M', d: 'Maiores que 100M. Use - para "menor que": -size -1k.' },
  { id: 'mtime', rotulo: '-mtime -1', arg: '-mtime -1', d: 'Modificados há menos de 1 dia. +30 seria "há mais de 30 dias".' },
  { id: 'user', rotulo: '-user marina', arg: '-user marina', d: 'Pelo dono do arquivo.' },
]
const ONDE = ['/', '/etc', '/var/log', '/srv', '/home']

function MontadorFind() {
  const [onde, setOnde] = useState('/')
  const [ativos, setAtivos] = useState<string[]>(['type', 'size'])
  const [ls, setLs] = useState(false)
  const sh = useMemo(() => new ShellAula({ cwd: '/root', arquivos: ARQUIVOS }), [])
  const args = FILTROS.filter((f) => ativos.includes(f.id)).map((f) => f.arg)
  const cmd = `find ${onde} ${args.join(' ')}${ls ? ' -exec ls -lh {} \\;' : ''}`.replace(/\s+/g, ' ').trim()
  const saida = sh.rodar(`find ${onde} ${args.join(' ')}`).trimEnd()
  const linhas = saida ? saida.split('\n') : []
  const detalhe = ls && linhas.length ? sh.rodar(`ls -lh ${linhas.filter((l) => !l.startsWith('find:')).join(' ')}`).trimEnd() : ''
  const ultimo = FILTROS.filter((f) => ativos.includes(f.id)).pop()

  return (
    <div className="vis montador-find">
      <div className="mf-linha">
        <span className="mf-cmd">find</span>
        <select value={onde} onChange={(e) => setOnde(e.target.value)} aria-label="Onde procurar">{ONDE.map((o) => <option key={o}>{o}</option>)}</select>
        {FILTROS.map((f) => (
          <button key={f.id} className={`mf-filtro ${ativos.includes(f.id) ? 'ativo' : ''}`} onClick={() => setAtivos(ativos.includes(f.id) ? ativos.filter((x) => x !== f.id) : [...ativos, f.id])}>{f.rotulo}</button>
        ))}
        <button className={`mf-filtro acao ${ls ? 'ativo' : ''}`} onClick={() => setLs(!ls)}>-exec ls -lh {'{}'} \;</button>
      </div>
      <pre className="tela-mini">{`$ ${cmd}\n${(ls ? detalhe : saida) || '(nada encontrado)'}`}</pre>
      <p className="lab-evento">{ultimo ? ultimo.d : 'Sem filtros, o find lista tudo o que existe abaixo do ponto de partida.'} {args.length > 1 && 'Vários filtros juntos valem todos ao mesmo tempo (E).'}</p>
      <p className="vis-nota">{linhas.length} {linhas.length === 1 ? 'resultado' : 'resultados'}. O <code>-exec</code> roda um comando para cada arquivo achado; o <code>{'{}'}</code> vira o nome do arquivo. O <code>-delete</code> também existe, mas rode sempre sem ele primeiro para ver a lista.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaShell({
  abertura: 'O disco do servidor da loja está enchendo e alguém mexeu numa configuração ontem. Encontre os culpados.',
  cwd: '/root',
  host: 'loja-01',
  arquivos: ARQUIVOS,
  tarefas: [
    { texto: 'Ache os arquivos .conf em /etc', comando: 'find /etc -name "*.conf"', combina: /^find\s+\/etc\s+.*-name/ },
    { texto: 'Ache arquivos maiores que 500M no sistema', comando: 'find / -type f -size +500M', combina: /^find\s+\/\s+.*-size\s+\+/ },
    { texto: 'Veja o que mudou em /etc no último dia', comando: 'find /etc -mtime -1', combina: /^find\s+\/etc\s+.*-mtime\s+-/ },
    { texto: 'Ache os arquivos da marina', comando: 'find /home -user marina', combina: /-user\s+marina/ },
    { texto: 'Descubra onde está o programa python3', comando: 'which python3', combina: /^(which|type|command -v)\s+python3/ },
    { texto: 'Procure "nginx" dentro dos arquivos de /home', comando: 'grep -r nginx /home', combina: /^grep\s+-\w*r/ },
  ],
})

export const aulaEncontrar: Aula = {
  id: 'encontrar',
  numero: 7,
  titulo: 'Encontrar arquivos',
  resumo: 'Achar o arquivo gigante, a configuração que mudou ontem e o programa que está rodando de verdade.',
  aprende: ['find por nome, tipo, tamanho, data e dono', '-exec e -delete', 'locate e o índice', 'which e type', 'grep -r para procurar dentro'],
  minutos: 10,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="10" cy="10" r="6" /><path d="m14.5 14.5 6 6" /></svg>
  ),
  antes: ['pipes'],
  secoes: [
    { id: 'find', titulo: 'Montando um find', conteudo: (<><p>O <code>find</code> anda pelas pastas a partir de um ponto e testa cada arquivo contra os filtros. Combine os filtros e veja o resultado num servidor de verdade:</p><MontadorFind /></>) },
    {
      id: 'qual', titulo: 'find, locate, which ou grep?',
      conteudo: (
        <>
          <p>Cada um procura de um jeito diferente. Para cada pergunta:</p>
          <Classificar
            instrucao="Escolha a ferramenta."
            grupos={[
              { id: 'find', nome: 'find', cor: '#FF6B1A' },
              { id: 'locate', nome: 'locate', cor: '#F2C14E' },
              { id: 'which', nome: 'which / type', cor: '#7DA3C8' },
              { id: 'grep', nome: 'grep -r', cor: '#5FC48A' },
            ]}
            itens={[
              { texto: 'Arquivos com mais de 1G', grupo: 'find', explica: 'Só o find filtra por tamanho, data e dono, porque olha cada arquivo na hora.' },
              { texto: 'Onde está um arquivo chamado nginx.conf, rápido', grupo: 'locate', explica: 'O locate consulta um índice: responde na hora, mas só conhece o que existia quando o índice foi atualizado (updatedb).' },
              { texto: 'Qual python roda quando digito python3?', grupo: 'which', explica: 'which mostra o caminho encontrado no PATH. type diz também se é alias ou embutido.' },
              { texto: 'Em que arquivo de /etc aparece "8080"?', grupo: 'grep', explica: 'Procurar dentro dos arquivos é o trabalho do grep -r. Com -l, mostra só os nomes.' },
              { texto: 'Configurações mudadas nas últimas 24 horas', grupo: 'find', explica: 'find /etc -mtime -1' },
              { texto: 'Um arquivo criado agora há pouco', grupo: 'find', explica: 'O locate não acharia: o índice é atualizado uma vez por dia. O find olha o disco agora.' },
            ]}
          />
        </>
      ),
    },
    {
      id: 'cuidados', titulo: 'Dois cuidados',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>find / ... 2&gt;/dev/null</code></td><td>Como usuário comum, o find encontra pastas que não pode abrir e enche a tela de "Permission denied". Esconda os erros ou use sudo.</td></tr>
            <tr><td><code>find /tmp -mtime +7 -delete</code></td><td>Rode primeiro sem o <code>-delete</code>, confira a lista, e só então apague. O -delete não pede confirmação.</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['locate', 'plocate (sudo apt install plocate)', 'plocate ou mlocate (sudo dnf install plocate)'],
    ['Atualizar o índice do locate', 'sudo updatedb (também roda sozinho todo dia)', 'sudo updatedb'],
    ['find, which, grep', 'iguais', 'iguais'],
  ],
  investigacoes: [
    {
      titulo: 'O site da loja mudou sozinho',
      sintoma: 'Desde ontem o site da loja responde com outro domínio. Ninguém admite ter mexido em nada.',
      quem: 'Bruno, infraestrutura',
      etapas: [
        {
          pergunta: 'Onde começar?',
          opcoes: [
            { cmd: 'find /etc -mtime -1 -type f', saida: '/etc/nginx/sites-enabled/loja.conf\n/etc/hosts', nota: 'Dois arquivos de configuração mudaram nas últimas 24h. Um deles é justamente o site da loja.', certa: true },
            { cmd: 'locate loja.conf', saida: '/etc/nginx/sites-enabled/loja.conf', nota: 'Mostra onde está o arquivo, mas não diz se ele mudou.' },
          ],
        },
        {
          pergunta: 'Quando exatamente e o que tem nele?',
          opcoes: [
            { cmd: 'ls -l /etc/nginx/sites-enabled/loja.conf && cat /etc/nginx/sites-enabled/loja.conf', saida: '-rw-r--r-- 1 root root 52 Dec 10 22:41 /etc/nginx/sites-enabled/loja.conf\nserver { listen 80; server_name loja-teste.acme.cloud; }', nota: 'Mudou às 22:41 de ontem, e o server_name foi trocado para o de teste.', certa: true },
          ],
        },
        {
          pergunta: 'Como descobrir quem estava logado nesse horário?',
          opcoes: [
            { cmd: "grep 'Dec 10 22:' /var/log/auth.log | grep sudo", saida: 'Dec 10 22:40:58 loja-01 sudo: rafael : TTY=pts/1 ; PWD=/home/rafael ; USER=root ; COMMAND=/usr/bin/vim /etc/nginx/sites-enabled/loja.conf', nota: 'O sudo registra cada comando. O estagiário editou o arquivo do site de produção achando que era o de teste.', certa: true },
          ],
        },
      ],
      causa: 'Uma edição manual às 22:41 trocou o server_name do site de produção. O find -mtime achou o arquivo, e o auth.log mostrou quem foi.',
      solucao: ['find /etc -mtime -1 -type f', 'ls -l arquivo   # o horário exato', "grep 'sudo' /var/log/auth.log   # quem rodou o quê", 'corrigir o server_name e: sudo nginx -t && sudo systemctl reload nginx'],
    },
  ],
  cola: [
    ['find /etc -name "*.conf"', 'por nome (com aspas)'],
    ['find / -type f -size +1G 2>/dev/null', 'arquivos grandes'],
    ['find /etc -mtime -1', 'modificados no último dia'],
    ['find /home -user marina', 'por dono'],
    ['find /tmp -mtime +7 -delete', 'apagar antigos (teste sem -delete antes)'],
    ['find . -name "*.log" -exec ls -lh {} \\;', 'rodar um comando em cada um'],
    ['locate nome  ·  sudo updatedb', 'busca rápida pelo índice'],
    ['which cmd  ·  type cmd', 'qual programa roda'],
    ['grep -rl texto /etc', 'arquivos que contêm o texto'],
  ],
  quiz: [
    { texto: 'Por que usar aspas em find -name "*.log"?', opcoes: ['Por estilo', 'Para o shell não expandir o * antes do find', 'O find exige', 'Para ignorar maiúsculas'], certa: 1, explica: 'Sem aspas, se houver .log na pasta atual, o shell troca *.log pelos nomes, e o find recebe outra coisa.' },
    { texto: 'Você criou um arquivo agora e o locate não acha. Por quê?', opcoes: ['O arquivo está oculto', 'O índice do locate ainda não foi atualizado', 'Falta sudo', 'O locate só acha diretórios'], certa: 1, explica: 'O locate consulta um índice. Rode sudo updatedb, ou use o find.' },
    { texto: 'find /var -mtime +30 encontra arquivos:', opcoes: ['Modificados nos últimos 30 dias', 'Modificados há mais de 30 dias', 'Com mais de 30 MB', 'Criados há 30 minutos'], certa: 1, explica: '+30 é "mais de 30 dias atrás"; -30 seria "menos de 30 dias".' },
    { texto: 'Qual comando mostra em que arquivos de /etc aparece "8080"?', opcoes: ['find /etc 8080', 'grep -rl 8080 /etc', 'locate 8080', 'which 8080'], certa: 1, explica: 'O grep -r procura dentro dos arquivos; -l lista só os nomes.' },
  ],
}
