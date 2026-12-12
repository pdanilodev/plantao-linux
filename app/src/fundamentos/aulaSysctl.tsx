import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaSistema } from './praticaShell'
import type { Aula } from './tipos'

// ---------- o painel do kernel ----------

const CHAVES = [
  { k: 'vm.swappiness', tipo: 'faixa' as const, min: 0, max: 100, padrao: 60, explica: (v: number) => (v <= 10 ? 'O kernel evita ao máximo usar o swap: prefere descartar cache. Comum em servidores de banco de dados.' : v >= 80 ? 'O kernel manda para o swap com facilidade, para manter mais cache de arquivos.' : 'O equilíbrio padrão entre manter programas na RAM e manter cache de arquivos.') },
  { k: 'net.ipv4.ip_forward', tipo: 'chave' as const, min: 0, max: 1, padrao: 0, explica: (v: number) => (v ? 'A máquina passa pacotes de uma rede para outra: vira um roteador. Necessário para VPN, NAT e containers.' : 'A máquina só recebe e envia o que é dela. O padrão seguro.') },
  { k: 'net.core.somaxconn', tipo: 'faixa' as const, min: 128, max: 65535, padrao: 4096, explica: (v: number) => (v < 1024 ? 'Fila pequena de conexões esperando ser aceitas: num pico, conexões são recusadas.' : 'Quantas conexões podem esperar na fila até o programa aceitar. Servidores web com muito tráfego aumentam este número.') },
  { k: 'kernel.panic', tipo: 'faixa' as const, min: 0, max: 60, padrao: 0, explica: (v: number) => (v ? `Depois de um kernel panic, a máquina reinicia sozinha em ${v} segundos, em vez de ficar travada esperando alguém.` : 'Em um kernel panic, a máquina fica parada na tela de erro até alguém intervir.') },
]

function Painel() {
  const [vals, setVals] = useState<Record<string, number>>(Object.fromEntries(CHAVES.map((c) => [c.k, c.padrao])))
  const [sel, setSel] = useState(CHAVES[0].k)
  const c = CHAVES.find((x) => x.k === sel)!
  const v = vals[sel]
  const caminho = '/proc/sys/' + sel.replace(/\./g, '/')
  return (
    <div className="vis painel-kernel">
      <div className="pk-grade">
        <div className="pk-chaves">
          {CHAVES.map((x) => (
            <button key={x.k} className={`pk-chave ${sel === x.k ? 'ativa' : ''} ${vals[x.k] !== x.padrao ? 'mudou' : ''}`} onClick={() => setSel(x.k)}>
              <code>{x.k}</code><b>{vals[x.k]}</b>
            </button>
          ))}
        </div>
        <div className="pk-lado">
          <div className="pk-controle">
            {c.tipo === 'chave'
              ? <label className="pk-toggle"><input type="checkbox" checked={!!v} onChange={(e) => setVals({ ...vals, [sel]: e.target.checked ? 1 : 0 })} /> <span>{v ? 'ligado (1)' : 'desligado (0)'}</span></label>
              : <><input type="range" min={c.min} max={c.max} value={v} onChange={(e) => setVals({ ...vals, [sel]: Number(e.target.value) })} /><b>{v}</b></>}
          </div>
          <p className="lab-evento">{c.explica(v)}</p>
          <pre className="tela-mini">{`$ sysctl ${sel}\n${sel} = ${v}\n$ cat ${caminho}\n${v}\n$ sudo sysctl -w ${sel}=${v}     # muda agora`}</pre>
        </div>
      </div>
      <p className="vis-nota">Cada parâmetro é um arquivo em <code>/proc/sys</code>: os pontos do nome viram barras no caminho. O <code>sysctl</code> é só um jeito cômodo de ler e escrever esses arquivos.</p>
    </div>
  )
}

// ---------- agora x permanente ----------

function Permanente() {
  const [agora, setAgora] = useState(60)
  const [arquivo, setArquivo] = useState<number>()
  const [log, setLog] = useState<string>()
  return (
    <div className="vis agora-boot">
      <div className="ab-grade">
        <div className="ab-botoes">
          <button className="lx-acao" onClick={() => { setAgora(10); setLog('Mudou o valor no kernel agora. Nenhum arquivo foi escrito: no próximo boot, volta a 60.') }}><code>sudo sysctl -w vm.swappiness=10</code></button>
          <button className="lx-acao" onClick={() => { setArquivo(10); setLog('Gravou no arquivo, mas o kernel ainda não leu: o valor de agora não mudou. Vale no próximo boot, ou com sysctl --system.') }}><code>echo "vm.swappiness = 10" | sudo tee /etc/sysctl.d/99-swap.conf</code></button>
          <button className="lx-acao" onClick={() => { if (arquivo !== undefined) setAgora(arquivo); setLog(arquivo !== undefined ? 'O sysctl leu todos os arquivos de configuração e aplicou: agora e no boot estão iguais.' : 'Não há nada em /etc/sysctl.d para aplicar.') }}><code>sudo sysctl --system</code></button>
          <button className="botao pequeno fantasma" onClick={() => { setAgora(arquivo ?? 60); setLog(arquivo !== undefined ? 'Depois do reboot, o sistema aplicou o arquivo de /etc/sysctl.d: swappiness = ' + arquivo + '.' : 'Depois do reboot, o valor voltou ao padrão: 60. A mudança com -w se perdeu.') }}>⟳ Simular reboot</button>
        </div>
        <div className="ab-estado">
          <div className={`ab-chave ${agora !== 60 ? 'on' : ''}`}><span>agora (no kernel)</span><b>{agora}</b><em>sysctl vm.swappiness</em></div>
          <div className={`ab-chave ${arquivo !== undefined ? 'on' : ''}`}><span>no boot (/etc/sysctl.d)</span><b>{arquivo ?? 'padrão (60)'}</b><em>cat 99-swap.conf</em></div>
        </div>
      </div>
      {log && <p className={`lab-evento ${log.includes('perdeu') ? 'ruim' : ''}`}>{log}</p>}
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaSistema({
  abertura: 'O servidor de banco de dados anda usando swap à toa. A equipe decidiu baixar o vm.swappiness para 10, de forma permanente.',
  host: 'db-02',
  memoria: { total: 15800, usada: 9200, cache: 5400, swapTotal: 2048, swapUsada: 340 },
  tarefas: [
    { texto: 'Veja o valor atual do swappiness', comando: 'sysctl vm.swappiness', combina: /^(sysctl\s+(-n\s+)?vm\.swappiness|cat\s+\/proc\/sys\/vm\/swappiness)$/ },
    { texto: 'Leia o mesmo valor direto do arquivo do kernel', comando: 'cat /proc/sys/vm/swappiness', combina: /^cat\s+\/proc\/sys\/vm\/swappiness/ },
    { texto: 'Mude para 10 agora', comando: 'sudo sysctl -w vm.swappiness=10', combina: /^sudo\s+sysctl\s+(-w\s+)?vm\.swappiness=10/ },
    { texto: 'Deixe permanente num arquivo em /etc/sysctl.d', comando: "echo 'vm.swappiness = 10' | sudo tee /etc/sysctl.d/99-swappiness.conf", combina: /sudo\s+tee\s+(-a\s+)?\/etc\/sysctl\.d\/\S+\.conf/ },
    { texto: 'Aplique todos os arquivos, como no boot', comando: 'sudo sysctl --system', combina: /^sudo\s+sysctl\s+(--system|-p)/ },
    { texto: 'Veja o limite de arquivos abertos da sua sessão', comando: 'ulimit -n', combina: /^ulimit\s+-(n|a)/ },
  ],
})

export const aulaSysctl: Aula = {
  id: 'sysctl',
  numero: 3,
  titulo: 'Parâmetros do kernel',
  resumo: 'Ajustar o comportamento do kernel com ele rodando, e fazer o ajuste sobreviver ao reboot.',
  aprende: ['/proc/sys e sysctl', 'vm.swappiness e outros ajustes comuns', 'sysctl -w x /etc/sysctl.d', 'limites de arquivos abertos (ulimit)', 'LimitNOFILE nos serviços'],
  minutos: 9,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M5 4v16M12 4v16M19 4v16" /><circle cx="5" cy="14" r="2" fill="var(--fundo, #121315)" /><circle cx="12" cy="8" r="2" fill="var(--fundo, #121315)" /><circle cx="19" cy="16" r="2" fill="var(--fundo, #121315)" /></svg>
  ),
  antes: ['hardware', 'memoria'],
  secoes: [
    { id: 'painel', titulo: 'O painel de controle do kernel', conteudo: (<><p>O kernel tem centenas de ajustes que dá para mudar com ele rodando, sem recompilar e sem reiniciar. Mexa em alguns dos mais usados:</p><Painel /></>) },
    { id: 'permanente', titulo: 'Agora e no boot', conteudo: (<><p>Como no systemd, há duas coisas diferentes: o valor que o kernel está usando agora, e o que ele recebe quando a máquina liga. Teste os três comandos e simule um reboot:</p><Permanente /></>) },
    {
      id: 'limites', titulo: '"Too many open files"',
      conteudo: (
        <>
          <p>Todo processo tem um limite de arquivos abertos, e no Linux conexões de rede contam como arquivos. Um servidor com muitas conexões bate no limite padrão (1024) e começa a recusar. Onde aumentar depende de quem está rodando:</p>
          <Classificar
            instrucao="Onde mudar o limite?"
            grupos={[
              { id: 'ulimit', nome: 'ulimit -n (na sessão)', cor: '#7DA3C8' },
              { id: 'limits', nome: '/etc/security/limits.conf', cor: '#F2C14E' },
              { id: 'systemd', nome: 'LimitNOFILE= na unit', cor: '#FF6B1A' },
            ]}
            itens={[
              { texto: 'O nginx, que roda como serviço do systemd', grupo: 'systemd', explica: 'Serviços do systemd não leem o limits.conf. sudo systemctl edit nginx e, em [Service], LimitNOFILE=65535.' },
              { texto: 'Um teste rápido de carga que você vai rodar agora no terminal', grupo: 'ulimit', explica: 'ulimit -n 65535 vale só para esse shell e o que ele iniciar.' },
              { texto: 'Um usuário que roda processos pesados ao entrar por SSH', grupo: 'limits', explica: 'Uma linha como "app soft nofile 65535" vale a partir do próximo login.' },
              { texto: 'O PostgreSQL instalado pelo pacote', grupo: 'systemd', explica: 'Também é um serviço: o limite vem da unit.' },
            ]}
          />
          <p className="vis-nota">Para ver o limite de um processo que já está rodando: <code>cat /proc/PID/limits</code>.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Arquivos de ajustes', '/etc/sysctl.d/*.conf (e /etc/sysctl.conf)', '/etc/sysctl.d/*.conf (e /etc/sysctl.conf)'],
    ['Perfis prontos de ajuste', 'não vem instalado', 'tuned (tuned-adm profile throughput-performance)'],
    ['vm.swappiness padrão', '60', '60 (o tuned pode mudar)'],
  ],
  investigacoes: [
    {
      titulo: 'Too many open files',
      sintoma: 'Em horário de pico o site começa a dar erro 500. Depois de uns minutos volta sozinho.',
      quem: 'Lúcia, produto',
      etapas: [
        {
          pergunta: 'O que o nginx registrou?',
          opcoes: [
            { cmd: 'sudo tail -2 /var/log/nginx/error.log', saida: '2026/12/12 20:01:13 [crit] 811#811: accept4() failed (24: Too many open files)\n2026/12/12 20:01:13 [alert] 811#811: *90211 socket() failed (24: Too many open files) while connecting to upstream', nota: 'O erro 24: o processo do nginx chegou ao limite de arquivos abertos, e cada conexão conta.', certa: true },
          ],
        },
        {
          pergunta: 'Qual é o limite dele agora?',
          opcoes: [
            { cmd: 'grep "open files" /proc/$(pgrep -o nginx)/limits', saida: 'Max open files            1024                 524288               files', nota: 'Limite flexível de 1024: pouco para um site com milhares de conexões simultâneas.', certa: true },
            { cmd: 'ulimit -n', saida: '1024', nota: 'Esse é o limite do seu shell, não o do nginx. Para um serviço, olhe o /proc do processo.' },
          ],
        },
        {
          pergunta: 'Como aumentar de forma permanente?',
          opcoes: [
            { cmd: 'sudo systemctl edit nginx', saida: '### Editing /etc/systemd/system/nginx.service.d/override.conf\n[Service]\nLimitNOFILE=65535', nota: 'O jeito certo para serviços: um ajuste por cima da unit. Depois, sudo systemctl restart nginx.', certa: true },
            { cmd: 'echo "* soft nofile 65535" | sudo tee -a /etc/security/limits.conf', saida: '* soft nofile 65535', nota: 'Vale para logins de usuários, não para serviços do systemd. O nginx continuaria com 1024.' },
          ],
        },
      ],
      causa: 'O nginx atingia o limite padrão de 1024 arquivos abertos nos picos de acesso. Como é um serviço do systemd, o limite vem da unit, e não do limits.conf.',
      solucao: ['sudo systemctl edit nginx   # [Service] LimitNOFILE=65535', 'sudo systemctl restart nginx', 'grep "open files" /proc/$(pgrep -o nginx)/limits   # conferir'],
    },
  ],
  cola: [
    ['sysctl nome  ·  sysctl -a', 'ler um parâmetro · todos'],
    ['cat /proc/sys/vm/swappiness', 'o mesmo, pelo arquivo'],
    ['sudo sysctl -w nome=valor', 'mudar agora (some no reboot)'],
    ['/etc/sysctl.d/99-nome.conf', 'onde deixar permanente'],
    ['sudo sysctl --system', 'aplicar os arquivos sem reiniciar'],
    ['ulimit -n  ·  ulimit -n 65535', 'limite de arquivos da sessão'],
    ['cat /proc/PID/limits', 'limites de um processo rodando'],
    ['LimitNOFILE= (systemctl edit)', 'limite de um serviço'],
  ],
  quiz: [
    { texto: 'Mudou um parâmetro com "sudo sysctl -w". Depois de reiniciar a máquina:', opcoes: ['O valor continua', 'Volta ao padrão', 'O sistema não sobe', 'Depende da distro'], certa: 1, explica: 'O -w só muda o kernel que está rodando. Para durar, um arquivo em /etc/sysctl.d.' },
    { texto: 'Qual arquivo corresponde a net.ipv4.ip_forward?', opcoes: ['/etc/net/ipv4/ip_forward', '/proc/sys/net/ipv4/ip_forward', '/sys/net/ip_forward', '/etc/sysctl/ip_forward'], certa: 1, explica: 'Os pontos viram barras, dentro de /proc/sys.' },
    { texto: 'Um serviço do systemd dá "Too many open files". Onde aumentar o limite?', opcoes: ['/etc/security/limits.conf', 'LimitNOFILE= na unit do serviço', 'ulimit -n no seu terminal', 'vm.swappiness'], certa: 1, explica: 'Serviços do systemd não usam o limits.conf.' },
    { texto: 'O que um vm.swappiness baixo, como 10, faz?', opcoes: ['Desliga o swap', 'O kernel evita usar o swap', 'Aumenta o swap', 'Limpa o cache'], certa: 1, explica: 'O swap continua existindo, mas o kernel só recorre a ele quando a RAM está realmente apertada.' },
  ],
}
