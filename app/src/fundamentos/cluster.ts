import { ShellServicos, type OpcoesServicos } from './servicos'

/**
 * O "Meu servidor": uma máquina on-premise de 8 GB com um k3s simulado em cima
 * do shell de sempre. Pods com estados de verdade (ContainerCreating, Pending por
 * falta de memória, CreateContainerConfigError, CrashLoopBackOff), kubectl,
 * exec nos pods, psql no banco e o site servido pelo Traefik.
 * O tempo anda um passo a cada comando.
 */

type R = { out: string; err: string; cod: number }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Y = any

// ---------- YAML (o suficiente para manifestos) ----------

export class ErroYaml extends Error {}

const escalar = (s: string): Y => {
  s = s.trim()
  if (/^".*"$|^'.*'$/.test(s)) return s.slice(1, -1)
  if (s === '{}') return {}
  if (s === '[]') return []
  if (/^\[.*\]$/.test(s)) return s.slice(1, -1).split(',').map((x) => escalar(x)).filter((x) => x !== '')
  if (s === 'null' || s === '~') return null
  return s
}

export function lerYaml(texto: string): Y[] {
  const docs: Y[] = []
  for (const bloco of texto.split(/^---\s*$/m)) {
    const ls: { ind: number; t: string; n: number }[] = []
    const linhasDoc = bloco.split('\n')
    const base = texto.slice(0, texto.indexOf(bloco)).split('\n').length - 1
    linhasDoc.forEach((l, i) => {
      if (/\t/.test(l.match(/^\s*/)![0])) throw new ErroYaml(`yaml: line ${base + i + 1}: found character that cannot start any token`)
      const semCom = l.replace(/\s+#.*$|^\s*#.*$/, '')
      if (!semCom.trim()) return
      ls.push({ ind: semCom.match(/^ */)![0].length, t: semCom.trim(), n: base + i + 1 })
    })
    if (!ls.length) continue
    const i = { v: 0 }
    const mapa = (ind: number): Y => {
      const o: Record<string, Y> = {}
      while (i.v < ls.length && ls[i.v].ind === ind && !/^-(\s|$)/.test(ls[i.v].t)) {
        const l = ls[i.v]
        const m = l.t.match(/^("[^"]*"|'[^']*'|[^:]+?):(?:\s+(.*)|$)/)
        if (!m) throw new ErroYaml(`yaml: line ${l.n}: could not find expected ':'`)
        i.v++
        const k = escalar(m[1])
        const v = m[2]?.trim() ?? ''
        if (v === '|' || v === '>') {
          const partes: string[] = []
          while (i.v < ls.length && ls[i.v].ind > ind) partes.push(ls[i.v++].t)
          o[k] = partes.join(v === '|' ? '\n' : ' ') + '\n'
        } else if (v) o[k] = escalar(v)
        else if (i.v < ls.length && ls[i.v].ind > ind) o[k] = bloco2(ls[i.v].ind)
        else if (i.v < ls.length && ls[i.v].ind === ind && /^-(\s|$)/.test(ls[i.v].t)) o[k] = lista(ind)
        else o[k] = null
      }
      if (i.v < ls.length && ls[i.v].ind > ind) throw new ErroYaml(`yaml: line ${ls[i.v].n}: mapping values are not allowed in this context`)
      return o
    }
    const lista = (ind: number): Y[] => {
      const arr: Y[] = []
      while (i.v < ls.length && ls[i.v].ind === ind && /^-(\s|$)/.test(ls[i.v].t)) {
        const l = ls[i.v]
        const resto = l.t.slice(1).trim()
        if (!resto) { i.v++; arr.push(i.v < ls.length && ls[i.v].ind > ind ? bloco2(ls[i.v].ind) : null); continue }
        if (/^("[^"]*"|'[^']*'|[^'"\s][^:]*):(\s|$)/.test(resto)) {
          const recuo = ind + (l.t.length - resto.length)
          ls[i.v] = { ind: recuo, t: resto, n: l.n }
          arr.push(mapa(recuo))
        } else { arr.push(escalar(resto)); i.v++ }
      }
      return arr
    }
    const bloco2 = (ind: number): Y => (/^-(\s|$)/.test(ls[i.v].t) ? lista(ind) : mapa(ind))
    const doc = bloco2(ls[0].ind)
    if (i.v < ls.length) throw new ErroYaml(`yaml: line ${ls[i.v].n}: did not find expected key`)
    docs.push(doc)
  }
  return docs
}

// ---------- modelo ----------

export interface Obj { kind: string; nome: string; ns: string; doc: Y; criado: number }
export interface Evento { tipo: 'Normal' | 'Warning'; motivo: string; de: string; msg: string; t: number; alvo: string; ns: string }
export interface Pod {
  nome: string
  ns: string
  dono: string
  hash: string
  app: string
  container: string
  imagem: string
  env: { nome: string; valor?: string; secret?: [string, string]; cm?: [string, string] }[]
  pvcs: string[]
  memMi: number
  cpuM: number
  porta?: number
  nasceu: number
  agendado: boolean
  reinicios: number
  fase: string
  pronto: boolean
  ip: string
  logs: string[]
  logsAnteriores: string[]
  desde?: number
  ultimaFalha?: number
}
export interface Produto { id: number; nome: string; preco: number; estoque: number }

export const PRODUTOS_INICIAIS: Produto[] = [
  { id: 1, nome: 'Camiseta Tux', preco: 79.9, estoque: 42 },
  { id: 2, nome: 'Caneca sudo make coffee', preco: 49.9, estoque: 18 },
  { id: 3, nome: 'Kit de adesivos do terminal', preco: 19.9, estoque: 120 },
  { id: 4, nome: 'Moletom Acme Cloud', preco: 189.9, estoque: 9 },
  { id: 5, nome: 'Teclado mecânico 60%', preco: 349, estoque: 5 },
  { id: 6, nome: 'Mousepad mapa de rede', preco: 59.9, estoque: 33 },
]

const IMAGENS: Record<string, 'db' | 'api' | 'web' | 'sistema' | 'generica'> = {
  'postgres:16': 'db', 'docker.io/library/postgres:16': 'db', 'postgres:16-alpine': 'db',
  'ghcr.io/acme/loja-api:1.4.2': 'api', 'ghcr.io/acme/loja-api:1.4': 'api',
  'ghcr.io/acme/loja-web:2.1.0': 'web', 'ghcr.io/acme/loja-web:2.1': 'web',
  'nginx:1.27': 'generica', 'nginx:1.27-alpine': 'generica', 'nginx': 'generica', 'busybox': 'generica', 'alpine:3.20': 'generica',
}
const tipoImagem = (img: string) => IMAGENS[img] ?? (img.startsWith('rancher/') ? 'sistema' : undefined)

const memoriaMi = (v: string | undefined, padrao: number) => {
  if (!v) return padrao
  const m = String(v).match(/^(\d+(?:\.\d+)?)(Mi|Gi|M|G|Ki)?$/)
  if (!m) return padrao
  const n = Number(m[1])
  return m[2] === 'Gi' || m[2] === 'G' ? n * 1024 : m[2] === 'Ki' ? n / 1024 : n
}
const cpuMili = (v: string | undefined, padrao: number) => (!v ? padrao : String(v).endsWith('m') ? Number(String(v).slice(0, -1)) : Number(v) * 1000)

const ALFABETO = 'bcdfghjklmnpqrstvwxz2456789'
const hashTexto = (s: string, n: number) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  let out = ''
  for (let i = 0; i < n; i++) { out += ALFABETO[Math.abs(h) % ALFABETO.length]; h = Math.imul(h ^ (i + 7), 16777619) }
  return out
}
const idade = (ticks: number) => { const s = Math.max(1, ticks) * 20; return s < 120 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m` : `${Math.floor(s / 3600)}h` }
const tab = (linhas: string[][]) => {
  const w = linhas[0].map((_, c) => Math.max(...linhas.map((l) => (l[c] ?? '').length)))
  return linhas.map((l) => l.map((x, c) => (c === l.length - 1 ? x : x.padEnd(w[c] + 3))).join('').trimEnd()).join('\n')
}

const ALOCAVEL_MI = 7651
const CPU_M = 4000

export interface OpcoesCluster extends OpcoesServicos { ipServidor?: string }

export class ShellCluster extends ShellServicos {
  k3s = false
  instaladoEm = 0
  tick = 0
  objs: Obj[] = []
  pods: Pod[] = []
  eventos: Evento[] = []
  /** Dados do PostgreSQL, guardados no volume (sobrevivem ao pod). */
  volumes: Record<string, Produto[]> = {}
  podAtual?: { ns: string; nome: string; cwd: string }
  marcas = new Set<string>()
  ipServidor: string
  private contaPod = 0
  private roda = 0
  private profK = 0

  constructor(o: OpcoesCluster = {}) {
    super(o)
    this.ipServidor = o.ipServidor ?? '192.168.0.50'
  }

  // ---------- o tempo ----------

  override rodar(linha: string): string {
    if (this.profK > 0) return super.rodar(linha)
    if (this.podAtual) {
      const p = this.pods.find((x) => x.nome === this.podAtual!.nome && x.ns === this.podAtual!.ns)
      if (!p) { this.podAtual = undefined; return 'command terminated with exit code 137\n' }
      const r = this.noPod(p, linha.trim(), true)
      return r
    }
    this.passar()
    this.profK++
    try {
      const out = super.rodar(linha)
      this.reconciliar()
      return out
    } finally { this.profK-- }
  }

  passar() { this.tick++; this.reconciliar() }

  override prompt() {
    if (this.podAtual) {
      const p = this.pods.find((x) => x.nome === this.podAtual!.nome)
      return p ? this.promptPod(p, this.podAtual.cwd) : super.prompt()
    }
    return super.prompt()
  }

  // ---------- objetos ----------

  obj(kind: string, nome: string, ns = 'default') { return this.objs.find((o) => o.kind === kind && o.nome === nome && o.ns === ns) }
  doTipo(kind: string, ns?: string) { return this.objs.filter((o) => o.kind === kind && (!ns || o.ns === ns)) }

  private evento(alvo: string, ns: string, tipo: Evento['tipo'], motivo: string, de: string, msg: string) {
    const ult = this.eventos.find((e) => e.alvo === alvo && e.motivo === motivo && e.msg === msg)
    if (ult) { ult.t = this.tick; return }
    this.eventos.push({ alvo, ns, tipo, motivo, de, msg, t: this.tick })
  }

  ipDoServico(o: Obj) { const h = hashTexto(o.ns + o.nome, 3); return `10.43.${(h.charCodeAt(0) * 7) % 250}.${(h.charCodeAt(1) * 13) % 250}` }

  endpoints(svc: Obj) {
    const sel = svc.doc?.spec?.selector ?? {}
    return this.pods.filter((p) => p.ns === svc.ns && p.pronto && Object.entries(sel).every(([k, v]) => k === 'app' && p.app === v))
  }

  private instalarK3s(): R {
    if (this.user !== 'root') return { out: '', err: '[ERROR]  You need to be root to perform this install\n', cod: 1 }
    const deb = this.familia === 'debian'
    const linhas = ['[INFO]  Finding release for channel stable', '[INFO]  Using v1.31.4+k3s1 as release', '[INFO]  Downloading hash https://github.com/k3s-io/k3s/releases/download/v1.31.4+k3s1/sha256sum-amd64.txt', '[INFO]  Downloading binary https://github.com/k3s-io/k3s/releases/download/v1.31.4+k3s1/k3s', '[INFO]  Verifying binary download', '[INFO]  Installing k3s to /usr/local/bin/k3s',
      ...(deb ? ['[INFO]  Skipping installation of SELinux RPM'] : ['[INFO]  Finding available k3s-selinux versions', 'Installing:', ' k3s-selinux   noarch   1.6-1.el9   rancher-k3s-common-stable   22 k', 'Complete!']),
      '[INFO]  Creating /usr/local/bin/kubectl symlink to k3s', '[INFO]  Creating /usr/local/bin/crictl symlink to k3s', '[INFO]  Creating /usr/local/bin/ctr symlink to k3s', '[INFO]  Creating killall script /usr/local/bin/k3s-killall.sh', '[INFO]  Creating uninstall script /usr/local/bin/k3s-uninstall.sh', '[INFO]  env: Creating environment file /etc/systemd/system/k3s.service.env', '[INFO]  systemd: Creating service file /etc/systemd/system/k3s.service', '[INFO]  systemd: Enabling k3s unit', 'Created symlink /etc/systemd/system/multi-user.target.wants/k3s.service → /etc/systemd/system/k3s.service.', '[INFO]  systemd: Starting k3s']
    if (this.k3s) return { out: linhas.slice(0, 2).join('\n') + '\n[INFO]  Skipping binary downloaded, installed k3s matches hash\n' + linhas.slice(-2).join('\n') + '\n', err: '', cod: 0 }
    this.colocar('/usr/local/bin/k3s', { t: 'f', c: '\u007fELF (binário do k3s)\n', dono: 'root', modo: 0o755 })
    for (const n of ['kubectl', 'crictl', 'ctr']) this.colocar(`/usr/local/bin/${n}`, { t: 'l', alvo: '/usr/local/bin/k3s' })
    this.colocar('/etc/rancher/k3s/k3s.yaml', { t: 'f', c: `apiVersion: v1\nclusters:\n- cluster:\n    certificate-authority-data: LS0tLS1CRUdJTiBDRVJUSUZJQ0FURS0tLS0t\n    server: https://127.0.0.1:6443\n  name: default\ncontexts:\n- context:\n    cluster: default\n    user: default\n  name: default\ncurrent-context: default\nkind: Config\nusers:\n- name: default\n  user:\n    client-certificate-data: LS0tLS1CRUdJTiBDRVJUSUZJQ0FURS0tLS0t\n    client-key-data: LS0tLS1CRUdJTiBFQyBQUklWQVRFIEtFWS0tLS0t\n`, dono: 'root', modo: 0o600 })
    this.colocar('/etc/systemd/system/k3s.service', { t: 'f', c: '[Unit]\nDescription=Lightweight Kubernetes\nDocumentation=https://k3s.io\nWants=network-online.target\nAfter=network-online.target\n\n[Service]\nType=notify\nExecStart=/usr/local/bin/k3s server\nKillMode=process\nDelegate=yes\nRestart=always\n\n[Install]\nWantedBy=multi-user.target\n', dono: 'root', modo: 0o644 })
    this.servicos.k3s = { descricao: 'Lightweight Kubernetes', ativo: true, habilitado: true }
    this.k3s = true
    this.instaladoEm = this.tick
    this.escutando.push({ proto: 'tcp', addr: '*', porta: 6443, processo: 'k3s-server' }, { proto: 'tcp', addr: '*', porta: 10250, processo: 'k3s-server' }, { proto: 'tcp', addr: '0.0.0.0', porta: 80, processo: 'traefik' }, { proto: 'tcp', addr: '0.0.0.0', porta: 443, processo: 'traefik' })
    this.mem.base += 620
    this.registrarJ('k3s', 6, 'Starting k3s v1.31.4+k3s1 (a8f39b4e)')
    this.registrarJ('k3s', 6, 'Running kube-apiserver --advertise-port=6443 --allow-privileged=true --anonymous-auth=false')
    this.registrarJ('k3s', 6, `Node ${this.host} registered`)
    this.objs.push({ kind: 'Namespace', nome: 'default', ns: '', doc: {}, criado: this.tick }, { kind: 'Namespace', nome: 'kube-system', ns: '', doc: {}, criado: this.tick }, { kind: 'Namespace', nome: 'kube-public', ns: '', doc: {}, criado: this.tick })
    const sis: [string, string, number, number][] = [['coredns', 'rancher/mirrored-coredns-coredns:1.12.0', 70, 100], ['local-path-provisioner', 'rancher/local-path-provisioner:v0.0.30', 32, 0], ['metrics-server', 'rancher/mirrored-metrics-server:v0.7.2', 70, 100], ['traefik', 'rancher/mirrored-library-traefik:3.1.6', 64, 0]]
    for (const [nome, img, mem, cpu] of sis) this.objs.push({ kind: 'Deployment', nome, ns: 'kube-system', criado: this.tick, doc: { spec: { replicas: 1, template: { metadata: { labels: { app: nome } }, spec: { containers: [{ name: nome, image: img, resources: { requests: { memory: `${mem}Mi`, cpu: `${cpu}m` } } }] } } } } })
    this.objs.push({ kind: 'Service', nome: 'kubernetes', ns: 'default', criado: this.tick, doc: { spec: { ports: [{ port: 443 }] } } }, { kind: 'Service', nome: 'kube-dns', ns: 'kube-system', criado: this.tick, doc: { spec: { selector: { app: 'coredns' }, ports: [{ port: 53, protocol: 'UDP' }] } } }, { kind: 'Service', nome: 'traefik', ns: 'kube-system', criado: this.tick, doc: { spec: { type: 'LoadBalancer', selector: { app: 'traefik' }, ports: [{ port: 80 }, { port: 443 }] } } })
    this.reconciliar()
    return { out: linhas.join('\n') + '\n', err: '', cod: 0 }
  }

  nodePronto() { return this.k3s && this.servicos.k3s?.ativo && this.tick - this.instaladoEm >= 1 }

  // ---------- o controlador ----------

  reconciliar() {
    if (!this.k3s || !this.servicos.k3s?.ativo) return
    for (const d of this.doTipo('Deployment')) {
      const tpl = d.doc?.spec?.template ?? {}
      const hash = hashTexto(JSON.stringify(tpl), 10).replace(/^(.{10}).*/, '$1')
      const quer = Number(d.doc?.spec?.replicas ?? 1)
      const meus = this.pods.filter((p) => p.ns === d.ns && p.dono === d.nome)
      const novos = meus.filter((p) => p.hash === hash)
      const velhos = meus.filter((p) => p.hash !== hash)
      for (let k = novos.length; k < quer; k++) {
        const pod = this.criarPod(d, tpl, hash)
        if (pod) { this.pods.push(pod); novos.push(pod) }
      }
      for (const extra of novos.slice(quer).reverse()) this.removerPod(extra, 'Killing')
      const prontosNovos = novos.slice(0, quer).filter((p) => p.pronto).length
      if (velhos.length && (prontosNovos >= quer || velhos.every((p) => !p.pronto))) for (const v of velhos) this.removerPod(v, 'Killing')
    }
    for (const p of this.pods) this.avaliar(p)
  }

  private criarPod(d: Obj, tpl: Y, hash: string): Pod | undefined {
    const c = tpl?.spec?.containers?.[0]
    if (!c) return undefined
    const sufixo = hashTexto(`${d.nome}-${this.contaPod++}`, 5)
    const env = ((c.env ?? []) as Y[]).map((e) => ({ nome: String(e.name), valor: e.value !== undefined && e.value !== null ? String(e.value) : undefined, secret: e.valueFrom?.secretKeyRef ? [String(e.valueFrom.secretKeyRef.name), String(e.valueFrom.secretKeyRef.key)] as [string, string] : undefined, cm: e.valueFrom?.configMapKeyRef ? [String(e.valueFrom.configMapKeyRef.name), String(e.valueFrom.configMapKeyRef.key)] as [string, string] : undefined }))
    const pvcs = ((tpl?.spec?.volumes ?? []) as Y[]).filter((v) => v?.persistentVolumeClaim?.claimName).map((v) => String(v.persistentVolumeClaim.claimName))
    const nome = `${d.nome}-${hash}-${sufixo}`
    this.evento(`replicaset/${d.nome}-${hash}`, d.ns, 'Normal', 'SuccessfulCreate', 'replicaset-controller', `Created pod: ${nome}`)
    return {
      nome, ns: d.ns, dono: d.nome, hash, app: String(tpl?.metadata?.labels?.app ?? d.nome), container: String(c.name ?? d.nome), imagem: String(c.image ?? ''),
      env, pvcs, memMi: memoriaMi(c.resources?.requests?.memory, 0), cpuM: cpuMili(c.resources?.requests?.cpu, 0), porta: Number(c.ports?.[0]?.containerPort ?? 0) || undefined,
      nasceu: this.tick, agendado: false, reinicios: 0, fase: 'Pending', pronto: false, ip: `10.42.0.${(this.contaPod * 3 + 7) % 250}`, logs: [], logsAnteriores: [],
    }
  }

  private removerPod(p: Pod, motivo: string) {
    this.pods = this.pods.filter((x) => x !== p)
    this.evento(`pod/${p.nome}`, p.ns, 'Normal', motivo, 'kubelet', `Stopping container ${p.container}`)
    if (this.podAtual?.nome === p.nome) this.podAtual = undefined
  }

  valorEnv(p: Pod, nome: string): { valor?: string; erro?: string } {
    const e = p.env.find((x) => x.nome === nome)
    if (!e) return {}
    if (e.valor !== undefined) return { valor: e.valor }
    if (e.secret) {
      const s = this.obj('Secret', e.secret[0], p.ns)
      if (!s) return { erro: `secret "${e.secret[0]}" not found` }
      const v = s.doc?.dados?.[e.secret[1]]
      if (v === undefined) return { erro: `couldn't find key ${e.secret[1]} in Secret ${p.ns}/${e.secret[0]}` }
      return { valor: v }
    }
    if (e.cm) {
      const c = this.obj('ConfigMap', e.cm[0], p.ns)
      if (!c) return { erro: `configmap "${e.cm[0]}" not found` }
      const v = c.doc?.data?.[e.cm[1]]
      return v === undefined ? { erro: `couldn't find key ${e.cm[1]} in ConfigMap ${p.ns}/${e.cm[0]}` } : { valor: String(v) }
    }
    return {}
  }

  usoMemoria(excluir?: Pod) { return this.pods.filter((p) => p.agendado && p !== excluir).reduce((s, p) => s + p.memMi, 0) }

  private avaliar(p: Pod) {
    const idadeP = this.tick - p.nasceu
    const alvo = `pod/${p.nome}`
    if (!p.agendado) {
      for (const c of p.pvcs) if (!this.obj('PersistentVolumeClaim', c, p.ns)) { p.fase = 'Pending'; this.evento(alvo, p.ns, 'Warning', 'FailedScheduling', 'default-scheduler', `0/1 nodes are available: persistentvolumeclaim "${c}" not found. preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.`); return }
      const cpuUsada = this.pods.filter((x) => x.agendado && x !== p).reduce((t, x) => t + x.cpuM, 0)
      if (cpuUsada + p.cpuM > CPU_M) { p.fase = 'Pending'; this.evento(alvo, p.ns, 'Warning', 'FailedScheduling', 'default-scheduler', '0/1 nodes are available: 1 Insufficient cpu. preemption: 0/1 nodes are available: 1 No preemption victims found for incoming pod.'); return }
      if (this.usoMemoria(p) + p.memMi > ALOCAVEL_MI) { p.fase = 'Pending'; this.evento(alvo, p.ns, 'Warning', 'FailedScheduling', 'default-scheduler', '0/1 nodes are available: 1 Insufficient memory. preemption: 0/1 nodes are available: 1 No preemption victims found for incoming pod.'); return }
      if (!this.nodePronto() && p.ns !== 'kube-system') { p.fase = 'Pending'; return }
      p.agendado = true
      p.nasceu = this.tick
      this.evento(alvo, p.ns, 'Normal', 'Scheduled', 'default-scheduler', `Successfully assigned ${p.ns}/${p.nome} to ${this.host}`)
      p.fase = 'ContainerCreating'
      return
    }
    const tipo = tipoImagem(p.imagem)
    if (!tipo) {
      p.fase = idadeP % 2 ? 'ErrImagePull' : 'ImagePullBackOff'
      p.pronto = false
      this.evento(alvo, p.ns, 'Warning', 'Failed', 'kubelet', `Failed to pull image "${p.imagem}": rpc error: code = NotFound desc = failed to pull and unpack image "${p.imagem}": not found`)
      return
    }
    if (idadeP < 1 && tipo !== 'sistema') { p.fase = 'ContainerCreating'; return }
    if (tipo === 'sistema') { if (this.tick - this.instaladoEm >= 2) this.subir(p, [`${p.dono} iniciado`]); else p.fase = 'ContainerCreating'; return }
    for (const e of p.env) {
      const r = this.valorEnv(p, e.nome)
      if (r.erro) { p.fase = 'CreateContainerConfigError'; p.pronto = false; this.evento(alvo, p.ns, 'Warning', 'Failed', 'kubelet', `Error: ${r.erro}`); return }
    }
    if (p.fase === 'ContainerCreating' || p.fase === 'CreateContainerConfigError' || p.fase === 'Pending') this.evento(alvo, p.ns, 'Normal', 'Pulled', 'kubelet', `Container image "${p.imagem}" already present on machine`)
    const falhaRun = this.motivoFalha(p, tipo)
    if (falhaRun) {
      if (p.fase === 'Running' && p.desde !== undefined) p.logsAnteriores = p.logs
      if (p.ultimaFalha === this.tick) return
      p.ultimaFalha = this.tick
      p.reinicios = p.fase === 'ContainerCreating' || p.fase === 'CreateContainerConfigError' ? p.reinicios : p.reinicios + 1
      p.logsAnteriores = p.logs.length ? p.logs : p.logsAnteriores
      p.logs = falhaRun
      p.fase = p.reinicios % 2 ? 'CrashLoopBackOff' : 'Error'
      p.pronto = false
      p.desde = undefined
      this.evento(alvo, p.ns, 'Warning', 'BackOff', 'kubelet', `Back-off restarting failed container ${p.container} in pod ${p.nome}_${p.ns}`)
      return
    }
    if (p.fase !== 'Running') {
      this.evento(alvo, p.ns, 'Normal', 'Started', 'kubelet', `Started container ${p.container}`)
      this.subir(p, this.logsDeInicio(p, tipo))
    }
  }

  private subir(p: Pod, logs: string[]) {
    if (p.fase !== 'Running') { p.logs = logs; p.desde = this.tick }
    p.fase = 'Running'
    p.pronto = true
  }

  private motivoFalha(p: Pod, tipo: string): string[] | undefined {
    if (tipo === 'db') {
      if (!this.valorEnv(p, 'POSTGRES_PASSWORD').valor) return ['Error: Database is uninitialized and superuser password is not specified.', '       You must specify POSTGRES_PASSWORD to a non-empty value for the', '       superuser. For example, "-e POSTGRES_PASSWORD=password" on "docker run".']
      return undefined
    }
    if (tipo === 'api') {
      const host = this.valorEnv(p, 'DB_HOST').valor ?? 'localhost'
      const svc = this.servicoPorNome(host, p.ns)
      const cab = ['> loja-api@1.4.2 start', '> node server.js', '', `[api] conectando ao banco em ${host}:5432...`]
      if (!svc) return [...cab, `Error: getaddrinfo ENOTFOUND ${host}`, '    at GetAddrInfoReqWrap.onlookupall [as oncomplete] (node:dns:120:26) {', '  errno: -3008,', "  code: 'ENOTFOUND',", "  syscall: 'getaddrinfo',", `  hostname: '${host}'`, '}', '', 'Node.js v20.18.1']
      const db = this.endpoints(svc)[0]
      if (!db) return [...cab, `Error: connect ECONNREFUSED ${this.ipDoServico(svc)}:5432`, '    at TCPConnectWrap.afterConnect [as oncomplete] (node:net:1615:16)', '', 'Node.js v20.18.1']
      const senhaDb = this.valorEnv(db, 'POSTGRES_PASSWORD').valor
      if (this.valorEnv(p, 'DB_PASSWORD').valor !== senhaDb) return [...cab, `error: password authentication failed for user "${this.valorEnv(p, 'DB_USER').valor ?? 'loja'}"`, '    at Parser.parseErrorMessage (/app/node_modules/pg-protocol/dist/parser.js:283:98)', '', 'Node.js v20.18.1']
      return undefined
    }
    return undefined
  }

  private logsDeInicio(p: Pod, tipo: string) {
    if (tipo === 'db') {
      const novo = !this.volumes[`${p.ns}/${p.pvcs[0] ?? p.nome}`]
      if (novo) this.volumes[`${p.ns}/${p.pvcs[0] ?? p.nome}`] = PRODUTOS_INICIAIS.map((x) => ({ ...x }))
      return novo
        ? ['The files belonging to this database system will be owned by user "postgres".', 'creating subdirectories ... ok', 'performing post-bootstrap initialization ... ok', 'syncing data to disk ... ok', '', 'PostgreSQL init process complete; ready for start up.', '', '2026-12-13 03:20:41.512 UTC [1] LOG:  starting PostgreSQL 16.6 (Debian 16.6-1.pgdg120+1) on x86_64-pc-linux-gnu', '2026-12-13 03:20:41.514 UTC [1] LOG:  listening on IPv4 address "0.0.0.0", port 5432', '2026-12-13 03:20:41.530 UTC [1] LOG:  database system is ready to accept connections']
        : ['PostgreSQL Database directory appears to contain a database; Skipping initialization', '', '2026-12-13 03:20:41.512 UTC [1] LOG:  starting PostgreSQL 16.6 (Debian 16.6-1.pgdg120+1) on x86_64-pc-linux-gnu', '2026-12-13 03:20:41.530 UTC [1] LOG:  database system is ready to accept connections']
    }
    if (tipo === 'api') return ['> loja-api@1.4.2 start', '> node server.js', '', `[api] conectando ao banco em ${this.valorEnv(p, 'DB_HOST').valor}:5432...`, '[api] banco ok: 1 tabela, migrações em dia', '[api] ouvindo na porta 8080']
    if (tipo === 'web') return ['/docker-entrypoint.sh: Configuration complete; ready for start up', '2026/12/13 03:20:41 [notice] 1#1: nginx/1.27.3', '2026/12/13 03:20:41 [notice] 1#1: start worker processes']
    return ['iniciado']
  }

  servicoPorNome(host: string, ns: string) {
    const m = host.match(/^([a-z0-9-]+)(?:\.([a-z0-9-]+))?(?:\.svc(?:\.cluster\.local)?)?$/)
    if (!m) return undefined
    return this.obj('Service', m[1], m[2] ?? ns)
  }

  // ---------- o site, visto pelo Traefik ----------

  produtosDoBanco(ns = 'loja'): { produtos?: Produto[]; erro?: string } {
    const api = this.obj('Service', 'loja-api', ns)
    const podsApi = api ? this.endpoints(api) : []
    if (!podsApi.length) return { erro: '502' }
    const apiPod = podsApi[this.roda % podsApi.length]
    const host = this.valorEnv(apiPod, 'DB_HOST').valor ?? ''
    const svc = this.servicoPorNome(host, ns)
    const db = svc ? this.endpoints(svc)[0] : undefined
    if (!db) return { erro: '500' }
    return { produtos: this.volumes[`${db.ns}/${db.pvcs[0] ?? db.nome}`] ?? [] }
  }

  site(host: string, caminho: string) {
    this.roda++
    if (!this.k3s || !this.servicos.k3s?.ativo || !this.pods.some((p) => p.dono === 'traefik' && p.pronto)) return { cod: 0, tipo: 'sem-conexao' as const }
    const ing = this.doTipo('Ingress').find((i) => (i.doc?.spec?.rules ?? []).some((r: Y) => r.host === host || (!r.host && host)))
    if (!ing) return { cod: 404, tipo: '404' as const }
    const regra = (ing.doc.spec.rules as Y[]).find((r) => r.host === host) ?? ing.doc.spec.rules[0]
    const back = regra?.http?.paths?.[0]?.backend?.service
    const svc = back ? this.obj('Service', String(back.name), ing.ns) : undefined
    const web = svc ? this.endpoints(svc) : []
    if (!web.length) return { cod: 503, tipo: '503' as const }
    const podWeb = web[this.roda % web.length]
    const r = this.produtosDoBanco(ing.ns)
    const apiPods = this.obj('Service', 'loja-api', ing.ns) ? this.endpoints(this.obj('Service', 'loja-api', ing.ns)!) : []
    const podApi = apiPods.length ? apiPods[this.roda % apiPods.length] : undefined
    if (caminho.startsWith('/api')) return { cod: r.erro ? Number(r.erro) : 200, tipo: 'json' as const, produtos: r.produtos, podWeb: podWeb.nome, podApi: podApi?.nome }
    return { cod: 200, tipo: 'loja' as const, produtos: r.produtos, erroApi: r.erro, podWeb: podWeb.nome, podApi: podApi?.nome }
  }

  // ---------- kubectl ----------

  private kubeAcesso(): string | undefined {
    if (!this.k3s) return undefined
    if (this.user === 'root') return undefined
    const meu = `${this.vars.HOME}/.kube/config`
    const n = this.no(meu)
    if (n?.t === 'f') return this.pode(n, 'r') ? undefined : `error: error loading config file "${meu}": open ${meu}: permission denied`
    return 'WARN[0000] Unable to read /etc/rancher/k3s/k3s.yaml, please start server with --write-kubeconfig-mode or --write-kubeconfig-group to modify kube config permissions \nerror: error loading config file "/etc/rancher/k3s/k3s.yaml": open /etc/rancher/k3s/k3s.yaml: permission denied'
  }

  private aplicar(docs: Y[], arquivo: string): R {
    const out: string[] = []
    const erros: string[] = []
    for (const d of docs) {
      if (!d || typeof d !== 'object') continue
      const kind = String(d.kind ?? '')
      const nome = String(d.metadata?.name ?? '')
      if (!kind || !nome || !d.apiVersion) { erros.push(`error: error validating "${arquivo}": error validating data: [apiVersion not set, kind not set]; if you choose to ignore these errors, turn validation off with --validate=false`); continue }
      const ns = kind === 'Namespace' ? '' : String(d.metadata?.namespace ?? 'default')
      if (ns && !this.obj('Namespace', ns, '')) { erros.push(`Error from server (NotFound): error when creating "${arquivo}": namespaces "${ns}" not found`); continue }
      const tipoRes = { Deployment: 'deployment.apps', Service: 'service', Ingress: 'ingress.networking.k8s.io', Secret: 'secret', ConfigMap: 'configmap', PersistentVolumeClaim: 'persistentvolumeclaim', Namespace: 'namespace' }[kind]
      if (!tipoRes) { erros.push(`error: resource mapping not found for name: "${nome}" namespace: "${ns}" from "${arquivo}": no matches for kind "${kind}" in version "${d.apiVersion}"`); continue }
      if (kind === 'Secret') d.dados = { ...(d.stringData ?? {}), ...Object.fromEntries(Object.entries(d.data ?? {}).map(([k, v]) => [k, atob(String(v))])) }
      const atual = this.obj(kind, nome, ns)
      if (atual) {
        const igual = JSON.stringify(atual.doc) === JSON.stringify(d)
        atual.doc = d
        out.push(`${tipoRes}/${nome} ${igual ? 'unchanged' : 'configured'}`)
      } else {
        this.objs.push({ kind, nome, ns, doc: d, criado: this.tick })
        out.push(`${tipoRes}/${nome} created`)
      }
    }
    this.reconciliar()
    return { out: out.length ? out.join('\n') + '\n' : '', err: erros.length ? erros.join('\n') + '\n' : '', cod: erros.length ? 1 : 0 }
  }

  private kubectl(a: string[], entrada?: string): R {
    const ok = (s: string) => ({ out: s.endsWith('\n') || !s ? s : s + '\n', err: '', cod: 0 })
    const falha = (s: string, cod = 1) => ({ out: '', err: s.endsWith('\n') ? s : s + '\n', cod })
    if (!this.k3s) return falha('bash: kubectl: command not found', 127)
    const acesso = this.kubeAcesso()
    if (acesso) return falha(acesso)
    if (!this.servicos.k3s?.ativo) return falha('The connection to the server 127.0.0.1:6443 was refused - did you specify the right host or port?')
    // separa as opções
    const sep = a.indexOf('--')
    const depois = sep >= 0 ? a.slice(sep + 1) : []
    const antes = sep >= 0 ? a.slice(0, sep) : a
    let ns = 'default'
    let todos = false
    let saida = ''
    let rotulo = ''
    let arquivo = ''
    const pos: string[] = []
    const flags = new Set<string>()
    for (let i = 0; i < antes.length; i++) {
      const x = antes[i]
      if (x === '-n' || x === '--namespace') ns = antes[++i]
      else if (x.startsWith('--namespace=')) ns = x.slice(12)
      else if (x === '-A' || x === '--all-namespaces') todos = true
      else if (x === '-o' || x === '--output') saida = antes[++i]
      else if (x.startsWith('-o') && x.length > 2) saida = x.slice(2).replace(/^=/, '')
      else if (x === '-l' || x === '--selector') rotulo = antes[++i]
      else if (x === '-f' || x === '--filename') arquivo = antes[++i]
      else if (x.startsWith('--replicas=') || x.startsWith('--from-literal=') || x.startsWith('--tail') || x.startsWith('--image=')) flags.add(x)
      else if (x.startsWith('-')) for (const f of x.replace(/^-+/, '').split(x.startsWith('--') ? /\s/ : '')) flags.add(f)
      else pos.push(x)
    }
    const [verbo, ...resto] = pos
    const tipoCanon = (t: string) => ({ po: 'pods', pod: 'pods', pods: 'pods', no: 'nodes', node: 'nodes', nodes: 'nodes', deploy: 'deployments', deployment: 'deployments', deployments: 'deployments', svc: 'services', service: 'services', services: 'services', ing: 'ingresses', ingress: 'ingresses', ingresses: 'ingresses', pvc: 'pvc', persistentvolumeclaim: 'pvc', persistentvolumeclaims: 'pvc', secret: 'secrets', secrets: 'secrets', cm: 'configmaps', configmap: 'configmaps', configmaps: 'configmaps', ns: 'namespaces', namespace: 'namespaces', namespaces: 'namespaces', ev: 'events', event: 'events', events: 'events', all: 'all', rs: 'replicasets', replicaset: 'replicasets', replicasets: 'replicasets' }[t.toLowerCase()])
    const kindDe: Record<string, string> = { deployments: 'Deployment', services: 'Service', ingresses: 'Ingress', pvc: 'PersistentVolumeClaim', secrets: 'Secret', configmaps: 'ConfigMap', namespaces: 'Namespace' }
    const nsOk = (n: string) => todos || n === ns
    const nsExiste = (n: string) => !!this.obj('Namespace', n, '')
    const podPor = (nome: string) => {
      if (nome.startsWith('deploy/') || nome.startsWith('deployment/')) { const d = nome.split('/')[1]; return this.pods.find((p) => p.ns === ns && p.dono === d && p.fase === 'Running') ?? this.pods.find((p) => p.ns === ns && p.dono === d) }
      return this.pods.find((p) => p.ns === ns && p.nome === nome.replace(/^pods?\//, ''))
    }
    const naoAchou = (tipo: string, nome: string) => falha(`Error from server (NotFound): ${tipo} "${nome}" not found`)

    switch (verbo) {
      case undefined: return falha('kubectl controls the Kubernetes cluster manager.\n\n Find more information at: https://kubernetes.io/docs/reference/kubectl/\n\nBasic Commands (Beginner):\n  create          Create a resource from a file or from stdin\n  get             Display one or many resources\n  describe        Show details of a specific resource or group of resources\n  logs            Print the logs for a container in a pod\n  apply           Apply a configuration to a resource by file name or stdin\n  exec            Execute a command in a container')
      case 'version': return ok('Client Version: v1.31.4+k3s1\nKustomize Version: v5.4.2\nServer Version: v1.31.4+k3s1')
      case 'cluster-info': return ok(`Kubernetes control plane is running at https://127.0.0.1:6443\nCoreDNS is running at https://127.0.0.1:6443/api/v1/namespaces/kube-system/services/kube-dns:dns/proxy\nMetrics-server is running at https://127.0.0.1:6443/api/v1/namespaces/kube-system/services/https:metrics-server:https/proxy`)
      case 'get': {
        const tipos = (resto[0] ?? '').split(',')
        const nomeFiltro = resto[1]
        if (!resto[0]) return falha('You must specify the type of resource to get. Use "kubectl api-resources" for a complete list of supported resources.')
        if (!todos && !nsExiste(ns) && tipos.some((t) => !['nodes', 'namespaces'].includes(tipoCanon(t) ?? ''))) return ok(`No resources found in ${ns} namespace.`)
        const blocos: string[] = []
        for (const t0 of tipos) {
          const t = tipoCanon(t0)
          if (!t) return falha(`error: the server doesn't have a resource type "${t0}"`)
          if (t === 'all') {
            for (const sub of ['pods', 'services', 'deployments', 'replicasets']) {
              const r = this.kubectl(['get', sub, ...(todos ? ['-A'] : ['-n', ns])])
              const pre = ({ pods: 'pod', services: 'service', deployments: 'deployment.apps', replicasets: 'replicaset.apps' } as Record<string, string>)[sub]
              if (r.out && !/^No resources/.test(r.out)) blocos.push(r.out.trimEnd().split('\n').map((l, i) => (i === 0 || todos ? l : `${pre}/${l}`)).join('\n'))
            }
            continue
          }
          if (t === 'nodes') {
            if (saida === 'wide') blocos.push(tab([['NAME', 'STATUS', 'ROLES', 'AGE', 'VERSION', 'INTERNAL-IP', 'EXTERNAL-IP', 'OS-IMAGE', 'KERNEL-VERSION', 'CONTAINER-RUNTIME'], [this.host, this.nodePronto() ? 'Ready' : 'NotReady', 'control-plane,master', idade(this.tick - this.instaladoEm), 'v1.31.4+k3s1', this.ipServidor, '<none>', this.familia === 'debian' ? 'Debian GNU/Linux 12 (bookworm)' : 'Rocky Linux 9.5 (Blue Onyx)', this.familia === 'debian' ? '6.1.0-28-amd64' : '5.14.0-503.14.1.el9_5.x86_64', 'containerd://1.7.23-k3s2']]))
            else blocos.push(tab([['NAME', 'STATUS', 'ROLES', 'AGE', 'VERSION'], [this.host, this.nodePronto() ? 'Ready' : 'NotReady', 'control-plane,master', idade(this.tick - this.instaladoEm), 'v1.31.4+k3s1']]))
            if (this.nodePronto()) this.marcas.add('nodes')
            continue
          }
          if (t === 'pods') {
            let ps = this.pods.filter((p) => nsOk(p.ns) && (!nomeFiltro || p.nome === nomeFiltro))
            if (rotulo) { const [k, v] = rotulo.split('='); ps = ps.filter(() => k === 'app').filter((p) => p.app === v) }
            if (nomeFiltro && !ps.length) return naoAchou('pods', nomeFiltro)
            if (!ps.length) { blocos.push(todos ? 'No resources found' : `No resources found in ${ns} namespace.`); continue }
            if (saida === 'yaml') { const p = ps[0]; blocos.push(`apiVersion: v1\nkind: Pod\nmetadata:\n  name: ${p.nome}\n  namespace: ${p.ns}\n  labels:\n    app: ${p.app}\n    pod-template-hash: ${p.hash}\nspec:\n  containers:\n  - image: ${p.imagem}\n    name: ${p.container}\n  nodeName: ${this.host}\nstatus:\n  phase: ${p.fase === 'Running' ? 'Running' : 'Pending'}\n  podIP: ${p.ip}`); continue }
            const cab = [...(todos ? ['NAMESPACE'] : []), 'NAME', 'READY', 'STATUS', 'RESTARTS', 'AGE', ...(saida === 'wide' ? ['IP', 'NODE'] : [])]
            blocos.push(tab([cab, ...ps.map((p) => [...(todos ? [p.ns] : []), p.nome, `${p.pronto ? 1 : 0}/1`, p.fase, p.reinicios ? `${p.reinicios} (${idade(1)} ago)` : '0', idade(this.tick - p.nasceu + 1), ...(saida === 'wide' ? [p.agendado ? p.ip : '<none>', p.agendado ? this.host : '<none>'] : [])])]))
            if (flags.has('w') || flags.has('watch')) blocos.push('(o -w fica acompanhando ao vivo; aqui, rode o comando de novo para ver o próximo instante)')
            continue
          }
          if (t === 'events') {
            const ev = this.eventos.filter((e) => nsOk(e.ns)).slice(-15)
            if (!ev.length) { blocos.push(`No resources found in ${ns} namespace.`); continue }
            blocos.push(tab([[...(todos ? ['NAMESPACE'] : []), 'LAST SEEN', 'TYPE', 'REASON', 'OBJECT', 'MESSAGE'], ...ev.map((e) => [...(todos ? [e.ns] : []), idade(this.tick - e.t + 1), e.tipo, e.motivo, e.alvo, e.msg])]))
            continue
          }
          if (t === 'replicasets') {
            const ds = this.doTipo('Deployment').filter((d) => nsOk(d.ns))
            if (!ds.length) continue
            blocos.push(tab([[...(todos ? ['NAMESPACE'] : []), 'NAME', 'DESIRED', 'CURRENT', 'READY', 'AGE'], ...ds.map((d) => { const ps = this.pods.filter((p) => p.ns === d.ns && p.dono === d.nome); const h = ps[0]?.hash ?? hashTexto(JSON.stringify(d.doc?.spec?.template ?? {}), 10); return [...(todos ? [d.ns] : []), `${d.nome}-${h}`, String(d.doc?.spec?.replicas ?? 1), String(ps.length), String(ps.filter((p) => p.pronto).length), idade(this.tick - d.criado + 1)] })]))
            continue
          }
          const kind = kindDe[t]
          let os = this.doTipo(kind).filter((o) => (t === 'namespaces' ? true : nsOk(o.ns)) && (!nomeFiltro || o.nome === nomeFiltro))
          if (nomeFiltro && !os.length) return naoAchou(t === 'pvc' ? 'persistentvolumeclaims' : t, nomeFiltro)
          if (!os.length) { blocos.push(todos ? 'No resources found' : `No resources found in ${ns} namespace.`); continue }
          if (saida === 'yaml' && t === 'secrets') { const s = os[0]; blocos.push(`apiVersion: v1\ndata:\n${Object.entries(s.doc?.dados ?? {}).map(([k, v]) => `  ${k}: ${btoa(String(v))}`).join('\n')}\nkind: Secret\nmetadata:\n  name: ${s.nome}\n  namespace: ${s.ns}\ntype: Opaque`); continue }
          const pre = (o: Obj) => (todos ? [o.ns] : [])
          const preCab = todos ? ['NAMESPACE'] : []
          if (t === 'deployments') blocos.push(tab([[...preCab, 'NAME', 'READY', 'UP-TO-DATE', 'AVAILABLE', 'AGE'], ...os.map((d) => { const ps = this.pods.filter((p) => p.ns === d.ns && p.dono === d.nome); const q = Number(d.doc?.spec?.replicas ?? 1); const pr = ps.filter((p) => p.pronto).length; return [...pre(d), d.nome, `${pr}/${q}`, String(Math.min(q, ps.length)), String(pr), idade(this.tick - d.criado + 1)] })]))
          if (t === 'services') blocos.push(tab([[...preCab, 'NAME', 'TYPE', 'CLUSTER-IP', 'EXTERNAL-IP', 'PORT(S)', 'AGE'], ...os.map((s) => [...pre(s), s.nome, s.doc?.spec?.type ?? 'ClusterIP', s.nome === 'kubernetes' ? '10.43.0.1' : this.ipDoServico(s), s.doc?.spec?.type === 'LoadBalancer' ? this.ipServidor : '<none>', ((s.doc?.spec?.ports ?? []) as Y[]).map((p) => `${p.port}${s.doc?.spec?.type === 'LoadBalancer' ? `:3${String(p.port).padStart(4, '0').slice(-4)}` : ''}/${p.protocol ?? 'TCP'}`).join(','), idade(this.tick - s.criado + 1)])]))
          if (t === 'ingresses') blocos.push(tab([[...preCab, 'NAME', 'CLASS', 'HOSTS', 'ADDRESS', 'PORTS', 'AGE'], ...os.map((i) => [...pre(i), i.nome, i.doc?.spec?.ingressClassName ?? 'traefik', ((i.doc?.spec?.rules ?? []) as Y[]).map((r) => r.host ?? '*').join(','), this.ipServidor, '80', idade(this.tick - i.criado + 1)])]))
          if (t === 'pvc') blocos.push(tab([[...preCab, 'NAME', 'STATUS', 'VOLUME', 'CAPACITY', 'ACCESS MODES', 'STORAGECLASS', 'VOLUMEATTRIBUTESCLASS', 'AGE'], ...os.map((c) => { const usado = this.pods.some((p) => p.agendado && p.ns === c.ns && p.pvcs.includes(c.nome)); return [...pre(c), c.nome, usado ? 'Bound' : 'Pending', usado ? `pvc-${hashTexto(c.nome, 8)}-${hashTexto(c.ns, 4)}` : '', usado ? String(c.doc?.spec?.resources?.requests?.storage ?? '1Gi') : '', usado ? 'RWO' : '', 'local-path', '<unset>', idade(this.tick - c.criado + 1)] })]))
          if (t === 'secrets') blocos.push(tab([[...preCab, 'NAME', 'TYPE', 'DATA', 'AGE'], ...os.map((s) => [...pre(s), s.nome, 'Opaque', String(Object.keys(s.doc?.dados ?? {}).length), idade(this.tick - s.criado + 1)])]))
          if (t === 'configmaps') blocos.push(tab([[...preCab, 'NAME', 'DATA', 'AGE'], ...os.map((c) => [...pre(c), c.nome, String(Object.keys(c.doc?.data ?? {}).length), idade(this.tick - c.criado + 1)])]))
          if (t === 'namespaces') blocos.push(tab([['NAME', 'STATUS', 'AGE'], ...os.map((n) => [n.nome, 'Active', idade(this.tick - n.criado + 1)])]))
        }
        return ok(blocos.join('\n\n'))
      }
      case 'describe': {
        const t = tipoCanon((resto[0] ?? '').split('/')[0])
        const nome = resto[0]?.includes('/') ? resto[0].split('/')[1] : resto[1]
        if (t === 'nodes') {
          const pedidos = this.usoMemoria()
          const cpu = this.pods.filter((p) => p.agendado).reduce((s, p) => s + p.cpuM, 0)
          return ok(`Name:               ${this.host}\nRoles:              control-plane,master\nLabels:             kubernetes.io/hostname=${this.host}\n                    node-role.kubernetes.io/control-plane=true\nConditions:\n  Type             Status  Reason                       Message\n  ----             ------  ------                       -------\n  MemoryPressure   False   KubeletHasSufficientMemory   kubelet has sufficient memory available\n  DiskPressure     False   KubeletHasNoDiskPressure     kubelet has no disk pressure\n  Ready            ${this.nodePronto() ? 'True    KubeletReady                 kubelet is posting ready status' : 'False   KubeletNotReady              container runtime network not ready'}\nAddresses:\n  InternalIP:  ${this.ipServidor}\n  Hostname:    ${this.host}\nCapacity:\n  cpu:                4\n  memory:             8141820Ki\n  pods:               110\nAllocatable:\n  cpu:                4\n  memory:             ${ALOCAVEL_MI * 1024}Ki\n  pods:               110\nSystem Info:\n  OS Image:                   ${this.familia === 'debian' ? 'Debian GNU/Linux 12 (bookworm)' : 'Rocky Linux 9.5 (Blue Onyx)'}\n  Container Runtime Version:  containerd://1.7.23-k3s2\n  Kubelet Version:            v1.31.4+k3s1\nNon-terminated Pods:          (${this.pods.filter((p) => p.agendado).length} in total)\nAllocated resources:\n  Resource           Requests      Limits\n  --------           --------      ------\n  cpu                ${cpu}m (${Math.round((cpu / CPU_M) * 100)}%)    0 (0%)\n  memory             ${Math.round(pedidos)}Mi (${Math.round((pedidos / ALOCAVEL_MI) * 100)}%)  0 (0%)`)
        }
        if (t === 'pods') {
          const p = podPor(nome ?? '')
          if (!p) return naoAchou('pods', nome ?? '')
          const evs = this.eventos.filter((e) => e.alvo === `pod/${p.nome}`)
          const estado = p.fase === 'Running' ? `Running\n      Started:      Sun, 13 Dec 2026 00:2${p.desde! % 10}:41 -0300` : p.fase === 'Pending' ? 'Waiting\n      Reason:       Pending' : `Waiting\n      Reason:       ${p.fase === 'Error' ? 'CrashLoopBackOff' : p.fase}`
          const ultimo = p.reinicios ? `\n    Last State:     Terminated\n      Reason:       Error\n      Exit Code:    1` : ''
          return ok(`Name:             ${p.nome}\nNamespace:        ${p.ns}\nNode:             ${p.agendado ? `${this.host}/${this.ipServidor}` : '<none>'}\nLabels:           app=${p.app}\n                  pod-template-hash=${p.hash}\nStatus:           ${p.fase === 'Running' ? 'Running' : 'Pending'}\nIP:               ${p.agendado ? p.ip : ''}\nControlled By:    ReplicaSet/${p.dono}-${p.hash}\nContainers:\n  ${p.container}:\n    Image:          ${p.imagem}\n    Port:           ${p.porta ? `${p.porta}/TCP` : '<none>'}\n    State:          ${estado}${ultimo}\n    Ready:          ${p.pronto ? 'True' : 'False'}\n    Restart Count:  ${p.reinicios}\n    Requests:\n      cpu:     ${p.cpuM}m\n      memory:  ${p.memMi}Mi\n    Environment:\n${p.env.length ? p.env.map((e) => `      ${(e.nome + ':').padEnd(18)}${e.valor ?? (e.secret ? `<set to the key '${e.secret[1]}' in secret '${e.secret[0]}'>  Optional: false` : `<set to the key '${e.cm![1]}' of config map '${e.cm![0]}'>  Optional: false`)}`).join('\n') : '      <none>'}${p.pvcs.length ? `\nVolumes:\n  dados:\n    Type:       PersistentVolumeClaim\n    ClaimName:  ${p.pvcs[0]}` : ''}\nEvents:\n${evs.length ? tab([['  Type', 'Reason', 'Age', 'From', 'Message'], ['  ----', '------', '----', '----', '-------'], ...evs.map((e) => [`  ${e.tipo}`, e.motivo, idade(this.tick - e.t + 1), e.de, e.msg])]) : '  <none>'}`)
        }
        if (t && kindDe[t]) {
          const o = this.obj(kindDe[t], nome ?? '', ns)
          if (!o) return naoAchou(t, nome ?? '')
          if (t === 'deployments') { const ps = this.pods.filter((p) => p.ns === o.ns && p.dono === o.nome); return ok(`Name:                   ${o.nome}\nNamespace:              ${o.ns}\nSelector:               app=${o.nome}\nReplicas:               ${o.doc?.spec?.replicas ?? 1} desired | ${ps.length} updated | ${ps.length} total | ${ps.filter((p) => p.pronto).length} available | ${ps.filter((p) => !p.pronto).length} unavailable\nStrategyType:           RollingUpdate\nPod Template:\n  Containers:\n   ${o.doc?.spec?.template?.spec?.containers?.[0]?.name}:\n    Image:      ${o.doc?.spec?.template?.spec?.containers?.[0]?.image}`) }
          if (t === 'services') { const eps = this.endpoints(o); return ok(`Name:              ${o.nome}\nNamespace:         ${o.ns}\nSelector:          ${Object.entries(o.doc?.spec?.selector ?? {}).map(([k, v]) => `${k}=${v}`).join(',')}\nType:              ${o.doc?.spec?.type ?? 'ClusterIP'}\nIP:                ${this.ipDoServico(o)}\nPort:              <unset>  ${o.doc?.spec?.ports?.[0]?.port}/TCP\nEndpoints:         ${eps.length ? eps.map((p) => `${p.ip}:${p.porta ?? o.doc?.spec?.ports?.[0]?.port}`).join(',') : '<none>'}`) }
          return ok(`Name:         ${o.nome}\nNamespace:    ${o.ns}\nKind:         ${o.kind}`)
        }
        return falha(`error: the server doesn't have a resource type "${resto[0]}"`)
      }
      case 'logs': {
        const p = podPor(resto[0] ?? '')
        if (!p) return naoAchou('pods', resto[0] ?? '')
        if (!['Running', 'CrashLoopBackOff', 'Error'].includes(p.fase)) return falha(`Error from server (BadRequest): container "${p.container}" in pod "${p.nome}" is waiting to start: ${p.fase === 'CreateContainerConfigError' ? 'CreateContainerConfigError' : 'ContainerCreating'}`, 1)
        const ls = flags.has('previous') || flags.has('p') ? (p.logsAnteriores.length ? p.logsAnteriores : null) : p.logs
        if (!ls) return falha(`Error from server (BadRequest): previous terminated container "${p.container}" in pod "${p.nome}" not found`)
        const tail = [...flags].find((f) => f.startsWith('--tail') || f.startsWith('tail'))
        const n = tail ? Number(tail.split('=')[1]) : 0
        return ok((n ? ls.slice(-n) : ls).join('\n') + (flags.has('f') ? '\n(o -f fica acompanhando ao vivo; aqui, rode de novo para ver mais)' : ''))
      }
      case 'apply':
      case 'create': {
        if (verbo === 'create' && resto[0] === 'namespace' || verbo === 'create' && resto[0] === 'ns') {
          const n = resto[1]
          if (this.obj('Namespace', n, '')) return falha(`Error from server (AlreadyExists): namespaces "${n}" already exists`)
          this.objs.push({ kind: 'Namespace', nome: n, ns: '', doc: { metadata: { name: n } }, criado: this.tick })
          return ok(`namespace/${n} created`)
        }
        if (verbo === 'create' && resto[0] === 'secret') {
          const n = resto[2]
          if (!nsExiste(ns)) return falha(`error: failed to create secret namespaces "${ns}" not found`)
          if (this.obj('Secret', n, ns)) return falha(`error: failed to create secret secrets "${n}" already exists`)
          const dados = Object.fromEntries([...flags].filter((f) => f.startsWith('--from-literal=')).map((f) => { const kv = f.slice(15); return [kv.slice(0, kv.indexOf('=')), kv.slice(kv.indexOf('=') + 1)] }))
          this.objs.push({ kind: 'Secret', nome: n, ns, doc: { apiVersion: 'v1', kind: 'Secret', metadata: { name: n, namespace: ns }, dados }, criado: this.tick })
          this.reconciliar()
          return ok(`secret/${n} created`)
        }
        if (verbo === 'create' && resto[0] === 'configmap') {
          const n = resto[1]
          const data = Object.fromEntries([...flags].filter((f) => f.startsWith('--from-literal=')).map((f) => { const kv = f.slice(15); return [kv.slice(0, kv.indexOf('=')), kv.slice(kv.indexOf('=') + 1)] }))
          this.objs.push({ kind: 'ConfigMap', nome: n, ns, doc: { data }, criado: this.tick })
          this.reconciliar()
          return ok(`configmap/${n} created`)
        }
        if (verbo === 'create' && resto[0] === 'deployment') {
          const n = resto[1]
          const img = [...flags].find((f) => f.startsWith('--image='))?.slice(8)
          if (!img) return falha('error: required flag(s) "image" not set')
          return this.aplicar([{ apiVersion: 'apps/v1', kind: 'Deployment', metadata: { name: n, namespace: ns }, spec: { replicas: 1, selector: { matchLabels: { app: n } }, template: { metadata: { labels: { app: n } }, spec: { containers: [{ name: img.split(/[:/]/).slice(-2)[0], image: img }] } } } }], '')
        }
        if (!arquivo) return falha('error: must specify one of -f and -k')
        const arqs: string[] = []
        const alvo = arquivo === '-' ? '-' : this.abs(arquivo)
        const no = alvo === '-' ? undefined : this.no(alvo)
        if (alvo !== '-' && !no) return falha(`error: the path "${arquivo}" does not exist`)
        if (no?.t === 'd') for (const k of Object.keys(no.f).sort()) { if (/\.ya?ml$/.test(k)) arqs.push(`${alvo}/${k}`) }
        else arqs.push(alvo)
        let tudo: R = { out: '', err: '', cod: 0 }
        for (const f of arqs) {
          const texto = f === '-' ? entrada ?? '' : this.ler(f) ?? ''
          let docs: Y[]
          try { docs = lerYaml(texto) } catch (e) { tudo = { ...tudo, err: tudo.err + `error: error parsing ${f === '-' ? 'STDIN' : f}: error converting YAML to JSON: ${(e as Error).message}\n`, cod: 1 }; continue }
          const r = this.aplicar(docs, f)
          tudo = { out: tudo.out + r.out, err: tudo.err + r.err, cod: tudo.cod || r.cod }
        }
        return tudo
      }
      case 'delete': {
        if (arquivo) {
          const texto = this.ler(this.abs(arquivo))
          if (texto === undefined) return falha(`error: the path "${arquivo}" does not exist`)
          const out: string[] = []
          for (const d of lerYaml(texto)) { const o = this.obj(d.kind, d.metadata?.name, d.kind === 'Namespace' ? '' : d.metadata?.namespace ?? 'default'); if (o) { this.apagarObj(o); out.push(`${d.kind.toLowerCase()} "${o.nome}" deleted`) } }
          return ok(out.join('\n'))
        }
        const t = tipoCanon((resto[0] ?? '').split('/')[0])
        const nomes = resto[0]?.includes('/') ? [resto[0].split('/')[1]] : resto.slice(1)
        const out: string[] = []
        for (const n of nomes) {
          if (t === 'pods') {
            const p = this.pods.find((x) => x.ns === ns && x.nome === n)
            if (!p) return naoAchou('pods', n)
            this.removerPod(p, 'Killing')
            this.marcas.add('apagou-pod')
            out.push(`pod "${n}" deleted from ${ns} namespace`)
          } else if (t && kindDe[t]) {
            const o = this.obj(kindDe[t], n, t === 'namespaces' ? '' : ns)
            if (!o) return naoAchou(t, n)
            this.apagarObj(o)
            out.push(`${({ deployments: 'deployment.apps', services: 'service', ingresses: 'ingress.networking.k8s.io', pvc: 'persistentvolumeclaim', secrets: 'secret', configmaps: 'configmap', namespaces: 'namespace' } as Record<string, string>)[t]} "${n}" deleted${t === 'namespaces' ? '' : ` from ${ns} namespace`}`)
          } else return falha(`error: the server doesn't have a resource type "${resto[0]}"`)
        }
        this.reconciliar()
        return ok(out.join('\n'))
      }
      case 'scale': {
        const alvoS = resto[0]?.includes('/') ? resto[0].split('/')[1] : resto[1]
        const d = this.obj('Deployment', alvoS ?? '', ns)
        if (!d) return naoAchou('deployments.apps', alvoS ?? '')
        const r = [...flags].find((f) => f.startsWith('--replicas='))
        if (!r) return falha('error: required flag(s) "replicas" not set')
        d.doc = { ...d.doc, spec: { ...d.doc.spec, replicas: r.slice(11) } }
        this.reconciliar()
        return ok(`deployment.apps/${d.nome} scaled`)
      }
      case 'rollout': {
        const sub = resto[0]
        const alvoR = (resto[1] ?? '').replace(/^deploy(ment)?\//, '')
        const d = this.obj('Deployment', alvoR, ns)
        if (!d) return naoAchou('deployments.apps', alvoR)
        if (sub === 'restart') { d.doc = { ...d.doc, spec: { ...d.doc.spec, template: { ...d.doc.spec.template, metadata: { ...d.doc.spec.template.metadata, annotations: { 'kubectl.kubernetes.io/restartedAt': `2026-12-13T00:${String(this.tick % 60).padStart(2, '0')}:41-03:00` } } } } }; this.reconciliar(); return ok(`deployment.apps/${d.nome} restarted`) }
        if (sub === 'status') {
          const q = Number(d.doc?.spec?.replicas ?? 1)
          const ps = this.pods.filter((p) => p.ns === d.ns && p.dono === d.nome)
          const pr = ps.filter((p) => p.pronto).length
          return pr >= q ? ok(`deployment "${d.nome}" successfully rolled out`) : ok(`Waiting for deployment "${d.nome}" rollout to finish: ${pr} of ${q} updated replicas are available...\n(o comando de verdade fica esperando; aqui, rode de novo daqui a pouco)`)
        }
        return falha(`error: unknown command "${sub}" for "kubectl rollout"`)
      }
      case 'top': {
        const metrics = this.pods.find((p) => p.dono === 'metrics-server' && p.pronto && this.tick - (p.desde ?? this.tick) >= 1)
        if (!metrics) return falha('error: Metrics API not available')
        this.marcas.add('top')
        const usoPod = (p: Pod) => ({ cpu: Math.max(1, Math.round(p.cpuM * 0.12 + (p.nome.charCodeAt(p.nome.length - 1) % 9))), mem: Math.round(p.memMi * 0.55 + (p.nome.charCodeAt(p.nome.length - 2) % 20) + 8) })
        if (tipoCanon(resto[0] ?? '') === 'nodes') { const pm = this.pods.filter((p) => p.fase === 'Running').reduce((s, p) => s + usoPod(p).mem, 0) + 880; const pc = this.pods.filter((p) => p.fase === 'Running').reduce((s, p) => s + usoPod(p).cpu, 0) + 140; return ok(tab([['NAME', 'CPU(cores)', 'CPU(%)', 'MEMORY(bytes)', 'MEMORY(%)'], [this.host, `${pc}m`, `${Math.round((pc / CPU_M) * 100)}%`, `${pm}Mi`, `${Math.round((pm / 7951) * 100)}%`]])) }
        const ps = this.pods.filter((p) => nsOk(p.ns) && p.fase === 'Running')
        if (!ps.length) return ok(`No resources found in ${ns} namespace.`)
        return ok(tab([[...(todos ? ['NAMESPACE'] : []), 'NAME', 'CPU(cores)', 'MEMORY(bytes)'], ...ps.map((p) => [...(todos ? [p.ns] : []), p.nome, `${usoPod(p).cpu}m`, `${usoPod(p).mem}Mi`])]))
      }
      case 'exec': {
        const p = podPor(resto[0] ?? '')
        if (!p) return naoAchou('pods', resto[0] ?? '')
        if (p.fase !== 'Running') return falha(`error: unable to upgrade connection: container not found ("${p.container}")`)
        if (!depois.length) return falha('error: you must specify at least one command for the container')
        const cmd = depois.map((x) => (/\s/.test(x) ? `"${x}"` : x)).join(' ')
        if (/^(sh|bash|\/bin\/sh|\/bin\/bash|ash)$/.test(cmd)) {
          if (cmd.includes('bash') && tipoImagem(p.imagem) !== 'db') return falha(`error: Internal error occurred: Internal error occurred: error executing command in container: failed to exec in container: failed to start exec "${hashTexto(p.nome, 12)}": OCI runtime exec failed: exec failed: unable to start container process: exec: "bash": executable file not found in $PATH: unknown`, 126)
          this.podAtual = { ns: p.ns, nome: p.nome, cwd: this.cwdPadrao(p) }
          this.marcas.add(`exec:${tipoImagem(p.imagem)}`)
          return ok(flags.has('it') || flags.has('i') || flags.has('t') ? '' : '')
        }
        this.marcas.add(`exec:${tipoImagem(p.imagem)}`)
        const out = this.noPod(p, cmd, false)
        return ok(out)
      }
      case 'port-forward': return ok(`Forwarding from 127.0.0.1:${(resto[1] ?? '8080').split(':')[0]} -> ${(resto[1] ?? '8080').split(':').pop()}\n(o port-forward fica rodando; para ver a loja, use a aba Navegador)`)
      case 'api-resources': return ok('NAME                     SHORTNAMES   APIVERSION        NAMESPACED   KIND\nconfigmaps               cm           v1                true         ConfigMap\nnamespaces               ns           v1                false        Namespace\nnodes                    no           v1                false        Node\npersistentvolumeclaims   pvc          v1                true         PersistentVolumeClaim\npods                     po           v1                true         Pod\nsecrets                               v1                true         Secret\nservices                 svc          v1                true         Service\ndeployments              deploy       apps/v1           true         Deployment\nreplicasets              rs           apps/v1           true         ReplicaSet\ningresses                ing          networking.k8s.io/v1   true    Ingress')
    }
    return falha(`error: unknown command "${verbo}" for "kubectl"\n\nDid you mean this?\n\tget\n\tlogs\n\tdescribe`)
  }

  private apagarObj(o: Obj) {
    this.objs = this.objs.filter((x) => x !== o)
    if (o.kind === 'Deployment') for (const p of this.pods.filter((p) => p.ns === o.ns && p.dono === o.nome)) this.removerPod(p, 'Killing')
    if (o.kind === 'PersistentVolumeClaim') delete this.volumes[`${o.ns}/${o.nome}`]
    if (o.kind === 'Namespace') { for (const x of this.objs.filter((y) => y.ns === o.nome)) this.apagarObj(x); this.pods = this.pods.filter((p) => p.ns !== o.nome) }
  }

  // ---------- dentro do pod ----------

  private cwdPadrao(p: Pod) { const t = tipoImagem(p.imagem); return t === 'api' ? '/app' : '/' }
  promptPod(p: Pod, cwd: string) {
    const t = tipoImagem(p.imagem)
    if (t === 'db') return `root@${p.nome}:${cwd}# `
    if (t === 'api') return `${p.nome}:${cwd}$ `
    return `${p.nome}:${cwd}# `
  }

  private arquivosPod(p: Pod): Record<string, string> {
    const t = tipoImagem(p.imagem)
    const comum: Record<string, string> = { '/etc/hostname': p.nome + '\n', '/etc/resolv.conf': `search ${p.ns}.svc.cluster.local svc.cluster.local cluster.local\nnameserver 10.43.0.10\noptions ndots:5\n` }
    if (t === 'db') return { ...comum, '/etc/os-release': 'PRETTY_NAME="Debian GNU/Linux 12 (bookworm)"\nNAME="Debian GNU/Linux"\nVERSION_ID="12"\n', '/var/lib/postgresql/data/PG_VERSION': '16\n', '/var/lib/postgresql/data/postgresql.conf': "listen_addresses = '*'\nmax_connections = 100\nshared_buffers = 128MB\n", '/var/lib/postgresql/data/pg_hba.conf': 'local   all   all                 trust\nhost    all   all   127.0.0.1/32  trust\nhost    all   all   all           scram-sha-256\n', '/docker-entrypoint-initdb.d/.keep': '' }
    if (t === 'api') return { ...comum, '/etc/os-release': 'NAME="Alpine Linux"\nID=alpine\nVERSION_ID=3.20.3\nPRETTY_NAME="Alpine Linux v3.20"\n', '/app/package.json': '{\n  "name": "loja-api",\n  "version": "1.4.2",\n  "main": "server.js",\n  "scripts": { "start": "node server.js" },\n  "dependencies": { "express": "^4.21.1", "pg": "^8.13.1" }\n}\n', '/app/server.js': "const express = require('express')\nconst { Pool } = require('pg')\n\nconst db = new Pool({\n  host: process.env.DB_HOST,\n  user: process.env.DB_USER,\n  password: process.env.DB_PASSWORD,\n  database: process.env.DB_NAME,\n})\nconst app = express()\napp.get('/saude', async (_, res) => { await db.query('select 1'); res.json({ status: 'ok' }) })\napp.get('/produtos', async (_, res) => res.json((await db.query('select * from produtos order by id')).rows))\napp.listen(8080, () => console.log('[api] ouvindo na porta 8080'))\n", '/app/node_modules/.package-lock.json': '{}\n' }
    if (t === 'web') return { ...comum, '/etc/os-release': 'NAME="Alpine Linux"\nID=alpine\nVERSION_ID=3.20.3\n', '/usr/share/nginx/html/index.html': '<!doctype html>\n<html lang="pt-BR">\n<head><title>Acme Shop</title><script type="module" src="/assets/app-4f2a91.js"></script></head>\n<body><div id="app"></div></body>\n</html>\n', '/usr/share/nginx/html/assets/app-4f2a91.js': '(código da loja, minificado)\n', '/etc/nginx/conf.d/default.conf': 'server {\n    listen 80;\n    root /usr/share/nginx/html;\n\n    location /api/ {\n        proxy_pass http://loja-api:8080/;\n    }\n\n    location / {\n        try_files $uri /index.html;\n    }\n}\n' }
    return { ...comum, '/etc/os-release': 'NAME="Alpine Linux"\n' }
  }

  noPod(p: Pod, linha: string, interativo: boolean): string {
    const t = tipoImagem(p.imagem)
    const arqs = this.arquivosPod(p)
    const cwd = this.podAtual?.cwd ?? this.cwdPadrao(p)
    const abs = (x: string) => (x.startsWith('/') ? x : `${cwd === '/' ? '' : cwd}/${x}`).replace(/\/\.$/, '').replace(/\/+$/, '') || '/'
    const env = (): Record<string, string> => ({ HOSTNAME: p.nome, HOME: t === 'db' ? '/root' : t === 'api' ? '/home/node' : '/root', PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin', KUBERNETES_SERVICE_HOST: '10.43.0.1', KUBERNETES_SERVICE_PORT: '443', ...Object.fromEntries(p.env.map((e) => [e.nome, this.valorEnv(p, e.nome).valor ?? ''])), ...(t === 'db' ? { PGDATA: '/var/lib/postgresql/data', PG_VERSION: '16.6-1.pgdg120+1' } : t === 'api' ? { NODE_VERSION: '20.18.1' } : { NGINX_VERSION: '1.27.3' }) })
    const shNome = t === 'db' ? 'bash' : 'sh'
    const toks = linha.match(/"[^"]*"|'[^']*'|\S+/g)?.map((x) => x.replace(/^["']|["']$/g, '')) ?? []
    const [c, ...ar] = toks
    if (!c) return ''
    const listar = (d: string) => {
      const dir = abs(d)
      const filhos = new Set<string>()
      for (const k of Object.keys(arqs)) if (k.startsWith(dir === '/' ? '/' : dir + '/')) filhos.add(k.slice(dir === '/' ? 1 : dir.length + 1).split('/')[0])
      if (dir === '/') ['bin', 'dev', 'etc', 'home', 'lib', 'media', 'mnt', 'opt', 'proc', 'root', 'run', 'sbin', 'srv', 'sys', 'tmp', 'usr', 'var'].forEach((x) => filhos.add(x))
      return [...filhos].filter((x) => !x.startsWith('.')).sort()
    }
    switch (c) {
      case 'exit': case 'logout': if (interativo) { this.podAtual = undefined; return 'exit\n' } return ''
      case 'pwd': return cwd + '\n'
      case 'cd': { const d = abs(ar[0] ?? env().HOME); if (!listar(d).length && !['/root', '/home/node', '/tmp'].includes(d)) return `${shNome}: cd: can't cd to ${ar[0]}: No such file or directory\n`; if (this.podAtual) this.podAtual.cwd = d; return '' }
      case 'ls': { const alvo = ar.find((x) => !x.startsWith('-')) ?? '.'; const f = abs(alvo); if (arqs[f] !== undefined) return alvo + '\n'; const l = listar(alvo); if (!l.length && f !== '/tmp') return `ls: cannot access '${alvo}': No such file or directory\n`; return l.join(ar.some((x) => x.includes('l')) ? '\n' : '  ') + (l.length ? '\n' : '') }
      case 'cat': return ar.map((f) => arqs[abs(f)] ?? `cat: ${f}: No such file or directory\n`).join('')
      case 'env': case 'printenv': { const e = env(); return ar[0] ? (e[ar[0]] !== undefined ? e[ar[0]] + '\n' : '') : Object.entries(e).map(([k, v]) => `${k}=${v}`).join('\n') + '\n' }
      case 'hostname': return p.nome + '\n'
      case 'whoami': return (t === 'db' ? 'root' : t === 'api' ? 'node' : 'root') + '\n'
      case 'id': return t === 'api' ? 'uid=1000(node) gid=1000(node) groups=1000(node)\n' : 'uid=0(root) gid=0(root) groups=0(root)\n'
      case 'echo': return ar.join(' ').replace(/\$(\w+)/g, (_, v) => env()[v] ?? '') + '\n'
      case 'uname': return ar.includes('-a') ? `Linux ${p.nome} ${this.familia === 'debian' ? '6.1.0-28-amd64' : '5.14.0-503.14.1.el9_5.x86_64'} #1 SMP x86_64 GNU/Linux\n` : 'Linux\n'
      case 'ps': return `PID   USER     TIME  COMMAND\n${t === 'db' ? '    1 postgres  0:00 postgres\n   27 postgres  0:00 postgres: checkpointer\n   28 postgres  0:00 postgres: background writer\n   30 postgres  0:00 postgres: walwriter' : t === 'api' ? '    1 node      0:01 node server.js' : '    1 root      0:00 nginx: master process nginx -g daemon off;\n   29 nginx     0:00 nginx: worker process\n   30 nginx     0:00 nginx: worker process'}\n   ${t === 'db' ? '41' : '37'} ${t === 'api' ? 'node    ' : 'root    '}  0:00 ${shNome}\n   ${t === 'db' ? '48' : '44'} ${t === 'api' ? 'node    ' : 'root    '}  0:00 ps ${ar.join(' ')}\n`
      case 'df': return `Filesystem                Size      Used Available Use% Mounted on\noverlay                  97.9G     14.2G     78.7G  15% /\n${p.pvcs.length ? `/dev/sda1                97.9G     14.2G     78.7G  15% /var/lib/postgresql/data\n` : ''}`
      case 'nslookup': case 'getent': {
        const n = c === 'getent' ? ar[1] : ar[0]
        const svc = n ? this.servicoPorNome(n, p.ns) : undefined
        if (!svc) return c === 'getent' ? '' : `Server:\t\t10.43.0.10\nAddress:\t10.43.0.10:53\n\n** server can't find ${n}.${p.ns}.svc.cluster.local: NXDOMAIN\n`
        return c === 'getent' ? `${this.ipDoServico(svc)}  ${svc.nome}.${svc.ns}.svc.cluster.local\n` : `Server:\t\t10.43.0.10\nAddress:\t10.43.0.10:53\n\nName:\t${svc.nome}.${svc.ns}.svc.cluster.local\nAddress: ${this.ipDoServico(svc)}\n`
      }
      case 'curl': case 'wget': {
        if (c === 'curl' && t === 'api') return `${shNome}: curl: not found\n`
        const url = ar.find((x) => /^https?:\/\/|^[\w.-]+:\d+/.test(x)) ?? ''
        const m = url.replace(/^https?:\/\//, '').match(/^([\w.-]+)(?::(\d+))?(\/.*)?$/)
        if (!m) return c === 'curl' ? 'curl: (3) URL rejected: No host part in the URL\n' : 'wget: bad address\n'
        const [, host, , caminho = '/'] = m
        const alvoSvc = host === 'localhost' || host === '127.0.0.1' ? undefined : this.servicoPorNome(host, p.ns)
        const destinoApi = alvoSvc?.nome === 'loja-api' || ((host === 'localhost' || host === '127.0.0.1') && t === 'api')
        if (!alvoSvc && !(host === 'localhost' || host === '127.0.0.1')) return c === 'curl' ? `curl: (6) Could not resolve host: ${host}\n` : `wget: bad address '${host}'\n`
        if (destinoApi) {
          const pods = alvoSvc ? this.endpoints(alvoSvc) : [p]
          if (!pods.length) return c === 'curl' ? `curl: (7) Failed to connect to ${host} port 8080 after 1 ms: Couldn't connect to server\n` : `wget: can't connect to remote host (${alvoSvc ? this.ipDoServico(alvoSvc) : '127.0.0.1'}): Connection refused\n`
          const r = this.produtosDoBanco(p.ns)
          if (caminho.startsWith('/saude')) return r.erro ? '{"status":"erro","banco":"indisponível"}\n' : '{"status":"ok","banco":"ok"}\n'
          if (caminho.startsWith('/produtos')) return r.erro ? '{"erro":"banco indisponível"}\n' : JSON.stringify(r.produtos) + '\n'
          return 'Cannot GET ' + caminho + '\n'
        }
        if (alvoSvc && alvoSvc.nome === 'loja-db') return c === 'curl' ? 'curl: (52) Empty reply from server\n' : 'wget: error getting response\n'
        if (alvoSvc && !this.endpoints(alvoSvc).length) return c === 'curl' ? `curl: (7) Failed to connect to ${host} port ${m[2] ?? 80} after 1 ms: Couldn't connect to server\n` : `wget: can't connect to remote host: Connection refused\n`
        return arqs['/usr/share/nginx/html/index.html'] ?? '<!doctype html><title>Acme Shop</title>\n'
      }
      case 'psql': {
        if (t !== 'db') return `${shNome}: psql: not found\n`
        const sqlI = ar.indexOf('-c')
        const user = ar.includes('-U') ? ar[ar.indexOf('-U') + 1] : 'postgres'
        const banco = ar.includes('-d') ? ar[ar.indexOf('-d') + 1] : user
        if (!['loja', 'postgres'].includes(user)) return `psql: error: connection to server on socket "/var/run/postgresql/.s.PGSQL.5432" failed: FATAL:  role "${user}" does not exist\n`
        if (!['loja', 'postgres'].includes(banco)) return `psql: error: connection to server on socket "/var/run/postgresql/.s.PGSQL.5432" failed: FATAL:  database "${banco}" does not exist\n`
        if (sqlI < 0) return `psql (16.6 (Debian 16.6-1.pgdg120+1))\nType "help" for help.\n\n(aqui, rode cada comando com -c, por exemplo:  psql -U loja -d loja -c "select * from produtos;")\n`
        return this.sql(p, ar[sqlI + 1] ?? '', banco)
      }
      case 'clear': return ''
      default: return `${shNome}: ${c}: ${t === 'db' ? 'command not found' : 'not found'}\n`
    }
  }

  private sql(p: Pod, sql: string, banco: string): string {
    const chave = `${p.ns}/${p.pvcs[0] ?? p.nome}`
    const tabela = banco === 'loja' ? this.volumes[chave] : undefined
    const s = sql.trim().replace(/;$/, '')
    if (/^\\dt$/.test(s)) return tabela ? '          List of relations\n Schema |   Name   | Type  | Owner\n--------+----------+-------+-------\n public | produtos | table | loja\n(1 row)\n\n' : 'Did not find any relations.\n'
    if (!tabela) return `ERROR:  relation "produtos" does not exist\nLINE 1: ${s}\n`
    const sel = s.match(/^select\s+(.+?)\s+from\s+produtos(?:\s+where\s+(\w+)\s*=\s*'?([^']*?)'?)?(?:\s+order\s+by\s+(\w+)(?:\s+(asc|desc))?)?(?:\s+limit\s+(\d+))?$/i)
    if (sel) {
      let linhas = [...tabela]
      if (sel[2]) linhas = linhas.filter((x) => String((x as unknown as Record<string, unknown>)[sel[2]]) === sel[3])
      if (sel[4]) { const k = sel[4] as keyof Produto; linhas.sort((x, y) => (x[k] > y[k] ? 1 : -1) * (sel[5]?.toLowerCase() === 'desc' ? -1 : 1)) }
      if (sel[6]) linhas = linhas.slice(0, Number(sel[6]))
      if (/^count\(\*\)$/i.test(sel[1])) return ` count\n-------\n ${String(linhas.length).padStart(5)}\n(1 row)\n\n`
      const cols = sel[1] === '*' ? ['id', 'nome', 'preco', 'estoque'] : sel[1].split(',').map((x) => x.trim())
      if (cols.some((k) => !['id', 'nome', 'preco', 'estoque'].includes(k))) return `ERROR:  column "${cols.find((k) => !['id', 'nome', 'preco', 'estoque'].includes(k))}" does not exist\n`
      const val = (x: Produto, k: string) => (k === 'preco' ? x.preco.toFixed(2) : String((x as unknown as Record<string, unknown>)[k]))
      const w = cols.map((k) => Math.max(k.length, ...linhas.map((x) => val(x, k).length)))
      const cab = ' ' + cols.map((k, i) => k.padStart(Math.floor((w[i] + k.length) / 2)).padEnd(w[i])).join(' | ')
      return [cab, cols.map((_, i) => '-'.repeat(w[i] + 2)).join('+'), ...linhas.map((x) => ' ' + cols.map((k, i) => (k === 'nome' ? val(x, k).padEnd(w[i]) : val(x, k).padStart(w[i]))).join(' | ')), `(${linhas.length} row${linhas.length === 1 ? '' : 's'})`, ''].join('\n') + '\n'
    }
    const ins = s.match(/^insert\s+into\s+produtos\s*\(([^)]+)\)\s*values\s*\((.+)\)$/i)
    if (ins) {
      const cols = ins[1].split(',').map((x) => x.trim())
      const vals = ins[2].match(/'[^']*'|[^,]+/g)?.map((x) => x.trim().replace(/^'|'$/g, '')) ?? []
      const o: Record<string, string> = Object.fromEntries(cols.map((k, i) => [k, vals[i]]))
      if (!o.nome) return 'ERROR:  null value in column "nome" of relation "produtos" violates not-null constraint\n'
      tabela.push({ id: Math.max(0, ...tabela.map((x) => x.id)) + 1, nome: o.nome, preco: Number(o.preco ?? 0), estoque: Number(o.estoque ?? 0) })
      this.marcas.add('inseriu')
      return 'INSERT 0 1\n'
    }
    const upd = s.match(/^update\s+produtos\s+set\s+(\w+)\s*=\s*'?([^']*?)'?\s+where\s+id\s*=\s*(\d+)$/i)
    if (upd) { const x = tabela.find((y) => y.id === Number(upd[3])); if (x) (x as unknown as Record<string, unknown>)[upd[1]] = upd[1] === 'nome' ? upd[2] : Number(upd[2]); this.marcas.add('inseriu'); return `UPDATE ${x ? 1 : 0}\n` }
    const del = s.match(/^delete\s+from\s+produtos\s+where\s+id\s*=\s*(\d+)$/i)
    if (del) { const antes = tabela.length; this.volumes[chave] = tabela.filter((y) => y.id !== Number(del[1])); return `DELETE ${antes - this.volumes[chave].length}\n` }
    return `ERROR:  syntax error at or near "${s.split(/\s+/)[0] ?? ''}"\nLINE 1: ${s}\n        ^\n`
  }

  // ---------- comandos do servidor ----------

  protected override comando(args: string[], entrada?: string): R {
    const [cmd, ...a] = args
    if (cmd === 'kubectl' || (cmd === 'k3s' && a[0] === 'kubectl')) return this.kubectl(cmd === 'k3s' ? a.slice(1) : a, entrada)
    if ((cmd === 'sh' || cmd === 'bash') && entrada?.includes('# k3s-install')) {
      if (this.user !== 'root') { const antes = this.user; this.user = 'root'; const r = this.instalarK3s(); this.user = antes; return r }
      return this.instalarK3s()
    }
    if (cmd === 'curl' && a.some((x) => /get\.k3s\.io/.test(x))) return { out: '#!/bin/sh\n# k3s-install: script de instalação do k3s (https://get.k3s.io)\nset -e\n...\n', err: '', cod: 0 }
    if ((cmd === 'crictl' || (cmd === 'k3s' && a[0] === 'crictl')) && this.k3s) {
      if (this.user !== 'root') return { out: '', err: 'FATA[0000] validate service connection: validate CRI v1 runtime API for endpoint "unix:///run/k3s/containerd/containerd.sock": rpc error: code = Unavailable desc = connection error: desc = "transport: Error while dialing: dial unix /run/k3s/containerd/containerd.sock: connect: permission denied"\n', cod: 1 }
      const ps = this.pods.filter((p) => p.fase === 'Running')
      return { out: tab([['CONTAINER', 'IMAGE', 'CREATED', 'STATE', 'NAME', 'ATTEMPT', 'POD ID', 'POD'], ...ps.map((p) => [hashTexto(p.nome + 'c', 13), hashTexto(p.imagem, 13), `${(this.tick - (p.desde ?? p.nasceu)) * 20 + 5} seconds ago`, 'Running', p.container, String(p.reinicios), hashTexto(p.nome, 13), p.nome])]) + '\n', err: '', cod: 0 }
    }
    if (cmd === 'k3s' && a[0] === '--version') return { out: 'k3s version v1.31.4+k3s1 (a8f39b4e)\ngo version go1.22.9\n', err: '', cod: 0 }
    if (cmd === 'curl' && this.k3s) {
      const url = a.find((x) => /^https?:\/\//.test(x)) ?? ''
      const m = url.match(/^https?:\/\/([^/:]+)(?::(\d+))?(\/\S*)?/)
      const hHost = a.find((x, i) => a[i - 1] === '-H' && /^host:/i.test(x))?.split(':')[1]?.trim()
      if (m && (['localhost', '127.0.0.1', this.ipServidor].includes(m[1]) || m[1] === 'loja.local') && Number(m[2] ?? 80) === 80) {
        const host = hHost ?? m[1]
        const r = this.site(host, m[3] ?? '/')
        if (r.tipo === 'sem-conexao') return { out: '', err: `curl: (7) Failed to connect to ${m[1]} port 80 after 0 ms: Couldn't connect to server\n`, cod: 7 }
        const cab = (c: number, t: string) => `HTTP/1.1 ${c} ${t}\n${c === 200 ? 'Content-Type: text/html\n' : 'Content-Type: text/plain; charset=utf-8\n'}Date: Sun, 13 Dec 2026 03:20:41 GMT\n`
        if (r.tipo === '404') return { out: a.includes('-I') ? cab(404, 'Not Found') : '404 page not found\n', err: '', cod: 0 }
        if (r.tipo === '503') return { out: a.includes('-I') ? cab(503, 'Service Unavailable') : 'no available server\n', err: '', cod: 0 }
        if (r.tipo === 'json') return { out: r.cod === 200 ? JSON.stringify(r.produtos) + '\n' : `{"erro":"${r.cod === 502 ? 'Bad Gateway' : 'banco indisponível'}"}\n`, err: '', cod: 0 }
        return { out: a.includes('-I') ? cab(200, 'OK') : '<!doctype html>\n<html lang="pt-BR">\n<head><title>Acme Shop</title><script type="module" src="/assets/app-4f2a91.js"></script></head>\n<body><div id="app"></div></body>\n</html>\n', err: '', cod: 0 }
      }
    }
    if (cmd === 'systemctl' && this.k3s && (a.includes('k3s') || a.includes('k3s.service'))) {
      const acao = a.find((x) => !x.startsWith('-'))
      const r = super.comando(args, entrada)
      if (acao === 'stop' && r.cod === 0) { this.escutando = this.escutando.filter((e) => !['traefik', 'k3s-server'].includes(e.processo)) }
      if ((acao === 'start' || acao === 'restart') && r.cod === 0 && !this.escutando.some((e) => e.processo === 'k3s-server')) this.escutando.push({ proto: 'tcp', addr: '*', porta: 6443, processo: 'k3s-server' }, { proto: 'tcp', addr: '0.0.0.0', porta: 80, processo: 'traefik' })
      return r
    }
    return super.comando(args, entrada)
  }
}

// ---------- os arquivos da loja ----------

export const MANIFESTOS = {
  'banco.yaml': `# Banco da loja: PostgreSQL com um disco que sobrevive ao pod.
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: loja-db-dados
  namespace: loja
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: local-path
  resources:
    requests:
      storage: 5Gi
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: loja-db
  namespace: loja
spec:
  replicas: 1
  selector:
    matchLabels:
      app: loja-db
  template:
    metadata:
      labels:
        app: loja-db
    spec:
      containers:
        - name: postgres
          image: postgres:16
          ports:
            - containerPort: 5432
          env:
            - name: POSTGRES_USER
              value: loja
            - name: POSTGRES_DB
              value: loja
            - name: POSTGRES_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: loja-db
                  key: senha
          resources:
            requests:
              memory: 256Mi
              cpu: 100m
          volumeMounts:
            - name: dados
              mountPath: /var/lib/postgresql/data
      volumes:
        - name: dados
          persistentVolumeClaim:
            claimName: loja-db-dados
---
apiVersion: v1
kind: Service
metadata:
  name: loja-db
  namespace: loja
spec:
  selector:
    app: loja-db
  ports:
    - port: 5432
`,
  'api.yaml': `# API da loja (Node.js): lê os produtos do banco.
apiVersion: apps/v1
kind: Deployment
metadata:
  name: loja-api
  namespace: loja
spec:
  replicas: 2
  selector:
    matchLabels:
      app: loja-api
  template:
    metadata:
      labels:
        app: loja-api
    spec:
      containers:
        - name: api
          image: ghcr.io/acme/loja-api:1.4.2
          ports:
            - containerPort: 8080
          env:
            - name: DB_HOST
              value: postgres
            - name: DB_USER
              value: loja
            - name: DB_NAME
              value: loja
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: loja-db
                  key: senha
          resources:
            requests:
              memory: 128Mi
              cpu: 100m
          readinessProbe:
            httpGet:
              path: /saude
              port: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: loja-api
  namespace: loja
spec:
  selector:
    app: loja-api
  ports:
    - port: 8080
`,
  'web.yaml': `# Front da loja (nginx servindo o site e repassando /api para a API)
# e o Ingress que publica tudo em http://loja.local
apiVersion: apps/v1
kind: Deployment
metadata:
  name: loja-web
  namespace: loja
spec:
  replicas: 2
  selector:
    matchLabels:
      app: loja-web
  template:
    metadata:
      labels:
        app: loja-web
    spec:
      containers:
        - name: web
          image: ghcr.io/acme/loja-web:2.1.0
          ports:
            - containerPort: 80
          resources:
            requests:
              memory: 64Mi
              cpu: 50m
---
apiVersion: v1
kind: Service
metadata:
  name: loja-web
  namespace: loja
spec:
  selector:
    app: loja-web
  ports:
    - port: 80
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: loja
  namespace: loja
spec:
  ingressClassName: traefik
  rules:
    - host: loja.local
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: loja-web
                port:
                  number: 80
`,
}

export const LEIA_ME = `# Acme Shop: como subir

A loja tem três partes, cada uma num arquivo em k8s/:

  banco.yaml   PostgreSQL + disco persistente (5 GiB)
  api.yaml     a API em Node.js, que lê os produtos do banco
  web.yaml     o site (nginx) e o Ingress que publica em http://loja.local

Tudo roda no namespace "loja". A senha do banco fica num Secret
chamado loja-db, com a chave "senha" (não está nos arquivos, de propósito).

Ordem: banco, depois API, depois o site.
`
