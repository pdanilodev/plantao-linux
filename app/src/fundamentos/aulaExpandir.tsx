import { useState } from 'react'
import { Ordenar } from './Interativos'
import type { Aula } from './tipos'

// O db-02 da Acme: Rocky 9, disco de 40G com LVM. A raiz está 95% cheia.
const FIXO = 1.6 // sda1 (600M, EFI) + sda2 (1G, /boot)
const SWAP = 4
const USADO = 32.6
const ext = (g: number) => Math.round(g * 256) // extents de 4 MiB
const f1 = (n: number) => Number(n.toFixed(1))

interface Disco {
  hv: number // o que o hipervisor entrega
  kernel: number // o que o Linux enxerga
  part: number // sda3
  pv: number
  root: number // LV
  fs: number // sistema de arquivos (df)
}
const INICIO: Disco = { hv: 40, kernel: 40, part: 38.4, pv: 38.4, root: 34.4, fs: 34.4 }
const livreVg = (d: Disco) => f1(d.pv - d.root - SWAP)

/** Cada comando: o que ele imprime e o que muda. Funciona igual no laboratório e no terminal de prática. */
function rodar(cmd: string, d: Disco): { saida: string; d: Disco; nota: string } {
  if (cmd === 'vcenter') {
    if (d.hv > 40) return { saida: 'O disco já está com 60 GB no vCenter.', d, nota: '' }
    return { saida: 'Reconfigure virtual machine: db-02 · Hard disk 1: 40 GB → 60 GB · Completed', d: { ...d, hv: 60 }, nota: 'O hipervisor já entregou 60G. Mas o Linux ainda não sabe: para ele, o disco tem o tamanho que tinha quando foi detectado.' }
  }
  if (/^lsblk/.test(cmd))
    return {
      saida: `NAME        SIZE TYPE MOUNTPOINTS\nsda          ${d.kernel}G disk\n├─sda1      600M part /boot/efi\n├─sda2        1G part /boot\n└─sda3     ${f1(d.part)}G part\n  ├─rl-root  ${f1(d.root)}G lvm  /\n  └─rl-swap     4G lvm  [SWAP]`,
      d,
      nota: d.hv > d.kernel ? 'O lsblk mostra o que o kernel sabe. Se o vCenter já diz 60G e aqui aparece 40G, falta avisar o kernel.' : 'Compare cada camada com a de cima: a primeira que ficou menor é onde o espaço parou.',
    }
  if (/rescan$/.test(cmd) || /tee \/sys\/class\/block\/sda\/device\/rescan/.test(cmd)) {
    if (d.hv === d.kernel) return { saida: '1', d, nota: 'O kernel já via o tamanho certo. Nada mudou.' }
    return { saida: `1\n[ 8812.413] sd 2:0:0:0: [sda] ${d.hv * 2097152} 512-byte logical blocks: (${f1(d.hv * 1.073741824)} GB/${d.hv}.0 GiB)\n[ 8812.414] sda: detected capacity change from ${d.kernel * 2097152} to ${d.hv * 2097152}`, d: { ...d, kernel: d.hv }, nota: 'Escrever 1 no arquivo rescan pede ao kernel que releia o tamanho do disco. O dmesg confirma: agora ele vê 60G, sem reiniciar nada.' }
  }
  if (/growpart/.test(cmd)) {
    const alvo = f1(d.kernel - FIXO)
    if (alvo <= d.part + 0.05) return { saida: `NOCHANGE: partition 3 is size ${Math.round(d.part * 2097152)}. it cannot be grown`, d, nota: d.kernel < d.hv ? 'O growpart só usa o espaço que o kernel enxerga, e o kernel ainda acha que o disco tem 40G.' : 'A partição já ocupa o disco inteiro.' }
    return { saida: `CHANGED: partition=3 start=3328000 old: size=${Math.round(d.part * 2097152)} end=${3328000 + Math.round(d.part * 2097152)} new: size=${d.kernel * 2097152 - 3328000 - 33} end=${d.kernel * 2097152 - 33}`, d: { ...d, part: alvo }, nota: 'A partição sda3 agora vai até o fim do disco. O LVM ainda não foi avisado.' }
  }
  if (/pvresize/.test(cmd)) {
    const nota = d.part > d.pv ? 'O PV ficou do tamanho da partição. O espaço novo virou espaço livre no VG.' : 'Nada mudou: a partição não cresceu, então o PV também não tem para onde crescer.'
    return { saida: '  Physical volume "/dev/sda3" changed\n  1 physical volume(s) resized or updated / 0 physical volume(s) not resized', d: { ...d, pv: d.part }, nota }
  }
  if (/lvextend/.test(cmd)) {
    const livre = livreVg(d)
    if (livre < 0.05) return { saida: `  New size (${ext(d.root)} extents) matches existing size (${ext(d.root)} extents).`, d, nota: 'O VG não tem espaço livre, então não há o que dar ao LV. O espaço parou numa camada abaixo.' }
    const root = f1(d.root + livre)
    return { saida: `  Size of logical volume rl/root changed from ${d.root} GiB (${ext(d.root)} extents) to ${root} GiB (${ext(root)} extents).\n  Logical volume rl/root successfully resized.\nmeta-data=/dev/mapper/rl-root  isize=512  agcount=4\ndata blocks changed from ${ext(d.root) * 1024} to ${ext(root) * 1024}`, d: { ...d, root, fs: root }, nota: 'O LV cresceu e, por causa do -r, o xfs_growfs rodou junto. O df já mostra o espaço novo.' }
  }
  if (/resize2fs/.test(cmd)) return { saida: 'resize2fs 1.46.5 (30-Dec-2021)\nresize2fs: Bad magic number in super-block while trying to open /dev/mapper/rl-root\nCouldn\'t find valid filesystem superblock.', d, nota: 'O resize2fs é só para ext4. O Rocky usa xfs: o certo seria xfs_growfs /, ou simplesmente o -r do lvextend, que escolhe sozinho.' }
  if (/xfs_growfs/.test(cmd)) {
    if (d.root > d.fs) return { saida: `data blocks changed from ${ext(d.fs) * 1024} to ${ext(d.root) * 1024}`, d: { ...d, fs: d.root }, nota: 'O sistema de arquivos ocupou o LV inteiro.' }
    return { saida: 'data size unchanged, skipping', d, nota: 'O sistema de arquivos já ocupa o LV inteiro.' }
  }
  if (/^sudo vgs|^vgs/.test(cmd)) return { saida: `  VG #PV #LV Attr   VSize  VFree\n  rl   1   2 wz--n- ${d.pv.toFixed(2)}g ${livreVg(d).toFixed(2)}g`, d, nota: '' }
  if (/^df/.test(cmd)) {
    const uso = Math.round((USADO / d.fs) * 100)
    return { saida: `Filesystem           Size  Used Avail Use% Mounted on\n/dev/mapper/rl-root   ${Math.round(d.fs)}G   ${USADO}G  ${f1(d.fs - USADO)}G  ${uso}% /`, d, nota: uso > 90 ? 'Continua cheio: o df é a última camada e só muda quando todas as de baixo crescerem.' : 'Pronto: a raiz tem espaço de novo.' }
  }
  return { saida: '', d, nota: '' }
}

const ACOES = [
  { id: 'vcenter', rotulo: 'vCenter: disco de 40 GB para 60 GB', cmd: 'vcenter', tipo: 'hv' },
  { id: 'lsblk', rotulo: 'lsblk /dev/sda', cmd: 'lsblk /dev/sda' },
  { id: 'rescan', rotulo: 'echo 1 | sudo tee /sys/class/block/sda/device/rescan', cmd: 'echo 1 | sudo tee /sys/class/block/sda/device/rescan' },
  { id: 'growpart', rotulo: 'sudo growpart /dev/sda 3', cmd: 'sudo growpart /dev/sda 3' },
  { id: 'pvresize', rotulo: 'sudo pvresize /dev/sda3', cmd: 'sudo pvresize /dev/sda3' },
  { id: 'lvextend', rotulo: 'sudo lvextend -r -l +100%FREE rl/root', cmd: 'sudo lvextend -r -l +100%FREE rl/root' },
  { id: 'resize2fs', rotulo: 'sudo resize2fs /dev/mapper/rl-root', cmd: 'sudo resize2fs /dev/mapper/rl-root' },
  { id: 'df', rotulo: 'df -h /', cmd: 'df -h /' },
]

function LabExpandir() {
  const [d, setD] = useState<Disco>(INICIO)
  const [log, setLog] = useState<{ cmd: string; saida: string; nota: string }[]>([])

  const camadas = [
    { nome: 'vCenter', valor: d.hv, max: d.hv },
    { nome: 'kernel (lsblk sda)', valor: d.kernel, max: d.hv },
    { nome: 'partição sda3', valor: d.part, max: f1(d.kernel - FIXO) },
    { nome: 'PV', valor: d.pv, max: d.part },
    { nome: 'LV root', valor: d.root, max: f1(d.pv - SWAP) },
    { nome: 'df /', valor: d.fs, max: d.root },
  ]
  const parou = d.hv > 40 ? camadas.findIndex((c, i) => i > 0 && c.valor + 0.05 < c.max) : -1
  const uso = Math.round((USADO / d.fs) * 100)

  const executar = (a: (typeof ACOES)[number]) => {
    const r = rodar(a.cmd, d)
    setD(r.d)
    setLog([{ cmd: a.tipo === 'hv' ? a.rotulo : a.cmd, saida: r.saida, nota: r.nota }, ...log].slice(0, 6))
  }

  return (
    <div className="vis lab-expandir">
      <div className="lx-chamado">
        <span className="pilula p-rosa">#2207 · P1</span>
        <span><b>db-02:</b> raiz com {uso}% de uso. "Aumentem o disco para 60G, o banco vai parar."</span>
        <button className="botao fantasma pequeno" onClick={() => { setD(INICIO); setLog([]) }}>Recomeçar</button>
      </div>
      <div className="lx-grade">
        <div className="lx-pilha">
          <div className="rotulo">onde está o espaço</div>
          {camadas.map((c, i) => (
            <div key={c.nome} className={`lx-camada ${i === parou ? 'parou' : ''}`}>
              <span className="lx-nome">{c.nome}</span>
              <div className="lx-trilho">
                <i style={{ width: `${(c.valor / 60) * 100}%` }} className={i === camadas.length - 1 && uso >= 90 ? 'cheio' : ''} />
                {c.max > c.valor + 0.05 && <em style={{ left: `${(c.valor / 60) * 100}%`, width: `${((c.max - c.valor) / 60) * 100}%` }} />}
              </div>
              <span className="lx-valor">{f1(c.valor)}G</span>
              {i === parou && <span className="lx-aviso">o espaço parou aqui</span>}
            </div>
          ))}
          <p className="vis-nota">A parte tracejada é espaço que a camada de baixo já tem e esta ainda não pegou. {parou < 0 && d.hv > 40 ? 'Todas as camadas cresceram.' : ''}</p>
        </div>
        <div className="lx-acoes">
          <div className="rotulo">o que fazer</div>
          {ACOES.map((a) => (
            <button key={a.id} className={`lx-acao ${a.tipo === 'hv' ? 'hv' : ''}`} onClick={() => executar(a)}>
              {a.tipo === 'hv' ? <span className="lx-hv">hipervisor</span> : <span className="lx-prompt">$</span>}
              <code>{a.rotulo}</code>
            </button>
          ))}
          <p className="vis-nota">A ordem importa, e os comandos fora de hora mostram o que aconteceria de verdade.</p>
        </div>
      </div>
      <div className="lx-console">
        {log.length === 0 ? (
          <p className="inv-vazio">Comece pelo vCenter, depois vá subindo camada por camada.</p>
        ) : (
          log.map((l, i) => (
            <div key={log.length - i} className={i === 0 ? 'ultimo' : 'antigo'}>
              <div className="inv-cmd"><span>$</span> {l.cmd}</div>
              {l.saida && <pre>{l.saida}</pre>}
              {i === 0 && l.nota && <p>{l.nota}</p>}
            </div>
          ))
        )}
      </div>
    </div>
  )
}

// ---------- memória e CPU a quente ----------

function LabHotplug() {
  const [hotadd, setHotadd] = useState(true)
  const [auto, setAuto] = useState(true)
  const [ram, setRam] = useState({ total: 16, online: 16 })
  const [cpu, setCpu] = useState({ total: 4, online: 4 })
  const [saida, setSaida] = useState<{ cmd: string; texto: string; nota: string }>()

  const adicionado = ram.total > 16
  const reset = () => {
    setRam({ total: 16, online: 16 })
    setCpu({ total: 4, online: 4 })
    setSaida(undefined)
  }
  const fazer = (cmd: string) => {
    if (cmd === 'vcenter') {
      if (adicionado) return
      if (!hotadd)
        return setSaida({ cmd: 'vCenter: memória 16 → 24 GB, CPU 4 → 6', texto: 'The attempted operation cannot be performed in the current state (Powered on).', nota: 'Sem o hot add habilitado, memória e CPU só mudam com a VM desligada. E habilitar o hot add também exige desligar: é algo para configurar antes de precisar.' })
      setRam({ total: 24, online: auto ? 24 : 16 })
      setCpu({ total: 6, online: auto ? 6 : 4 })
      return setSaida({ cmd: 'vCenter: memória 16 → 24 GB, CPU 4 → 6', texto: 'Reconfigure virtual machine: db-02 · Completed', nota: auto ? 'Entregue com a VM ligada. Neste sistema uma regra do udev ativa sozinha a memória e as CPUs novas: confira no free e no lscpu.' : 'Entregue com a VM ligada. Mas o kernel recebeu a memória e as CPUs como offline: elas existem e ainda não são usadas.' })
    }
    const free = `               total        used        free      shared  buff/cache   available\nMem:            ${ram.online - 1}Gi       9.2Gi       ${ram.online - 12}Gi       210Mi       1.7Gi       ${ram.online - 10}Gi\nSwap:          4.0Gi          0B       4.0Gi`
    if (cmd === 'free') return setSaida({ cmd: 'free -h', texto: free, nota: ram.online < ram.total ? `O free só conta memória online: continua ${ram.online - 1}Gi. Os ${ram.total - ram.online}G novos estão lá, mas desligados.` : 'O total já inclui a memória nova. (O free mostra um pouco menos que o contratado: parte fica reservada para o kernel.)' })
    if (cmd === 'lsmem') return setSaida({ cmd: 'lsmem --summary', texto: `Memory block size:       128M\nTotal online memory:      ${ram.online}G\nTotal offline memory:      ${ram.total - ram.online}G`, nota: ram.total > ram.online ? 'Aqui aparece: 8G offline. É memória que chegou e precisa ser ativada.' : 'Nada offline: toda a memória está em uso pelo sistema.' })
    if (cmd === 'lscpu') return setSaida({ cmd: "lscpu | grep -i 'line'", texto: `On-line CPU(s) list:  0-${cpu.online - 1}${cpu.total > cpu.online ? `\nOff-line CPU(s) list: ${cpu.online}-${cpu.total - 1}` : ''}`, nota: cpu.total > cpu.online ? 'As CPUs 4 e 5 chegaram desligadas.' : 'Todas as CPUs estão online.' })
    if (cmd === 'chmem') {
      if (ram.online === ram.total) return setSaida({ cmd: 'sudo chmem -e 8G', texto: 'chmem: Memory Block 128 (0x400000000-0x407ffffff) already enabled', nota: 'Não havia memória offline para ativar.' })
      setRam({ ...ram, online: ram.total })
      return setSaida({ cmd: 'sudo chmem -e 8G', texto: '', nota: 'Os 8G foram ativados. Confira no free -h.' })
    }
    if (cmd === 'chcpu') {
      if (cpu.online === cpu.total) return setSaida({ cmd: 'sudo chcpu -e 4,5', texto: 'CPU 4 is already enabled\nCPU 5 is already enabled', nota: 'Não havia CPU offline.' })
      setCpu({ ...cpu, online: cpu.total })
      return setSaida({ cmd: 'sudo chcpu -e 4,5', texto: 'CPU 4 enabled\nCPU 5 enabled', nota: 'As duas CPUs novas estão em uso.' })
    }
  }

  return (
    <div className="vis lab-hotplug">
      <div className="hp-config">
        <label className={`hp-chave ${hotadd ? 'on' : ''}`}>
          <input type="checkbox" checked={hotadd} disabled={adicionado} onChange={(e) => setHotadd(e.target.checked)} />
          <span><b>Hot add habilitado na VM</b><em>configurado no vCenter com a VM desligada</em></span>
        </label>
        <label className={`hp-chave ${auto ? 'on' : ''}`}>
          <input type="checkbox" checked={auto} disabled={adicionado} onChange={(e) => setAuto(e.target.checked)} />
          <span><b>O sistema ativa sozinho o que chega</b><em>o Rocky faz isso por uma regra do udev; nem todo sistema faz</em></span>
        </label>
        <button className="botao fantasma pequeno" onClick={reset}>Recomeçar</button>
      </div>
      <div className="hp-medidores">
        <div className="hp-medidor">
          <span>memória</span>
          <div className="hp-blocos">{Array.from({ length: 24 }, (_, i) => <i key={i} className={i < ram.online ? 'on' : i < ram.total ? 'off' : ''} />)}</div>
          <b>{ram.online}G em uso{ram.total > ram.online && <em> · {ram.total - ram.online}G offline</em>}</b>
        </div>
        <div className="hp-medidor">
          <span>CPUs</span>
          <div className="hp-blocos cpu">{Array.from({ length: 6 }, (_, i) => <i key={i} className={i < cpu.online ? 'on' : i < cpu.total ? 'off' : ''}>{i}</i>)}</div>
          <b>{cpu.online} online{cpu.total > cpu.online && <em> · {cpu.total - cpu.online} offline</em>}</b>
        </div>
      </div>
      <div className="hp-acoes">
        <button className="lx-acao hv" disabled={adicionado} onClick={() => fazer('vcenter')}><span className="lx-hv">hipervisor</span><code>memória 16 → 24 GB, CPU 4 → 6</code></button>
        {[['free', 'free -h'], ['lsmem', 'lsmem --summary'], ['lscpu', "lscpu | grep -i 'line'"], ['chmem', 'sudo chmem -e 8G'], ['chcpu', 'sudo chcpu -e 4,5']].map(([id, c]) => (
          <button key={id} className="lx-acao" onClick={() => fazer(id)}><span className="lx-prompt">$</span><code>{c}</code></button>
        ))}
      </div>
      {saida && (
        <div className="lx-console">
          <div className="ultimo">
            <div className="inv-cmd"><span>$</span> {saida.cmd}</div>
            {saida.texto && <pre>{saida.texto}</pre>}
            <p>{saida.nota}</p>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------- terminal ----------

const pratica: Aula['pratica'] = {
  abertura: 'Chamado #2207: a infra já aumentou o disco do db-02 para 60G no vCenter. Faça o espaço chegar até o df.',
  prompt: 'marina@db-02:~$ ',
  tarefas: [
    { texto: 'Veja o que o Linux enxerga', comando: 'lsblk', combina: /^lsblk/ },
    { texto: 'Peça ao kernel para reler o tamanho do disco', comando: 'echo 1 | sudo tee /sys/class/block/sda/device/rescan', combina: /tee \/sys\/class\/block\/sda\/device\/rescan/ },
    { texto: 'Estique a partição 3', comando: 'sudo growpart /dev/sda 3', combina: /growpart\s+\/dev\/sda\s+3/ },
    { texto: 'Avise o LVM', comando: 'sudo pvresize /dev/sda3', combina: /pvresize\s+\/dev\/sda3/ },
    { texto: 'Cresça o LV e o sistema de arquivos', comando: 'sudo lvextend -r -l +100%FREE rl/root', combina: /lvextend\s+.*-r/ },
    { texto: 'Confira no df', comando: 'df -h /', combina: /^df/ },
  ],
  executar(linha, estado) {
    const d = (estado.disco as Disco | undefined) ?? { ...INICIO, hv: 60 }
    if (/^(sudo\s+)?(lsblk|growpart|pvresize|lvextend|resize2fs|xfs_growfs|vgs|df)\b/.test(linha.replace(/^sudo\s+/, '')) || /rescan/.test(linha)) {
      const r = rodar(linha, d)
      estado.disco = r.d
      return { saida: r.saida || '(sem saída)' }
    }
    if (/^(sudo\s+)?dmesg/.test(linha)) return { saida: d.kernel === 60 ? '[ 8812.414] sda: detected capacity change from 83886080 to 125829120' : '(nenhuma mudança de disco detectada ainda)' }
    if (/^free/.test(linha)) return { saida: '               total        used        free\nMem:            15Gi       9.2Gi       4.1Gi\nSwap:          4.0Gi          0B       4.0Gi' }
    if (/^lscpu/.test(linha)) return { saida: 'CPU(s):               4\nOn-line CPU(s) list:  0-3' }
    if (/^lsmem/.test(linha)) return { saida: 'Memory block size:       128M\nTotal online memory:      16G\nTotal offline memory:      0B' }
    if (/^(sudo\s+)?pvs/.test(linha)) return { saida: `  PV         VG Fmt  Attr PSize  PFree\n  /dev/sda3  rl lvm2 a--  ${d.pv.toFixed(2)}g ${livreVg(d).toFixed(2)}g` }
    return { saida: `${linha.split(' ')[0]}: este terminal de prática só conhece os comandos da aula. Tente uma das tarefas ao lado.` }
  },
}

export const aulaExpandir: Aula = {
  id: 'expandir',
  numero: 6,
  titulo: 'Expandir disco, memória e CPU em VM',
  resumo: 'O chamado mais comum de infraestrutura, do pedido no hipervisor até o espaço aparecer no df.',
  aprende: ['o espaço passa por seis camadas', 'rescan sem reiniciar', 'growpart, pvresize e lvextend -r', 'memória e CPU a quente', 'quando é preciso desligar'],
  minutos: 12,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="7" width="13" height="10" rx="2" /><path d="M19.5 9v6M16.5 12h6" /></svg>
  ),
  antes: ['disco', 'lvm'],
  secoes: [
    {
      id: 'camadas', titulo: 'Seis camadas até o df',
      conteudo: (
        <>
          <p>Quando a infra "aumenta o disco" no vCenter, no Proxmox ou na nuvem, o espaço novo aparece só na primeira camada. Cada camada acima precisa ser avisada, uma de cada vez, e o <code>df</code> é a última. Por isso o chamado "aumentaram e não mudou nada" é tão comum.</p>
          <Ordenar
            instrucao="Coloque os passos na ordem em que o espaço sobe, num disco com LVM."
            itens={[
              { id: 'hv', texto: 'aumentar no hipervisor', explica: 'o disco virtual passa a ter 60G' },
              { id: 'rescan', texto: 'rescan do disco', explica: 'o kernel relê o tamanho e o lsblk mostra 60G' },
              { id: 'growpart', texto: 'growpart', explica: 'a partição ocupa o espaço novo' },
              { id: 'pvresize', texto: 'pvresize', explica: 'o PV cresce e o VG ganha espaço livre' },
              { id: 'lvextend', texto: 'lvextend -r', explica: 'o LV cresce e, com o -r, o sistema de arquivos junto' },
              { id: 'df', texto: 'conferir no df', explica: 'a última camada' },
            ]}
          />
        </>
      ),
    },
    {
      id: 'lab', titulo: 'O chamado completo',
      conteudo: (
        <>
          <p>O db-02 é um Rocky 9 com o banco de dados da Acme, e a raiz está quase cheia. Faça o chamado de ponta a ponta: aumente no vCenter e vá subindo. As barras mostram onde o espaço está, e o aviso vermelho mostra a camada em que ele parou.</p>
          <LabExpandir />
          <p className="vis-nota">Tudo isso é feito com o banco rodando. Nenhum passo exige desmontar ou reiniciar: é por isso que LVM e xfs são o padrão em servidor.</p>
        </>
      ),
    },
    {
      id: 'disco-novo', titulo: 'E se for um disco novo?',
      conteudo: (
        <>
          <p>Às vezes, em vez de aumentar o disco existente, a infra adiciona um disco novo. Aí o kernel precisa procurar dispositivos novos no barramento, não reler o tamanho de um que já existe:</p>
          <pre className="tela-mini">{'echo "- - -" | sudo tee /sys/class/scsi_host/host*/scan\nlsblk                 # o sdb aparece\nsudo pvcreate /dev/sdb\nsudo vgextend rl /dev/sdb\nsudo lvextend -r -l +100%FREE rl/root'}</pre>
          <p className="vis-nota">Os três traços querem dizer "qualquer canal, qualquer alvo, qualquer LUN": procure tudo. O pacote sg3_utils traz o script rescan-scsi-bus.sh, que faz o mesmo em todos os controladores.</p>
        </>
      ),
    },
    {
      id: 'hotplug', titulo: 'Memória e CPU a quente',
      conteudo: (
        <>
          <p>Memória e CPU também podem ser adicionadas com a VM ligada (<b>hot add</b>), mas só se isso tiver sido habilitado antes, com a VM desligada. E nem sempre o sistema começa a usar o que chegou: às vezes a memória e as CPUs novas entram <b>offline</b>. Teste as combinações:</p>
          <LabHotplug />
          <p className="vis-nota alerta">Tirar memória ou CPU com a máquina ligada quase nunca é suportado: para diminuir, desligue. E depois de qualquer mudança, confira com <code>free -h</code>, <code>lsmem</code> e <code>lscpu</code> antes de fechar o chamado.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Pacote do growpart', 'cloud-guest-utils', 'cloud-utils-growpart'],
    ['Pacote do rescan-scsi-bus.sh', 'sg3-utils', 'sg3_utils'],
    ['Sistema de arquivos da raiz', 'ext4', 'xfs'],
    ['Crescer o sistema de arquivos à mão', 'sudo resize2fs /dev/mapper/<vg>-root', 'sudo xfs_growfs /'],
    ['Nome do VG padrão', '<nome-da-máquina>-vg', 'rl'],
    ['Memória e CPU novas entram sozinhas', 'confira com lsmem e lscpu', 'sim, por regra do udev'],
  ],
  investigacoes: [
    {
      titulo: 'Aumentaram o disco e nada mudou',
      sintoma: 'A infra diz que o disco do db-02 já está com 60G desde ontem, mas o df continua mostrando 34G e 95% de uso.',
      quem: 'gerente de TI',
      etapas: [
        {
          pergunta: 'Por onde começar?',
          opcoes: [
            { cmd: 'lsblk /dev/sda', saida: 'NAME        SIZE TYPE\nsda          40G disk\n└─sda3     38.4G part\n  └─rl-root  34.4G lvm', nota: 'O Linux ainda vê 40G. O espaço parou na primeira camada: o kernel não foi avisado.', certa: true },
            { cmd: 'sudo lvextend -r -l +100%FREE rl/root', saida: '  New size (8806 extents) matches existing size (8806 extents).', nota: 'Começar pelo topo não adianta: o VG não tem nada livre.' },
            { cmd: 'du -sh /var/lib/mysql', saida: '29G\t/var/lib/mysql', nota: 'Bom saber quem ocupa, mas o chamado é sobre o espaço novo que não apareceu.' },
          ],
        },
        {
          pergunta: 'O kernel vê 40G. Como avisar sem reiniciar o banco?',
          opcoes: [
            { cmd: 'sudo reboot', saida: '', nota: 'Funcionaria, mas derruba o banco de produção sem necessidade.' },
            { cmd: 'echo 1 | sudo tee /sys/class/block/sda/device/rescan', saida: '1\nsda: detected capacity change from 83886080 to 125829120', nota: 'O kernel releu o tamanho: agora são 60G.', certa: true },
            { cmd: 'sudo partprobe', saida: '', nota: 'O partprobe relê a tabela de partições, não o tamanho do disco. Não muda nada aqui.' },
          ],
        },
        {
          pergunta: 'O kernel vê 60G. E agora, o caminho completo até o df?',
          opcoes: [
            { cmd: 'sudo growpart /dev/sda 3 && sudo pvresize /dev/sda3 && sudo lvextend -r -l +100%FREE rl/root', saida: 'CHANGED: partition=3 ...\n  1 physical volume(s) resized\n  Logical volume rl/root successfully resized.\ndata blocks changed from 9017344 to 14260224', nota: 'Partição, PV, LV e sistema de arquivos, em ordem. O df agora mostra 54G.', certa: true },
            { cmd: 'sudo lvextend -l +100%FREE rl/root', saida: '  New size (8806 extents) matches existing size (8806 extents).', nota: 'Pulou a partição e o PV. E sem o -r, mesmo que crescesse, o xfs não cresceria.' },
          ],
        },
      ],
      causa: 'O disco virtual cresceu, mas o kernel continuava com o tamanho antigo, e nenhuma camada acima foi avisada. O espaço novo existia só no hipervisor.',
      solucao: ['echo 1 | sudo tee /sys/class/block/sda/device/rescan', 'sudo growpart /dev/sda 3', 'sudo pvresize /dev/sda3', 'sudo lvextend -r -l +100%FREE rl/root', 'df -h /'],
    },
  ],
  cola: [
    ['echo 1 | sudo tee /sys/class/block/sda/device/rescan', 'reler o tamanho de um disco que cresceu'],
    ['echo "- - -" | sudo tee /sys/class/scsi_host/host*/scan', 'procurar discos novos'],
    ['sudo growpart /dev/sda 3', 'estender a partição 3 até o fim do disco'],
    ['sudo pvresize /dev/sda3', 'passar o espaço da partição para o VG'],
    ['sudo lvextend -r -l +100%FREE rl/root', 'dar todo o espaço livre à raiz, com o sistema de arquivos'],
    ['sudo xfs_growfs /', 'crescer um xfs à mão'],
    ['sudo resize2fs /dev/mapper/vg-root', 'crescer um ext4 à mão'],
    ['lsmem --summary · free -h', 'conferir a memória'],
    ['sudo chmem -e 8G', 'ativar memória que chegou offline'],
    ["lscpu | grep -i 'line' · sudo chcpu -e 4,5", 'conferir e ativar CPUs'],
  ],
  quiz: [
    { texto: 'O vCenter mostra o disco com 60G, mas o lsblk ainda mostra 40G. O que fazer?', opcoes: ['growpart', 'Rescan do disco pelo /sys', 'lvextend', 'mkfs'], certa: 1, explica: 'O kernel ainda não releu o tamanho. Escrever 1 em /sys/class/block/sda/device/rescan resolve sem reiniciar.' },
    { texto: 'Num Rocky, você rodou lvextend sem o -r. O LV cresceu, mas o df não. Qual comando falta?', opcoes: ['resize2fs /dev/mapper/rl-root', 'xfs_growfs /', 'pvresize', 'mount -a'], certa: 1, explica: 'O Rocky usa xfs, que cresce com xfs_growfs apontando para o ponto de montagem. O resize2fs é para ext4 e daria erro.' },
    { texto: 'A infra adicionou 8G de memória com a VM ligada, mas o free -h continua igual. O que conferir?', opcoes: ['df -h', 'lsmem, para ver se a memória chegou offline', 'dmesg | grep sda', 'Reiniciar o banco'], certa: 1, explica: 'A memória pode ter chegado offline. O lsmem mostra; o chmem -e ativa.' },
    { texto: 'Por que esse trabalho todo é feito sem reiniciar?', opcoes: ['Não é: sempre é preciso reiniciar', 'LVM e xfs crescem com tudo montado e em uso', 'Porque o df é automático', 'Porque o growpart reinicia sozinho'], certa: 1, explica: 'Partição, PV, LV e xfs crescem com o sistema ligado. Diminuir é outra história: aí sim costuma exigir parada.' },
  ],
}
