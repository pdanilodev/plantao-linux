import { useState } from 'react'
import { Classificar } from './Interativos'
import type { Aula } from './tipos'

// ---------- explorador de du ----------

interface Pasta {
  nome: string
  tam: number // GB
  filhos?: Pasta[]
  nota?: string
}

const RAIZ: Pasta = {
  nome: '/', tam: 47.3,
  filhos: [
    { nome: 'var', tam: 33.9, filhos: [
      { nome: 'log', tam: 24.6, filhos: [
        { nome: 'nginx', tam: 19.8, filhos: [
          { nome: 'access.log', tam: 18.9, nota: 'Um arquivo de log de 19G, sem nenhum .gz ao lado: o logrotate não está girando este log. Resolver o espaço hoje é esvaziar com truncate; resolver de vez é corrigir o logrotate.' },
          { nome: 'error.log', tam: 0.9 },
        ] },
        { nome: 'journal', tam: 3.9, nota: 'O journal do systemd. Pode ser reduzido com journalctl --vacuum-size=500M, nunca apagando arquivos à mão.' },
        { nome: 'messages', tam: 0.6 },
        { nome: 'outros', tam: 0.3 },
      ] },
      { nome: 'lib', tam: 8.2, filhos: [
        { nome: 'mysql', tam: 7.4, nota: 'Os dados do banco. Nunca se apaga nada aqui à mão: o espaço se recupera pelo próprio banco.' },
        { nome: 'rpm', tam: 0.5 },
        { nome: 'outros', tam: 0.3 },
      ] },
      { nome: 'cache', tam: 1.1, nota: 'Cache de pacotes e afins. sudo dnf clean all libera com segurança.' },
    ] },
    { nome: 'usr', tam: 6.8, nota: 'Programas e bibliotecas instalados. Só diminui removendo pacotes.' },
    { nome: 'home', tam: 4.1 },
    { nome: 'opt', tam: 1.9 },
    { nome: 'boot', tam: 0.3 },
    { nome: 'outros', tam: 0.3 },
  ],
}

function ExploradorDu() {
  const [caminho, setCaminho] = useState<Pasta[]>([RAIZ])
  const [nota, setNota] = useState<string>()
  const atual = caminho[caminho.length - 1]
  const nomeCaminho = caminho.length === 1 ? '/' : '/' + caminho.slice(1).map((p) => p.nome).join('/')
  const filhos = [...(atual.filhos ?? [])].sort((a, b) => b.tam - a.tam)
  const maior = filhos[0]?.tam ?? 1

  return (
    <div className="vis explorador-du">
      <div className="du-df">
        <code>df -h /</code>
        <span>/dev/mapper/rl-root  50G  <b>47G</b>  3.0G  <b className="ruim">95%</b>  /</span>
      </div>
      <div className="du-migalhas">
        {caminho.map((p, i) => (
          <button key={i} onClick={() => { setCaminho(caminho.slice(0, i + 1)); setNota(undefined) }} disabled={i === caminho.length - 1}>
            {i === 0 ? '/' : p.nome}
          </button>
        ))}
      </div>
      <pre className="tela-mini du-cmd">$ sudo du -xh --max-depth=1 {nomeCaminho} | sort -h</pre>
      <div className="du-lista">
        {filhos.map((f) => (
          <button key={f.nome} className={`du-item ${f.filhos || f.nota ? 'clicavel' : ''}`} disabled={!f.filhos && !f.nota} onClick={() => (f.filhos ? (setCaminho([...caminho, f]), setNota(undefined)) : setNota(f.nota))}>
            <span className="du-tam">{f.tam >= 1 ? `${f.tam.toFixed(1)}G` : `${Math.round(f.tam * 1024)}M`}</span>
            <span className="du-barra"><i style={{ width: `${(f.tam / maior) * 100}%`, background: f.tam > 10 ? 'var(--rosa)' : f.tam > 3 ? 'var(--ambar)' : 'var(--violeta)' }} /></span>
            <span className="du-nome">{f.nome}{f.filhos ? '/' : ''}</span>
            {f.filhos && <span className="du-entrar">abrir →</span>}
          </button>
        ))}
      </div>
      {(nota || atual.nota) && <p className="lab-evento">{nota ?? atual.nota}</p>}
      <p className="vis-nota">O <code>-x</code> faz o du não atravessar para outros discos montados embaixo da pasta, e o <code>sort -h</code> entende os sufixos G e M. Desça sempre pela maior linha.</p>
    </div>
  )
}

// ---------- quando df e du não batem ----------

function ArquivoAberto() {
  const [fase, setFase] = useState<0 | 1 | 2>(0)
  const df = fase < 2 ? '95%' : '57%'
  return (
    <div className="caso">
      <div className="caso-cena">
        <div className="caso-proc">
          <b>nginx</b>
          <span>PID 1234</span>
        </div>
        <div className={`caso-fio ${fase === 2 ? 'solto' : ''}`}>{fase < 2 ? 'fd 5 · escrevendo' : 'fd fechado'}</div>
        <div className={`caso-arq ${fase >= 1 ? 'apagado' : ''} ${fase === 2 ? 'liberado' : ''}`}>
          <b>{fase === 0 ? 'access.log' : fase === 1 ? 'access.log (deleted)' : 'espaço livre'}</b>
          <span>{fase === 2 ? '18,9G devolvidos' : '18,9G no disco'}</span>
        </div>
        <div className="caso-df">df: <b className={fase < 2 ? 'ruim' : 'bom'}>{df}</b></div>
      </div>
      <div className="caso-botoes">
        <button className="botao" disabled={fase !== 0} onClick={() => setFase(1)}>$ sudo rm /var/log/nginx/access.log</button>
        <button className="botao" disabled={fase !== 1} onClick={() => setFase(2)}>$ sudo systemctl reload nginx</button>
        <button className="botao fantasma" onClick={() => setFase(0)}>Recomeçar</button>
      </div>
      <p>
        {fase === 0 && 'O nginx mantém o log aberto e escreve nele o tempo todo. Apague o arquivo e veja o df.'}
        {fase === 1 && 'O nome sumiu e o du não acha mais o arquivo. Mas o df continua em 95%: o nginx ainda segura o arquivo aberto, e o espaço só volta quando o último processo fechar. O sudo lsof +L1 lista esses arquivos.'}
        {fase === 2 && 'Com o reload, o nginx fechou o arquivo velho e abriu um novo. Só agora o espaço voltou. Melhor ainda teria sido não apagar: sudo truncate -s 0 access.log esvazia sem esse problema.'}
      </p>
      {fase === 1 && <pre className="tela-mini">{'$ sudo lsof +L1\nCOMMAND  PID  USER  FD  TYPE  SIZE/OFF     NLINK  NAME\nnginx   1234 nginx   5w  REG  20293468160      0  /var/log/nginx/access.log (deleted)'}</pre>}
    </div>
  )
}

function Inodes() {
  const [ver, setVer] = useState(false)
  return (
    <div className="caso">
      <pre className="tela-mini">{'$ touch /var/lib/php/sessions/teste\ntouch: cannot touch \'/var/lib/php/sessions/teste\': No space left on device\n\n$ df -h /var\nFilesystem      Size  Used Avail Use% Mounted on\n/dev/sdb1        20G  7.9G   11G  42% /var'}</pre>
      {!ver ? (
        <button className="botao principal" onClick={() => setVer(true)}>Ver df -i</button>
      ) : (
        <>
          <pre className="tela-mini alerta">{'$ df -i /var\nFilesystem      Inodes   IUsed IFree IUse% Mounted on\n/dev/sdb1      1310720 1310720     0  100% /var\n\n$ sudo find /var -xdev -type f | cut -d/ -f2-4 | sort | uniq -c | sort -n | tail -3\n   1203 var/lib/mysql\n  18822 var/cache/dnf\n1287455 var/lib/php'}</pre>
          <p>Ainda há 11G livres, mas acabaram os <b>inodes</b>: cada arquivo, por menor que seja, gasta um. Mais de um milhão de sessões PHP velhas consumiram todos. A saída é apagar os arquivos pequenos em massa (<code>find /var/lib/php/sessions -type f -mtime +7 -delete</code>) e corrigir a limpeza automática que deveria fazer isso.</p>
        </>
      )}
    </div>
  )
}

function Escondido() {
  const [fase, setFase] = useState<0 | 1 | 2>(0)
  return (
    <div className="caso">
      <div className="caso-cena esc">
        <div className="esc-raiz">
          <span className="rotulo">disco da raiz · /dados</span>
          <div className="esc-pasta">
            <div className={`esc-arquivos ${fase === 1 ? 'coberto' : ''}`}>backup-0312.tar · backup-0313.tar · backup-0314.tar <b>12G</b></div>
            {fase === 1 && <div className="esc-tampa">disco sdb montado aqui por cima</div>}
          </div>
        </div>
      </div>
      <div className="caso-botoes">
        <button className="botao" disabled={fase !== 0} onClick={() => setFase(1)}>$ sudo mount /dev/sdb1 /dados</button>
        <button className="botao" disabled={fase !== 1} onClick={() => setFase(2)}>$ sudo mount --bind / /mnt/raiz</button>
        <button className="botao fantasma" onClick={() => setFase(0)}>Recomeçar</button>
      </div>
      <p>
        {fase === 0 && 'Durante três noites o disco de backup não montou, e o script gravou os backups na pasta /dados vazia, ou seja, no disco da raiz. Agora monte o disco certo.'}
        {fase === 1 && 'O disco sdb cobriu a pasta. Os 12G gravados antes continuam ocupando a raiz, mas ficaram escondidos debaixo da montagem: o du não enxerga, o df conta.'}
        {fase === 2 && 'Um bind mount mostra a raiz "sem nada montado por cima". Em /mnt/raiz/dados os 12G escondidos aparecem, e dá para movê-los ou apagá-los. Depois, sudo umount /mnt/raiz.'}
      </p>
      {fase === 2 && <pre className="tela-mini">{'$ sudo du -sh /mnt/raiz/dados\n12G\t/mnt/raiz/dados'}</pre>}
    </div>
  )
}

function DfDu() {
  const [aba, setAba] = useState(0)
  const abas = ['Arquivo apagado, mas aberto', 'Acabaram os inodes', 'Escondido sob a montagem']
  return (
    <div className="vis df-du">
      <div className="abas-mini">{abas.map((a, i) => <button key={a} className={aba === i ? 'ativa' : ''} onClick={() => setAba(i)}>{a}</button>)}</div>
      {aba === 0 && <ArquivoAberto />}
      {aba === 1 && <Inodes />}
      {aba === 2 && <Escondido />}
    </div>
  )
}

// ---------- terminal ----------

const pratica: Aula['pratica'] = {
  abertura: 'Alerta: a raiz do db-02 passou de 95%. Ache o que está ocupando, sem apagar nada às cegas.',
  prompt: 'marina@db-02:~$ ',
  tarefas: [
    { texto: 'Veja qual sistema de arquivos está cheio', comando: 'df -h', combina: /^df\s+-h/ },
    { texto: 'Veja as maiores pastas de /var', comando: 'sudo du -xh --max-depth=1 /var | sort -h', combina: /du\s+.*\/var/ },
    { texto: 'Procure arquivos maiores que 1G', comando: 'sudo find / -xdev -type f -size +1G', combina: /find\s+.*-size/ },
    { texto: 'Procure arquivos apagados que ainda ocupam espaço', comando: 'sudo lsof +L1', combina: /lsof\s+\+L1/ },
    { texto: 'Veja quanto o journal ocupa', comando: 'journalctl --disk-usage', combina: /journalctl\s+--disk-usage/ },
    { texto: 'Confira os inodes', comando: 'df -i', combina: /^df\s+-i/ },
  ],
  executar(linha) {
    const l = linha.replace(/^sudo\s+/, '')
    if (/^df\s+-h/.test(l)) return { saida: 'Filesystem           Size  Used Avail Use% Mounted on\n/dev/mapper/rl-root   50G   47G  3.0G  95% /\n/dev/sda2           1014M  301M  714M  30% /boot\n/dev/sda1            599M  7.1M  592M   2% /boot/efi' }
    if (/^df\s+-i/.test(l)) return { saida: 'Filesystem           Inodes  IUsed    IFree IUse% Mounted on\n/dev/mapper/rl-root 26214400 210388 26004012    1% /' }
    if (/^du\s+.*\/var\/log\/nginx/.test(l)) return { saida: '905M\t/var/log/nginx/error.log\n19G\t/var/log/nginx/access.log\n20G\t/var/log/nginx' }
    if (/^du\s+.*\/var\/log/.test(l)) return { saida: '312M\t/var/log/audit\n615M\t/var/log/messages\n3.9G\t/var/log/journal\n20G\t/var/log/nginx\n25G\t/var/log' }
    if (/^du\s+.*\/var/.test(l)) return { saida: '1.1G\t/var/cache\n8.2G\t/var/lib\n25G\t/var/log\n34G\t/var' }
    if (/^du\s+.*\s\/(\s|$|\|)/.test(l + ' ')) return { saida: '304M\t/boot\n1.9G\t/opt\n4.1G\t/home\n6.8G\t/usr\n34G\t/var\n47G\t/' }
    if (/^du\b/.test(l)) return { saida: '(use: sudo du -xh --max-depth=1 /var | sort -h)' }
    if (/^find\s+.*-size/.test(l)) return { saida: '/var/log/nginx/access.log\n/var/lib/mysql/ibdata1\n/var/lib/mysql/binlog.000412' }
    if (/^lsof\s+\+L1/.test(l)) return { saida: '(nenhum arquivo apagado e aberto: o espaço de 47G é todo de arquivos que existem)' }
    if (/^journalctl\s+--disk-usage/.test(l)) return { saida: 'Archived and active journals take up 3.8G in the file system.' }
    if (/^journalctl\s+--vacuum-size/.test(l)) return { saida: 'Vacuuming done, freed 3.3G of archived journals from /var/log/journal/4b1e….' }
    if (/^ls\s+.*\/var\/log\/nginx/.test(l)) return { saida: '-rw-r----- 1 nginx adm 20293468160 Dec 11 10:02 access.log\n-rw-r----- 1 nginx adm   948912640 Dec 11 10:01 error.log' }
    if (/^truncate\s+-s\s*0\s+.*access\.log/.test(l)) return { saida: '(o access.log foi esvaziado: o df volta para 57%)' }
    if (/^rm\b/.test(l)) return { saida: '(no terminal de prática não apagamos nada. Num servidor de verdade, antes de rm pense: algum processo está com esse arquivo aberto? Para logs, prefira truncate -s 0.)' }
    if (/^cat\s+\/etc\/logrotate\.d\/nginx/.test(l)) return { saida: 'cat: /etc/logrotate.d/nginx: No such file or directory\n(achou a causa: não existe regra de rotação para o nginx)' }
    return { saida: `${linha.split(' ')[0]}: este terminal de prática só conhece os comandos da aula. Tente uma das tarefas ao lado.` }
  },
}

export const aulaDiscoCheio: Aula = {
  id: 'disco-cheio',
  numero: 7,
  titulo: 'Disco cheio: diagnóstico',
  resumo: 'Achar o que está enchendo o disco, entender quando df e du não batem e liberar espaço sem quebrar nada.',
  aprende: ['df x du', 'descer pelas pastas com du', 'arquivo apagado mas aberto (lsof +L1)', 'inodes esgotados', 'arquivos escondidos sob montagens', 'o que pode e o que nunca se apaga'],
  minutos: 12,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 6h16v12H4z" /><path d="M4 14h16" /><path d="M8 17h.01M11 17h.01" /></svg>
  ),
  antes: ['disco', 'lvm'],
  secoes: [
    {
      id: 'explorar', titulo: 'Ache o culpado',
      conteudo: (
        <>
          <p>O <code>df</code> diz <b>qual</b> disco está cheio; o <code>du</code> diz <b>o que</b> está ocupando. O método é sempre o mesmo: rodar o du numa pasta, entrar na maior e repetir. Clique para descer e encontre o culpado do db-02.</p>
          <ExploradorDu />
        </>
      ),
    },
    {
      id: 'df-du', titulo: 'Quando df e du não batem',
      conteudo: (
        <>
          <p>Às vezes o df diz 95% e a soma do du dá muito menos. Ou o disco recusa arquivos com espaço sobrando. São três causas clássicas, e cada uma tem o seu jeito de ver:</p>
          <DfDu />
          <p className="vis-nota">Tem ainda um caso menor: o ext4 reserva 5% do espaço para o root. Por isso um usuário comum pode receber "disco cheio" enquanto o df mostra uns poucos GB livres.</p>
        </>
      ),
    },
    {
      id: 'apagar', titulo: 'Pode apagar?',
      conteudo: (
        <>
          <p>Achar é metade do trabalho. A outra metade é liberar espaço sem derrubar nada. Para cada item, decida:</p>
          <Classificar
            instrucao="O que fazer com cada um destes, num servidor de produção?"
            grupos={[
              { id: 'pode', nome: 'pode apagar', cor: '#5FC48A' },
              { id: 'cuidado', nome: 'só do jeito certo', cor: '#F2C14E' },
              { id: 'nunca', nome: 'nunca à mão', cor: '#F0453A' },
            ]}
            itens={[
              { texto: '/var/log/nginx/access.log.4.gz', grupo: 'pode', explica: 'Log antigo já girado e comprimido. Ninguém escreve nele.' },
              { texto: '/var/log/nginx/access.log', grupo: 'cuidado', explica: 'Está aberto pelo nginx. Esvazie com truncate -s 0 em vez de rm, e corrija o logrotate.' },
              { texto: '/var/lib/mysql/ibdata1', grupo: 'nunca', explica: 'Arquivo de dados do banco. Apagar à mão corrompe o banco. Espaço do banco se recupera pelo próprio banco.' },
              { texto: '/var/log/journal/', grupo: 'cuidado', explica: 'Use journalctl --vacuum-size=500M. Apagar os arquivos à mão pode deixar o journald confuso.' },
              { texto: '/var/cache/dnf/', grupo: 'pode', explica: 'Cache de pacotes baixados. sudo dnf clean all (ou apt clean) libera com segurança.' },
              { texto: 'kernels antigos em /boot', grupo: 'cuidado', explica: 'Remova pelo gerenciador de pacotes (dnf remove --oldinstallonly, apt autoremove), nunca apagando arquivos de /boot.' },
              { texto: '/var/lib/docker/overlay2/', grupo: 'nunca', explica: 'Camadas de containers. Libere com docker system prune; mexer à mão quebra os containers.' },
            ]}
          />
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Log principal do sistema', '/var/log/syslog', '/var/log/messages'],
    ['Limpar cache de pacotes', 'sudo apt clean', 'sudo dnf clean all'],
    ['Remover kernels antigos', 'sudo apt autoremove', 'sudo dnf remove --oldinstallonly'],
    ['Reserva para o root', '5% no ext4 (tune2fs -m)', 'o xfs não reserva'],
    ['Reduzir o journal', 'sudo journalctl --vacuum-size=500M', 'sudo journalctl --vacuum-size=500M'],
  ],
  investigacoes: [
    {
      titulo: 'Raiz em 100%, mas o du não acha',
      sintoma: 'O banco parou de gravar: a raiz do web-01 está em 100%. Alguém já apagou o log gigante do nginx de manhã, mas o espaço não voltou.',
      quem: 'plantão da manhã',
      etapas: [
        {
          pergunta: 'O que você confere primeiro?',
          opcoes: [
            { cmd: 'df -h /', saida: '/dev/mapper/vg0-root   40G   40G     0 100% /', nota: 'Confirmado: a raiz está cheia mesmo.', certa: true },
            { cmd: 'sudo rm -rf /var/log/*', saida: '', nota: 'Nunca. Apaga logs que podem estar abertos (o que não libera espaço) e destrói o histórico de que você vai precisar.' },
            { cmd: 'free -h', saida: 'Mem: 7.7Gi total, 5.1Gi used', nota: 'Memória não tem relação com o disco cheio.' },
          ],
        },
        {
          pergunta: 'Raiz cheia. Quanto a soma das pastas dá?',
          opcoes: [
            { cmd: 'sudo du -xsh /', saida: '18G\t/', nota: 'O df diz 40G usados e o du soma 18G. Faltam 22G que nenhum arquivo visível explica.', certa: true },
            { cmd: 'ls -la /var/log/nginx', saida: 'error.log', nota: 'O access.log não está mais lá: foi apagado de manhã, como disseram.' },
          ],
        },
        {
          pergunta: 'df e du não batem. Qual a suspeita mais provável, sabendo do log apagado?',
          opcoes: [
            { cmd: 'sudo lsof +L1', saida: 'COMMAND  PID  USER  FD  TYPE    SIZE/OFF NLINK NAME\nnginx   2210 nginx   5w  REG 23622320128     0 /var/log/nginx/access.log (deleted)', nota: 'Achou: o access.log foi apagado, mas o nginx continua com ele aberto. Os 22G só voltam quando o nginx fechar o arquivo.', certa: true },
            { cmd: 'df -i /', saida: 'IUse% 3%', nota: 'Inodes sobrando. Não é isso.' },
            { cmd: 'sudo fsck /', saida: 'fsck: cannot check: filesystem is mounted', nota: 'Não é corrupção, e fsck em disco montado não roda.' },
          ],
        },
        {
          pergunta: 'Como devolver o espaço com o mínimo de impacto?',
          opcoes: [
            { cmd: 'sudo systemctl reload nginx', saida: '', nota: 'O reload faz o nginx reabrir os logs: ele solta o arquivo apagado e o espaço volta, sem derrubar o site.', certa: true },
            { cmd: 'sudo reboot', saida: '', nota: 'Também solta o arquivo, mas derruba o servidor inteiro por um problema que um reload resolve.' },
          ],
        },
      ],
      causa: 'O access.log foi apagado com rm enquanto o nginx o mantinha aberto. O nome sumiu (por isso o du não acha), mas os dados continuaram ocupando o disco até o processo fechar o arquivo.',
      solucao: ['df -h /', 'sudo du -xsh /   # comparar com o df', 'sudo lsof +L1', 'sudo systemctl reload nginx', 'da próxima vez: sudo truncate -s 0 /var/log/nginx/access.log', 'corrigir o logrotate do nginx'],
    },
  ],
  cola: [
    ['df -h', 'qual sistema de arquivos está cheio'],
    ['sudo du -xh --max-depth=1 /var | sort -h', 'as maiores pastas dentro de /var'],
    ['sudo find / -xdev -type f -size +1G', 'arquivos maiores que 1G'],
    ['sudo lsof +L1', 'arquivos apagados que ainda ocupam espaço'],
    ['df -i', 'inodes usados e livres'],
    ['sudo truncate -s 0 <arquivo>', 'esvaziar um log sem apagar'],
    ['sudo journalctl --vacuum-size=500M', 'reduzir o journal'],
    ['sudo dnf clean all · sudo apt clean', 'limpar o cache de pacotes'],
    ['sudo mount --bind / /mnt/raiz', 'ver o que está escondido debaixo de montagens'],
  ],
  quiz: [
    { texto: 'O df mostra 100%, mas a soma do du dá metade disso. Qual o primeiro suspeito?', opcoes: ['Disco com defeito', 'Arquivo apagado ainda aberto por um processo', 'Pouca memória', 'Partição sem UUID'], certa: 1, explica: 'É o caso mais comum. O sudo lsof +L1 mostra esses arquivos; o espaço volta quando o processo fecha o arquivo (reload ou restart do serviço).' },
    { texto: 'O sistema diz "No space left on device", mas o df -h mostra 40% de uso. O que conferir?', opcoes: ['df -i', 'free -h', 'lsblk', 'uptime'], certa: 0, explica: 'Acabaram os inodes. Cada arquivo gasta um, então milhões de arquivos pequenos esgotam os inodes antes do espaço.' },
    { texto: 'Um log de 20G está aberto pelo serviço. Qual a forma segura de liberar o espaço?', opcoes: ['rm no arquivo', 'truncate -s 0 no arquivo', 'mover para /tmp', 'chmod 000'], certa: 1, explica: 'O truncate esvazia o arquivo que o processo continua usando, e o espaço volta na hora. O rm só apaga o nome; mover para o mesmo disco não libera nada.' },
    { texto: 'Para que serve o -x em du -xh --max-depth=1 /?', opcoes: ['Mostrar arquivos ocultos', 'Não atravessar para outros discos montados', 'Excluir logs', 'Ordenar'], certa: 1, explica: 'Sem o -x, o du somaria /home, /var ou qualquer disco montado abaixo da raiz, e você procuraria no disco errado.' },
  ],
}
