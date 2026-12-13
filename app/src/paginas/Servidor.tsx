import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LEIA_ME, MANIFESTOS, ShellCluster, type Pod } from '../fundamentos/cluster'
import { manuais } from '../fundamentos/manuais'

/**
 * Meu servidor: uma máquina on-premise de 8 GB, com a distro que você escolher.
 * O desafio é pôr uma loja no ar com Kubernetes (k3s): banco, API e site em pods.
 * Você vê o cluster, entra no node e nos pods, e abre a loja no navegador.
 */

type Distro = 'debian' | 'rocky'
interface Salvo { distro: Distro; host: string; hist: { s: string; l: string }[]; navegou?: boolean }
const CHAVE = 'plantao.servidor.v1'

const DISTROS: Record<Distro, { nome: string; versao: string; detalhe: string; cor: string }> = {
  debian: { nome: 'Debian', versao: '12 bookworm', detalhe: 'apt, estável, o mais comum em servidores pequenos', cor: '#D70A53' },
  rocky: { nome: 'Rocky Linux', versao: '9.5', detalhe: 'dnf, SELinux ligado, família Red Hat', cor: '#10B981' },
}

function criarShell(s: Salvo) {
  const deb = s.distro === 'debian'
  return new ShellCluster({
    host: s.host,
    familia: s.distro,
    man: manuais,
    cpus: 4,
    memoria: { total: 7951, cache: 900, swapTotal: 2048, swapUsada: 0 },
    interfaces: [{ nome: deb ? 'enp1s0' : 'ens18', ip: '192.168.0.50/24', mac: '52:54:00:3a:1c:50' }],
    gateway: '192.168.0.1',
    ipServidor: '192.168.0.50',
    arquivos: {
      '/home/marina/loja/LEIA-ME.md': LEIA_ME,
      ...Object.fromEntries(Object.entries(MANIFESTOS).map(([k, v]) => [`/home/marina/loja/k8s/${k}`, v])),
    },
  })
}

function carregar(): Salvo | undefined {
  try { const t = localStorage.getItem(CHAVE); return t ? (JSON.parse(t) as Salvo) : undefined } catch { return undefined }
}
function guardar(s: Salvo | undefined) {
  try { if (s) localStorage.setItem(CHAVE, JSON.stringify(s)); else localStorage.removeItem(CHAVE) } catch { /* sem armazenamento */ }
}

/** Refaz o estado do servidor a partir do histórico (a simulação é determinística). */
function reconstruir(s: Salvo) {
  const sh = criarShell(s)
  for (const h of s.hist) {
    if (h.s === 'srv') sh.rodar(h.l)
    else if (h.s === 'tick') sh.passar()
    else if (h.s.startsWith('pod:')) { const [ns, nome] = h.s.slice(4).split('/'); executarEmPod(sh, ns, nome, h.l, {}) }
  }
  return sh
}

function executarEmPod(sh: ShellCluster, ns: string, nome: string, linha: string, cwds: Record<string, string>) {
  const p = sh.pods.find((x) => x.ns === ns && x.nome === nome)
  if (!p) return { saida: 'command terminated with exit code 137 (o pod não existe mais)', fim: true }
  sh.passar()
  sh.marcas.add(`exec:${p.imagem.includes('postgres') ? 'db' : p.imagem.includes('loja-api') ? 'api' : p.imagem.includes('loja-web') ? 'web' : 'outro'}`)
  const antes = sh.podAtual
  sh.podAtual = { ns, nome, cwd: cwds[nome] ?? (p.imagem.includes('loja-api') ? '/app' : '/') }
  const saida = sh.noPod(p, linha.trim(), true)
  const fim = sh.podAtual === undefined
  if (sh.podAtual) cwds[nome] = sh.podAtual.cwd
  sh.podAtual = antes
  return { saida: saida.replace(/\n$/, ''), fim }
}

// ---------- desafios ----------

interface Passo { id: string; titulo: string; porque: string; comandos: string[]; travou?: { texto: string; comandos: string[] }; feito: (sh: ShellCluster, s: Salvo) => boolean }

const nsPods = (sh: ShellCluster, dono: string) => sh.pods.filter((p) => p.ns === 'loja' && p.dono === dono)
const deployPronto = (sh: ShellCluster, dono: string) => {
  const d = sh.obj('Deployment', dono, 'loja')
  const q = Number(d?.doc?.spec?.replicas ?? 0)
  return !!d && q > 0 && nsPods(sh, dono).filter((p) => p.pronto).length >= q
}

const DESAFIOS: { id: string; titulo: string; resumo: string; passos: Passo[] }[] = [
  {
    id: 'no-ar',
    titulo: 'A loja no ar',
    resumo: 'Instalar o Kubernetes no servidor e subir banco, API e site da Acme Shop.',
    passos: [
      { id: 'conhecer', titulo: 'Conheça a máquina', porque: 'Antes de instalar qualquer coisa: quanto de memória, quantos núcleos, quanto disco, qual sistema.', comandos: ['free -h', 'nproc', 'df -h /', 'hostnamectl'], feito: (_, s) => s.hist.some((h) => h.s === 'srv' && /^(sudo\s+)?(free|nproc|lscpu|df|hostnamectl|cat \/etc\/os-release)\b/.test(h.l)) },
      { id: 'k3s', titulo: 'Instale o Kubernetes (k3s)', porque: 'O k3s é um Kubernetes completo num binário só, feito para servidores pequenos. O script de instalação usa sudo sozinho.', comandos: ['curl -sfL https://get.k3s.io | sh -', 'sudo systemctl status k3s'], feito: (sh) => sh.k3s },
      { id: 'kubeconfig', titulo: 'Use o kubectl sem sudo', porque: 'O arquivo de acesso ao cluster é do root (0600). Copie para o seu usuário em vez de viver de sudo.', comandos: ['kubectl get nodes', 'mkdir -p ~/.kube && sudo cp /etc/rancher/k3s/k3s.yaml ~/.kube/config && sudo chown $USER ~/.kube/config'], feito: (sh) => { const n = sh.no('/home/marina/.kube/config'); return n?.t === 'f' && sh.pode(n, 'r', 'marina') } },
      { id: 'node', titulo: 'Veja o node pronto', porque: 'O node é a máquina do cluster. Ready quer dizer que ele aceita pods. Em kube-system rodam as peças do próprio k3s: DNS, Traefik, métricas.', comandos: ['kubectl get nodes', 'kubectl get pods -A'], feito: (sh) => sh.marcas.has('nodes') },
      { id: 'banco', titulo: 'Suba o banco', porque: 'Tudo da loja fica no namespace loja. O banco precisa de um disco persistente (PVC) e de uma senha num Secret.', comandos: ['cat ~/loja/LEIA-ME.md', 'kubectl create namespace loja', 'kubectl apply -f ~/loja/k8s/banco.yaml', 'kubectl -n loja get pods'], travou: { texto: 'O pod ficou em CreateContainerConfigError? O describe mostra o porquê: o Secret com a senha não existe. Crie:', comandos: ['kubectl -n loja describe pod deploy/loja-db', 'kubectl -n loja create secret generic loja-db --from-literal=senha=Loja@2026'] }, feito: (sh) => nsPods(sh, 'loja-db').some((p) => p.fase === 'Running') },
      { id: 'api', titulo: 'Suba a API', porque: 'A API lê os produtos do banco. Dois pods, para um aguentar se o outro cair.', comandos: ['kubectl apply -f ~/loja/k8s/api.yaml', 'kubectl -n loja get pods'], travou: { texto: 'CrashLoopBackOff? Leia o log: a API procura o banco pelo nome errado. Dentro do cluster, o nome de um serviço é o nome do Service (loja-db). Corrija o manifesto e aplique de novo:', comandos: ['kubectl -n loja logs deploy/loja-api', "sed -i 's/value: postgres/value: loja-db/' ~/loja/k8s/api.yaml", 'kubectl apply -f ~/loja/k8s/api.yaml'] }, feito: (sh) => deployPronto(sh, 'loja-api') },
      { id: 'site', titulo: 'Publique o site', porque: 'O front (nginx) atende o site e repassa /api para a API. O Ingress diz ao Traefik: pedidos para loja.local vão para o Service loja-web.', comandos: ['kubectl apply -f ~/loja/k8s/web.yaml', 'kubectl -n loja get ingress', "curl -H 'Host: loja.local' http://localhost/api/produtos"], feito: (sh) => { const r = sh.site('loja.local', '/'); sh.site('loja.local', '/'); return r.tipo === 'loja' && !r.erroApi } },
      { id: 'navegar', titulo: 'Abra a loja no navegador', porque: 'O seu notebook aponta loja.local para o IP do servidor (192.168.0.50). Abra a aba Navegador.', comandos: [], feito: (_, s) => !!s.navegou },
    ],
  },
  {
    id: 'operar',
    titulo: 'Operando a loja',
    resumo: 'O dia a dia: entrar nos pods, mexer no banco, escalar e ver o Kubernetes se recuperar.',
    passos: [
      { id: 'psql', titulo: 'Entre no pod do banco', porque: 'Um pod é um processo isolado com o próprio sistema de arquivos. Dá para abrir um shell dentro dele.', comandos: ['kubectl -n loja exec -it deploy/loja-db -- bash', 'psql -U loja -d loja -c "select * from produtos;"', 'exit'], feito: (sh) => sh.marcas.has('exec:db') },
      { id: 'produto', titulo: 'Cadastre um produto e veja na loja', porque: 'O dado vai para o banco, a API lê, o site mostra. Recarregue o navegador.', comandos: ['kubectl -n loja exec deploy/loja-db -- psql -U loja -d loja -c "insert into produtos (nome, preco, estoque) values (\'Boné Kernel Panic\', 69.90, 15);"'], feito: (sh) => sh.marcas.has('inseriu') },
      { id: 'escalar', titulo: 'Escale a API para 3 réplicas', porque: 'Mais pods, mais pedidos atendidos ao mesmo tempo. O Service distribui entre eles: repare no rodapé da loja mudando de pod.', comandos: ['kubectl -n loja scale deploy loja-api --replicas=3', 'kubectl -n loja get pods -o wide'], feito: (sh) => Number(sh.obj('Deployment', 'loja-api', 'loja')?.doc?.spec?.replicas) === 3 && deployPronto(sh, 'loja-api') },
      { id: 'matar', titulo: 'Derrube um pod de propósito', porque: 'O Deployment garante a quantidade de réplicas: se um pod morre, ele cria outro. E o banco não perde os dados, porque eles estão no volume.', comandos: ['kubectl -n loja get pods', 'kubectl -n loja delete pod NOME-DO-POD', 'kubectl -n loja get pods'], feito: (sh) => sh.marcas.has('apagou-pod') && ['loja-db', 'loja-api', 'loja-web'].every((d) => deployPronto(sh, d)) },
      { id: 'top', titulo: 'Veja o consumo', porque: 'O metrics-server mede CPU e memória de cada pod e do node.', comandos: ['kubectl top nodes', 'kubectl -n loja top pods'], feito: (sh) => sh.marcas.has('top') },
      { id: 'limite', titulo: 'Descubra o limite da máquina', porque: 'Cada pod reserva CPU e memória (requests). Quando o node não tem mais o que reservar, os pods novos ficam Pending. São 8 GB e 4 núcleos, afinal.', comandos: ['kubectl -n loja scale deploy loja-api --replicas=50', 'kubectl -n loja get pods | grep Pending', 'kubectl describe node', 'kubectl -n loja scale deploy loja-api --replicas=3'], feito: (sh) => sh.eventos.some((e) => /Insufficient/.test(e.msg)) },
    ],
  },
]

// ---------- terminal ----------

interface Linha { tipo: 'in' | 'out'; t: string; p?: string }

function Terminal({ ativo, abertura, executar, prompt, completar, comando }: { ativo: boolean; abertura: string; executar: (l: string) => { saida: string; fim?: boolean }; prompt: () => string; completar?: (l: string) => string; comando?: { texto: string; n: number } }) {
  const [linhas, setLinhas] = useState<Linha[]>(() => abertura ? [{ tipo: 'out', t: abertura }] : [])
  const [entrada, setEntrada] = useState('')
  const hist = useRef<string[]>([])
  const pos = useRef(-1)
  const tela = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => { tela.current?.scrollTo({ top: tela.current.scrollHeight }) }, [linhas])
  useEffect(() => { if (ativo) campo.current?.focus() }, [ativo])
  useEffect(() => { if (comando && ativo) { setEntrada(comando.texto); campo.current?.focus() } }, [comando, ativo])

  const rodar = () => {
    const l = entrada
    const p = prompt()
    setEntrada('')
    if (l.trim() === 'clear') { setLinhas([]); return }
    if (l.trim()) { hist.current.push(l); pos.current = -1 }
    const r = l.trim() ? executar(l) : { saida: '' }
    setLinhas((x) => [...x, { tipo: 'in', t: l, p }, ...(r.saida ? [{ tipo: 'out' as const, t: r.saida }] : [])])
  }
  return (
    <div className={`sv-term ${ativo ? '' : 'oculto'}`} onClick={() => window.getSelection()?.toString() || campo.current?.focus()}>
      <div className="sv-term-tela" ref={tela}>
        {linhas.map((l, i) => (l.tipo === 'in' ? <div key={i}><span className="sv-prompt">{l.p}</span>{l.t}</div> : <pre key={i}>{l.t}</pre>))}
        <div className="sv-term-linha">
          <span className="sv-prompt">{prompt()}</span>
          <input ref={campo} value={entrada} spellCheck={false} autoCapitalize="off" autoComplete="off" aria-label="Comando"
            onChange={(e) => setEntrada(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') rodar()
              else if (e.key === 'ArrowUp') { e.preventDefault(); const h = hist.current; if (!h.length) return; pos.current = pos.current < 0 ? h.length - 1 : Math.max(0, pos.current - 1); setEntrada(h[pos.current]) }
              else if (e.key === 'ArrowDown') { e.preventDefault(); const h = hist.current; if (pos.current < 0) return; pos.current++; if (pos.current >= h.length) { pos.current = -1; setEntrada('') } else setEntrada(h[pos.current]) }
              else if (e.key === 'Tab') { e.preventDefault(); if (completar) setEntrada(completar(entrada)) }
              else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); setLinhas([]) }
            }} />
        </div>
      </div>
    </div>
  )
}

// ---------- o navegador ----------

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function IconeProduto({ nome }: { nome: string }) {
  const n = nome.toLowerCase()
  const comum = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (/camiseta|camisa/.test(n)) return <svg viewBox="0 0 48 48" {...comum}><path d="M17 8 9 13l4 7 4-2v22h14V18l4 2 4-7-8-5c-1 3-4 5-7 5s-6-2-7-5z" /></svg>
  if (/caneca|xícara/.test(n)) return <svg viewBox="0 0 48 48" {...comum}><path d="M11 14h20v20a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6z" /><path d="M31 19h3a5 5 0 0 1 0 10h-3M17 6c-1 2 1 3 0 5M24 6c-1 2 1 3 0 5" /></svg>
  if (/adesivo/.test(n)) return <svg viewBox="0 0 48 48" {...comum}><rect x="8" y="8" width="24" height="24" rx="4" /><path d="M14 16l4 4-4 4M21 24h5" /><path d="M32 22l8 4-6 12-12-6" /></svg>
  if (/moletom|blusa/.test(n)) return <svg viewBox="0 0 48 48" {...comum}><path d="M18 7c0 4 3 6 6 6s6-2 6-6l8 4 4 14-5 2-2-8v21H15V19l-2 8-5-2 4-14z" /><path d="M20 30h8v6h-8z" /></svg>
  if (/teclado/.test(n)) return <svg viewBox="0 0 48 48" {...comum}><rect x="5" y="15" width="38" height="18" rx="3" /><path d="M10 20h2M16 20h2M22 20h2M28 20h2M34 20h4M10 25h4M18 25h2M24 25h2M30 25h2M36 25h2M15 29h18" /></svg>
  if (/mousepad|mouse/.test(n)) return <svg viewBox="0 0 48 48" {...comum}><rect x="6" y="11" width="36" height="26" rx="4" /><circle cx="15" cy="20" r="2" /><circle cx="27" cy="17" r="2" /><circle cx="33" cy="28" r="2" /><path d="M17 21l8-3M28 19l4 7" /></svg>
  if (/boné|chapéu/.test(n)) return <svg viewBox="0 0 48 48" {...comum}><path d="M10 30c0-9 6-16 14-16s14 7 14 16z" /><path d="M10 30h34c0 3-4 5-9 5H10z" /><circle cx="24" cy="13" r="1.5" /></svg>
  return <svg viewBox="0 0 48 48" {...comum}><path d="M8 16 24 8l16 8v16l-16 8-16-8z" /><path d="m8 16 16 8 16-8M24 24v16" /></svg>
}

function Navegador({ sh, versao, aoVisitar, aoTick }: { sh: ShellCluster; versao: number; aoVisitar: (ok: boolean) => void; aoTick: () => void }) {
  const [url, setUrl] = useState('http://loja.local/')
  const [digitado, setDigitado] = useState('http://loja.local/')
  const [carrinho, setCarrinho] = useState(0)
  const [carregando, setCarregando] = useState(false)
  const [recarga, setRecarga] = useState(0)
  const m = url.match(/^(?:https?:\/\/)?([^/:]+)(?::\d+)?(\/.*)?$/)
  const host = m?.[1] ?? ''
  const caminho = m?.[2] ?? '/'
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const r = useMemo(() => (host === 'loja.local' || host === '192.168.0.50' ? sh.site(host, caminho) : { cod: -1, tipo: 'dns' as const }), [url, versao, recarga])
  useEffect(() => { aoVisitar(r.tipo === 'loja' && !('erroApi' in r && r.erroApi)) }, [r, aoVisitar])
  const ir = (u: string) => { const nu = /^https?:\/\//.test(u) ? u : `http://${u}`; setCarregando(true); setTimeout(() => { setCarregando(false); setUrl(nu); setDigitado(nu); setRecarga((x) => x + 1); aoTick() }, 280) }
  return (
    <div className="nav-browser">
      <div className="nb-barra">
        <div className="nb-bolinhas"><i /><i /><i /></div>
        <div className="nb-aba"><span className="nb-fav" />{r.tipo === 'loja' ? 'Acme Shop' : host || 'Nova aba'}</div>
      </div>
      <form className="nb-endereco" onSubmit={(e) => { e.preventDefault(); ir(digitado) }}>
        <button type="button" className="nb-btn" onClick={() => ir(url)} aria-label="Recarregar" title="Recarregar">↻</button>
        <span className="nb-cadeado" title="HTTP sem criptografia: rede local">ⓘ</span>
        <input value={digitado} onChange={(e) => setDigitado(e.target.value)} spellCheck={false} aria-label="Endereço" />
        <span className="nb-dica" title="O /etc/hosts do seu notebook tem: 192.168.0.50 loja.local">loja.local → 192.168.0.50</span>
      </form>
      <div className={`nb-pagina ${carregando ? 'carregando' : ''}`}>
        {r.tipo === 'dns' && <div className="nb-erro"><b>Não é possível acessar esse site</b><p>Não foi possível encontrar o endereço IP do servidor de <i>{host}</i>.</p><code>DNS_PROBE_FINISHED_NXDOMAIN</code></div>}
        {r.tipo === 'sem-conexao' && <div className="nb-erro"><b>Não é possível acessar esse site</b><p><i>loja.local</i> recusou a conexão. Nada está escutando na porta 80 do servidor{sh.k3s ? ' (o Traefik ainda está subindo)' : ': o Kubernetes ainda não foi instalado'}.</p><code>ERR_CONNECTION_REFUSED</code></div>}
        {r.tipo === '404' && <pre className="nb-texto">404 page not found</pre>}
        {r.tipo === '503' && <pre className="nb-texto">no available server</pre>}
        {r.tipo === 'json' && <pre className="nb-texto">{r.cod === 200 ? JSON.stringify(r.produtos, null, 2) : `{"erro": "${r.cod === 502 ? 'Bad Gateway' : 'banco indisponível'}"}`}</pre>}
        {r.tipo === 'loja' && (
          <div className="loja">
            <header className="lj-topo">
              <div className="lj-marca"><span className="lj-logo">a</span>acme<b>shop</b></div>
              <nav><a>Novidades</a><a>Roupas</a><a>Escritório</a><a>Ofertas</a></nav>
              <div className="lj-carrinho" title="Carrinho">🛒<span>{carrinho}</span></div>
            </header>
            <section className="lj-hero">
              <div>
                <span className="lj-selo">frete grátis acima de R$ 199</span>
                <h1>Ofertas de dezembro para quem vive no terminal</h1>
                <p>Camisetas, canecas e periféricos para o seu próximo plantão.</p>
              </div>
              <div className="lj-hero-arte" aria-hidden><span>$</span> sudo apt install presente</div>
            </section>
            {'erroApi' in r && r.erroApi ? (
              <div className="lj-falha"><b>Não conseguimos carregar os produtos agora.</b> <span>{r.erroApi === '502' ? 'A API não respondeu (502 Bad Gateway).' : 'Erro no servidor (500): banco de dados indisponível.'}</span> Tente de novo em alguns minutos.</div>
            ) : (
              <div className="lj-grade">
                {('produtos' in r ? r.produtos ?? [] : []).map((p) => (
                  <article key={p.id} className="lj-prod">
                    <div className="lj-img"><IconeProduto nome={p.nome} /></div>
                    <h3>{p.nome}</h3>
                    <div className="lj-preco">{brl(p.preco)}<small>ou 3x de {brl(p.preco / 3)}</small></div>
                    <div className="lj-estoque">{p.estoque > 10 ? 'em estoque' : p.estoque > 0 ? `últimas ${p.estoque} unidades` : 'esgotado'}</div>
                    <button disabled={p.estoque <= 0} onClick={() => setCarrinho((c) => c + 1)}>Adicionar</button>
                  </article>
                ))}
              </div>
            )}
            <footer className="lj-rodape">
              <span>Acme Shop © 2026</span>
              <span className="lj-pods">servido por <b>{'podWeb' in r ? r.podWeb : ''}</b>{'podApi' in r && r.podApi ? <> · api <b>{r.podApi}</b></> : null}</span>
            </footer>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------- cluster ----------

const CORES: Record<string, string> = { Running: 'ok', ContainerCreating: 'subindo', Pending: 'espera', CreateContainerConfigError: 'erro', CrashLoopBackOff: 'erro', Error: 'erro', ImagePullBackOff: 'erro', ErrImagePull: 'erro' }
const curto = (p: Pod) => p.nome.slice(p.dono.length + 1)

function VistaCluster({ sh, aoTerminal, aoComando }: { sh: ShellCluster; aoTerminal: (p: Pod) => void; aoComando: (c: string) => void }) {
  const [sel, setSel] = useState<string>()
  if (!sh.k3s) {
    return (
      <div className="vc-vazio">
        <div className="vc-maquina"><b>{sh.host}</b><span>{sh.familia === 'debian' ? 'Debian 12' : 'Rocky Linux 9.5'} · 4 vCPU · 8 GB · 100 GB</span><em>só o sistema, por enquanto</em></div>
        <p>Ainda não há cluster nesta máquina. Instale o k3s no terminal:</p>
        <button className="vc-cmd" onClick={() => aoComando('curl -sfL https://get.k3s.io | sh -')}><code>curl -sfL https://get.k3s.io | sh -</code><span>levar para o terminal</span></button>
      </div>
    )
  }
  const pedidosMem = sh.usoMemoria()
  const pedidosCpu = sh.pods.filter((p) => p.agendado).reduce((s, p) => s + p.cpuM, 0)
  const pronto = sh.nodePronto()
  const camadas = [
    { dono: 'loja-web', svc: 'loja-web', rotulo: 'front', desc: 'nginx: o site e o /api repassado' },
    { dono: 'loja-api', svc: 'loja-api', rotulo: 'back', desc: 'Node.js: lê os produtos' },
    { dono: 'loja-db', svc: 'loja-db', rotulo: 'banco', desc: 'PostgreSQL 16' },
  ]
  const ing = sh.obj('Ingress', 'loja', 'loja')
  const pod = sh.pods.find((p) => p.nome === sel)
  const sistema = sh.pods.filter((p) => p.ns === 'kube-system')
  const outros = sh.pods.filter((p) => p.ns !== 'kube-system' && !(p.ns === 'loja' && camadas.some((c) => c.dono === p.dono)))
  return (
    <div className="vc">
      <div className="vc-node">
        <div className="vc-node-cab">
          <span className={`vc-luz ${pronto ? 'ok' : 'espera'}`} />
          <div><b>node {sh.host}</b><small>{pronto ? 'Ready' : 'NotReady'} · control-plane · k3s v1.31.4 · {sh.ipServidor}</small></div>
          <button className="botao pequeno" onClick={() => aoComando('kubectl describe node')}>describe</button>
        </div>
        <div className="vc-barras">
          <div><span>CPU reservada</span><div className="vc-barra"><i style={{ width: `${Math.min(100, (pedidosCpu / 4000) * 100)}%` }} className={pedidosCpu > 3600 ? 'cheia' : ''} /></div><code>{pedidosCpu}m / 4000m</code></div>
          <div><span>memória reservada</span><div className="vc-barra"><i style={{ width: `${Math.min(100, (pedidosMem / 7651) * 100)}%` }} className={pedidosMem > 6800 ? 'cheia' : ''} /></div><code>{Math.round(pedidosMem)}Mi / 7651Mi</code></div>
          <div><span>pods</span><div className="vc-barra"><i style={{ width: `${(sh.pods.filter((p) => p.agendado).length / 110) * 100}%` }} /></div><code>{sh.pods.filter((p) => p.agendado).length} / 110</code></div>
        </div>

        <div className="vc-ns">
          <div className="vc-ns-cab">namespace <b>loja</b>{!sh.obj('Namespace', 'loja', '') && <em>ainda não existe</em>}</div>
          <div className={`vc-ingress ${ing ? '' : 'falta'}`}>
            <span className="vc-tag">Ingress</span>
            {ing ? <><b>loja.local</b><span>Traefik → Service loja-web:80</span></> : <span>sem Ingress: nada publicado em loja.local</span>}
          </div>
          {camadas.map((c) => {
            const svc = sh.obj('Service', c.svc, 'loja')
            const pods = sh.pods.filter((p) => p.ns === 'loja' && p.dono === c.dono)
            const d = sh.obj('Deployment', c.dono, 'loja')
            const pvc = c.dono === 'loja-db' ? sh.obj('PersistentVolumeClaim', 'loja-db-dados', 'loja') : undefined
            return (
              <div key={c.dono} className={`vc-camada ${d ? '' : 'falta'}`}>
                <div className="vc-svc">
                  <span className="vc-tag">{c.rotulo}</span>
                  <b>{svc ? `svc/${c.svc}` : 'sem Service'}</b>
                  <small>{svc ? `${sh.ipDoServico(svc)}:${svc.doc?.spec?.ports?.[0]?.port} → ${sh.endpoints(svc).length} endpoint(s)` : c.desc}</small>
                </div>
                <span className="vc-fio" />
                <div className="vc-pods">
                  {!d && <span className="vc-nada">deploy/{c.dono} ainda não aplicado</span>}
                  {pods.map((p) => (
                    <button key={p.nome} className={`vc-pod ${CORES[p.fase] ?? 'erro'} ${sel === p.nome ? 'sel' : ''}`} onClick={() => setSel(sel === p.nome ? undefined : p.nome)} title={p.nome}>
                      <span className="vc-pod-luz" />
                      <b>{c.dono}</b><code>…{curto(p)}</code>
                      <small>{p.fase}{p.reinicios ? ` · ${p.reinicios}↻` : ''}</small>
                    </button>
                  ))}
                  {pvc && <div className="vc-pvc" title="PersistentVolumeClaim: o disco do banco"><span>⛁</span>pvc/loja-db-dados<small>5Gi · local-path</small></div>}
                </div>
              </div>
            )
          })}
          {outros.length > 0 && <div className="vc-camada"><div className="vc-svc"><span className="vc-tag">outros</span><b>seus pods</b></div><span className="vc-fio" /><div className="vc-pods">{outros.map((p) => <button key={p.nome} className={`vc-pod ${CORES[p.fase] ?? 'erro'} ${sel === p.nome ? 'sel' : ''}`} onClick={() => setSel(p.nome)}><span className="vc-pod-luz" /><b>{p.dono}</b><code>…{curto(p)}</code><small>{p.ns} · {p.fase}</small></button>)}</div></div>}
        </div>

        <div className="vc-ns vc-sistema">
          <div className="vc-ns-cab">namespace <b>kube-system</b> <em>as peças do próprio k3s</em></div>
          <div className="vc-pods">{sistema.map((p) => <button key={p.nome} className={`vc-pod mini ${CORES[p.fase] ?? 'erro'} ${sel === p.nome ? 'sel' : ''}`} onClick={() => setSel(p.nome)}><span className="vc-pod-luz" /><b>{p.dono}</b><small>{p.fase}</small></button>)}</div>
        </div>
      </div>

      {pod && (
        <aside className="vc-detalhe">
          <div className="vc-det-cab"><b>{pod.nome}</b><button className="nb-btn" onClick={() => setSel(undefined)} aria-label="Fechar">×</button></div>
          <dl>
            <dt>estado</dt><dd className={CORES[pod.fase]}>{pod.fase}{pod.reinicios ? ` (${pod.reinicios} reinícios)` : ''}</dd>
            <dt>imagem</dt><dd><code>{pod.imagem}</code></dd>
            <dt>IP do pod</dt><dd><code>{pod.agendado ? pod.ip : '—'}</code></dd>
            <dt>reserva</dt><dd>{pod.cpuM}m CPU · {pod.memMi}Mi</dd>
          </dl>
          <div className="vc-acoes">
            <button className="botao pequeno principal" disabled={pod.fase !== 'Running' || pod.ns === 'kube-system'} onClick={() => aoTerminal(pod)}>Abrir terminal no pod</button>
            <button className="botao pequeno" onClick={() => aoComando(`kubectl -n ${pod.ns} logs ${pod.nome}`)}>logs</button>
            <button className="botao pequeno" onClick={() => aoComando(`kubectl -n ${pod.ns} describe pod ${pod.nome}`)}>describe</button>
            <button className="botao pequeno perigo" disabled={pod.ns === 'kube-system'} onClick={() => aoComando(`kubectl -n ${pod.ns} delete pod ${pod.nome}`)}>apagar</button>
          </div>
          <div className="vc-logs"><small>últimas linhas do log</small><pre>{pod.logs.length ? pod.logs.slice(-8).join('\n') : '(o container ainda não escreveu nada)'}</pre></div>
          {sh.eventos.filter((e) => e.alvo === `pod/${pod.nome}` && e.tipo === 'Warning').slice(-1).map((e) => <div key={e.msg} className="vc-evento"><b>{e.motivo}</b> {e.msg}</div>)}
        </aside>
      )}
    </div>
  )
}

// ---------- instalação ----------

const BOOT = (d: Distro, host: string) => [
  'SeaBIOS (version 1.16.3) · 4 CPUs · 8192 MB RAM',
  'Booting from Hard Disk...',
  d === 'debian' ? 'GRUB loading. Welcome to GRUB! · Debian GNU/Linux' : 'GRUB loading. Welcome to GRUB! · Rocky Linux (5.14.0-503.14.1.el9_5.x86_64)',
  `[    0.000000] Linux version ${d === 'debian' ? '6.1.0-28-amd64' : '5.14.0-503.14.1.el9_5.x86_64'}`,
  '[    1.204511] EXT4-fs (sda1): mounted filesystem with ordered data mode',
  '[  OK  ] Reached target Local File Systems.',
  '[  OK  ] Started Journal Service.',
  `[  OK  ] Started ${d === 'debian' ? 'Raise network interfaces' : 'Network Manager'}.`,
  '[  OK  ] Started OpenBSD Secure Shell server.',
  '[  OK  ] Reached target Multi-User System.',
  '',
  `${host} login: marina`,
  'Password: ',
]

function Instalar({ aoLigar }: { aoLigar: (d: Distro, host: string) => void }) {
  const [distro, setDistro] = useState<Distro>('debian')
  const [host, setHost] = useState('acme-srv-01')
  const [boot, setBoot] = useState<string[] | null>(null)
  const ligar = () => {
    const h = host.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^-+|-+$/g, '') || 'acme-srv-01'
    const ls = BOOT(distro, h)
    setBoot([])
    ls.forEach((l, i) => setTimeout(() => setBoot((b) => [...(b ?? []), l]), 140 * i + 120))
    setTimeout(() => aoLigar(distro, h), 140 * ls.length + 500)
  }
  if (boot) return <div className="sv-boot"><pre>{boot.join('\n')}<i className="sv-cursor" /></pre></div>
  return (
    <div className="sv-instalar">
      <div className="sv-inst-texto">
        <div className="rotulo">meu servidor</div>
        <h1>Um servidor só seu, para pôr uma loja no ar</h1>
        <p>Uma máquina on-premise na sala da Acme: 8 GB de memória, 4 núcleos, um disco de 100 GB. Você escolhe o sistema, liga, instala o Kubernetes e sobe a Acme Shop: banco, API e site, cada um no seu pod.</p>
        <ul className="sv-inst-lista">
          <li>Veja o cluster rodando: o node, os pods do front, do back e do banco</li>
          <li>Abra um terminal no servidor ou dentro de qualquer pod</li>
          <li>Abra a loja no navegador e veja ela funcionar (ou quebrar)</li>
        </ul>
      </div>
      <div className="sv-inst-cartao">
        <div className="sv-rack" aria-hidden><span /><span /><span className="luz" /></div>
        <div className="sv-specs"><div><b>8 GB</b><span>RAM</span></div><div><b>4</b><span>vCPU</span></div><div><b>100 GB</b><span>SSD</span></div><div><b>1 Gbit</b><span>rede local</span></div></div>
        <div className="sv-campo"><span>sistema</span>
          <div className="sv-distros">{(Object.keys(DISTROS) as Distro[]).map((d) => (
            <button key={d} className={distro === d ? 'ativo' : ''} onClick={() => setDistro(d)}>
              <span className="sv-distro-marca" style={{ background: DISTROS[d].cor }}>{DISTROS[d].nome[0]}</span>
              <b>{DISTROS[d].nome} <small>{DISTROS[d].versao}</small></b>
              <span>{DISTROS[d].detalhe}</span>
            </button>
          ))}</div>
        </div>
        <label className="sv-campo"><span>nome da máquina</span><input value={host} onChange={(e) => setHost(e.target.value)} spellCheck={false} /></label>
        <div className="sv-campo"><span>rede</span><code>192.168.0.50/24 · gateway 192.168.0.1</code></div>
        <button className="botao principal sv-ligar" onClick={ligar}>⏻ Ligar o servidor</button>
      </div>
    </div>
  )
}

// ---------- a página ----------

export function Servidor() {
  const [salvo, setSalvo] = useState<Salvo | undefined>(carregar)
  const [sh, setSh] = useState<ShellCluster | undefined>(() => (salvo ? reconstruir(salvo) : undefined))
  const [versao, setVersao] = useState(0)
  const [aba, setAba] = useState<'terminal' | 'cluster' | 'navegador'>('terminal')
  const [sessoes, setSessoes] = useState<{ id: string; ns?: string; pod?: string; titulo: string }[]>([{ id: 'srv', titulo: 'servidor' }])
  const [sessao, setSessao] = useState('srv')
  const [comando, setComando] = useState<{ texto: string; n: number }>()
  const [aberto, setAberto] = useState<Record<string, boolean>>({})
  const [parabens, setParabens] = useState(false)
  const cwds = useRef<Record<string, string>>({})
  const salvoRef = useRef(salvo)
  salvoRef.current = salvo

  const registrar = useCallback((s: string, l: string) => {
    const atual = salvoRef.current
    if (!atual) return
    const novo = { ...atual, hist: [...atual.hist, { s, l }] }
    setSalvo(novo)
    guardar(novo)
    setVersao((v) => v + 1)
  }, [])

  const ligar = (distro: Distro, host: string) => {
    const s: Salvo = { distro, host, hist: [] }
    guardar(s)
    setSalvo(s)
    setSh(criarShell(s))
  }
  const desligar = () => {
    if (!confirm('Apagar este servidor e começar do zero? Tudo que foi feito nele se perde.')) return
    guardar(undefined)
    setSalvo(undefined)
    setSh(undefined)
    setSessoes([{ id: 'srv', titulo: 'servidor' }])
    setSessao('srv')
  }

  const visitou = useCallback((ok: boolean) => {
    const atual = salvoRef.current
    if (ok && atual && !atual.navegou) { const novo = { ...atual, navegou: true }; setSalvo(novo); guardar(novo) }
  }, [])

  const abrirPod = (p: Pod) => {
    const id = `pod:${p.ns}/${p.nome}`
    if (!sessoes.some((s) => s.id === id)) setSessoes((x) => [...x, { id, ns: p.ns, pod: p.nome, titulo: `${p.dono} …${curto(p)}` }])
    setSessao(id)
    setAba('terminal')
  }
  const levar = (c: string) => { setAba('terminal'); setSessao('srv'); setComando({ texto: c, n: Date.now() }) }

  const estado = useMemo(() => {
    if (!sh || !salvo) return []
    return DESAFIOS.map((d) => ({ ...d, feitos: d.passos.map((p) => p.feito(sh, salvo)) }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sh, salvo, versao])
  const d1ok = estado[0]?.feitos.every(Boolean)
  const jaComemorou = useRef(false)
  useEffect(() => { if (d1ok && !jaComemorou.current && salvo?.hist.length) { jaComemorou.current = true; setParabens(true) } }, [d1ok, salvo])
  useEffect(() => { if (d1ok) jaComemorou.current = true }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!sh || !salvo) return <main className="sv-pagina sv-inicio"><Instalar aoLigar={ligar} /></main>

  const deb = salvo.distro === 'debian'
  const memUsada = Math.round(1.1 * 1024 + (sh.k3s ? 620 : 0) + sh.pods.filter((p) => p.fase === 'Running').reduce((s, p) => s + p.memMi * 0.55 + 12, 0))
  const atualPasso = estado.flatMap((d, i) => d.passos.map((p, k) => ({ d: i, k, p, f: d.feitos[k] }))).find((x) => !x.f && (x.d === 0 || estado[0].feitos.every(Boolean)))

  return (
    <main className="sv-pagina">
      <div className="sv-maq">
        <div className="sv-maq-id">
          <span className="sv-maq-luz" />
          <div><b>{salvo.host}</b><small>{DISTROS[salvo.distro].nome} {DISTROS[salvo.distro].versao} · 192.168.0.50</small></div>
        </div>
        <div className="sv-maq-uso">
          <span>memória</span><div className="vc-barra"><i style={{ width: `${(memUsada / 7951) * 100}%` }} /></div><code>{(memUsada / 1024).toFixed(1)} / 7,8 GiB</code>
        </div>
        <div className="sv-maq-k">{sh.k3s ? <><span className={`vc-luz ${sh.nodePronto() ? 'ok' : 'espera'}`} />k3s v1.31.4 · {sh.pods.filter((p) => p.fase === 'Running').length} pods rodando</> : <span className="sv-sem">sem Kubernetes</span>}</div>
        <button className="botao pequeno" onClick={desligar} title="Apaga o servidor e volta para a escolha da distro">Recomeçar do zero</button>
      </div>

      <div className="sv-grade">
        <aside className="sv-arvore">
          <div className="sv-arv-titulo">infraestrutura</div>
          <button className={`sv-arv-no nivel0 ${sessao === 'srv' && aba === 'terminal' ? 'ativo' : ''}`} onClick={() => { setAba('terminal'); setSessao('srv') }}>
            <span className="sv-ico">▣</span><b>{salvo.host}</b><small>{deb ? 'Debian 12' : 'Rocky 9'}</small>
          </button>
          <div className="sv-arv-filhos">
            <div className="sv-arv-folha"><span className={`vc-luz ${sh.servicos.ssh?.ativo !== false ? 'ok' : 'espera'}`} />ssh</div>
            <div className="sv-arv-folha"><span className={`vc-luz ${sh.k3s ? (sh.servicos.k3s?.ativo ? 'ok' : 'erro') : 'off'}`} />k3s {sh.k3s ? '' : <em>não instalado</em>}</div>
            {sh.k3s && (
              <>
                <button className={`sv-arv-no nivel1 ${aba === 'cluster' ? 'ativo' : ''}`} onClick={() => setAba('cluster')}><span className="sv-ico">☸</span><b>cluster</b><small>1 node</small></button>
                <div className="sv-arv-filhos">
                  <button className="sv-arv-no nivel2" onClick={() => { setAba('terminal'); setSessao('srv') }} title="O node é esta mesma máquina: o terminal do servidor é o terminal do node"><span className={`vc-luz ${sh.nodePronto() ? 'ok' : 'espera'}`} /><b>node {salvo.host}</b></button>
                  {['loja', 'kube-system'].filter((ns) => sh.pods.some((p) => p.ns === ns) || sh.obj('Namespace', ns, '')).map((ns) => (
                    <div key={ns} className="sv-arv-filhos">
                      <button className="sv-arv-no nivel3" onClick={() => setAberto({ ...aberto, [ns]: !(aberto[ns] ?? ns === 'loja') })}><span className="sv-ico">{(aberto[ns] ?? ns === 'loja') ? '▾' : '▸'}</span><b>{ns}</b><small>{sh.pods.filter((p) => p.ns === ns).length} pods</small></button>
                      {(aberto[ns] ?? ns === 'loja') && sh.pods.filter((p) => p.ns === ns).map((p) => (
                        <button key={p.nome} className={`sv-arv-no nivel4 ${sessao === `pod:${p.ns}/${p.nome}` && aba === 'terminal' ? 'ativo' : ''}`} onClick={() => (p.fase === 'Running' && ns !== 'kube-system' ? abrirPod(p) : setAba('cluster'))} title={p.fase === 'Running' && ns !== 'kube-system' ? 'Abrir terminal neste pod' : p.fase}>
                          <span className={`vc-luz ${CORES[p.fase] ?? 'erro'}`} /><b>{p.dono}</b><code>{p.nome.slice(-5)}</code>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </aside>

        <section className="sv-centro">
          <div className="sv-abas" role="tablist">
            <button role="tab" aria-selected={aba === 'terminal'} onClick={() => setAba('terminal')}>Terminal</button>
            <button role="tab" aria-selected={aba === 'cluster'} onClick={() => setAba('cluster')}>Cluster {sh.k3s && <span className="sv-conta">{sh.pods.filter((p) => p.ns === 'loja').length}</span>}</button>
            <button role="tab" aria-selected={aba === 'navegador'} onClick={() => setAba('navegador')}>Navegador</button>
          </div>
          <div className={`sv-painel ${aba === 'terminal' ? '' : 'oculto'}`}>
            <div className="sv-sessoes">
              {sessoes.map((s) => (
                <button key={s.id} className={sessao === s.id ? 'ativa' : ''} onClick={() => setSessao(s.id)}>
                  <span className={s.pod ? 'sv-s-pod' : 'sv-s-srv'}>{s.pod ? '◆' : '▣'}</span>{s.titulo}
                  {s.pod && <i onClick={(e) => { e.stopPropagation(); setSessoes((x) => x.filter((y) => y.id !== s.id)); if (sessao === s.id) setSessao('srv') }} aria-label="Fechar">×</i>}
                </button>
              ))}
            </div>
            {sessoes.map((s) => (
              <Terminal key={s.id} ativo={aba === 'terminal' && sessao === s.id}
                comando={s.id === 'srv' ? comando : undefined}
                abertura={s.pod ? `kubectl -n ${s.ns} exec -it ${s.pod} -- ${s.pod.startsWith('loja-db') ? 'bash' : 'sh'}\n(você está dentro do pod: um container isolado, com o próprio sistema de arquivos. "exit" fecha a aba.)` : `${deb ? 'Debian GNU/Linux 12' : 'Rocky Linux 9.5 (Blue Onyx)'} · ${salvo.host} · ssh marina@192.168.0.50\nLast login: Sun Dec 13 00:08:12 2026 from 192.168.0.23\n\nOs arquivos da loja estão em ~/loja. Comece pelo desafio à direita.`}
                prompt={() => (s.pod ? sh.promptPod(sh.pods.find((p) => p.nome === s.pod) ?? ({ imagem: '', nome: s.pod } as Pod), cwds.current[s.pod] ?? (s.pod.startsWith('loja-api') ? '/app' : '/')) : sh.prompt())}
                completar={s.pod ? undefined : (l) => sh.completar(l)}
                executar={(l) => {
                  if (s.pod) {
                    const r = executarEmPod(sh, s.ns!, s.pod, l, cwds.current)
                    registrar(s.id, l)
                    if (r.fim) setTimeout(() => { setSessoes((x) => x.filter((y) => y.id !== s.id)); setSessao('srv') }, 400)
                    return { saida: r.saida }
                  }
                  const saida = sh.rodar(l).replace(/\n$/, '')
                  registrar('srv', l)
                  return { saida }
                }} />
            ))}
          </div>
          {aba === 'cluster' && <div className="sv-painel"><VistaCluster sh={sh} aoTerminal={abrirPod} aoComando={levar} /></div>}
          {aba === 'navegador' && <div className="sv-painel"><Navegador sh={sh} versao={versao} aoVisitar={visitou} aoTick={() => { sh.passar(); registrar('tick', '') }} /></div>}
        </section>

        <aside className="sv-desafios">
          {estado.map((d, i) => {
            const bloqueado = i > 0 && !estado[0].feitos.every(Boolean)
            const n = d.feitos.filter(Boolean).length
            return (
              <div key={d.id} className={`sv-desafio ${bloqueado ? 'bloqueado' : ''}`}>
                <div className="sv-des-cab">
                  <span className="sv-des-num">{i + 1}</span>
                  <div><b>{d.titulo}</b><small>{bloqueado ? 'termine o desafio 1 para liberar' : d.resumo}</small></div>
                  <span className="sv-des-conta">{n}/{d.passos.length}</span>
                </div>
                {!bloqueado && (
                  <ol className="sv-passos">
                    {d.passos.map((p, k) => {
                      const atual = atualPasso?.d === i && atualPasso.k === k
                      return (
                        <li key={p.id} className={`${d.feitos[k] ? 'feito' : ''} ${atual ? 'atual' : ''}`}>
                          <div className="sv-passo-cab"><span className="sv-check">{d.feitos[k] ? '✓' : k + 1}</span><b>{p.titulo}</b></div>
                          {atual && (
                            <div className="sv-passo-corpo">
                              <p>{p.porque}</p>
                              {p.comandos.map((c) => <button key={c} className="vc-cmd" onClick={() => levar(c)} title="Levar para o terminal"><code>{c}</code></button>)}
                              {p.id === 'navegar' && <button className="botao pequeno principal" onClick={() => setAba('navegador')}>Abrir o navegador</button>}
                              {p.travou && (
                                <details className="sv-travou"><summary>Travou?</summary><p>{p.travou.texto}</p>{p.travou.comandos.map((c) => <button key={c} className="vc-cmd" onClick={() => levar(c)}><code>{c}</code></button>)}</details>
                              )}
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                )}
              </div>
            )
          })}
          <p className="sv-nota">Clicar num comando leva ele para o terminal; o Enter é com você. A cada comando, o tempo do cluster anda um pouco.</p>
        </aside>
      </div>

      {parabens && (
        <div className="sv-modal" onClick={() => setParabens(false)}>
          <div className="sv-modal-caixa" onClick={(e) => e.stopPropagation()}>
            <div className="sv-modal-ico">🎉</div>
            <h2>A Acme Shop está no ar</h2>
            <p>Num servidor seu, com {deb ? 'Debian' : 'Rocky'}: Kubernetes instalado, banco com disco persistente, API com duas réplicas, site publicado por um Ingress. É a mesma arquitetura de muita loja de verdade.</p>
            <div className="sv-modal-acoes"><button className="botao principal" onClick={() => { setParabens(false); setAba('navegador') }}>Ver a loja</button><button className="botao" onClick={() => setParabens(false)}>Ir para o desafio 2</button></div>
          </div>
        </div>
      )}
    </main>
  )
}
