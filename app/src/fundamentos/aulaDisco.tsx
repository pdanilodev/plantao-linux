import { useMemo, useState } from 'react'
import { Ordenar } from './Interativos'
import type { Aula } from './tipos'

// ---------- do disco ao diretório ----------

const PARTES = [
  { id: 'efi', dev: 'sda1', tam: 0.5, fs: 'vfat', mount: '/boot/efi', cor: '#8E98A3', texto: 'Partição EFI. FAT32, pequena, onde o firmware procura o carregador.', fstab: 'UUID=4B2A-91C0   /boot/efi  vfat  umask=0077  0  1' },
  { id: 'boot', dev: 'sda2', tam: 1, fs: 'ext4', mount: '/boot', cor: '#7DA3C8', texto: 'Kernel, initramfs e GRUB. Fica fora do LVM para o GRUB achar sem complicação.', fstab: 'UUID=a81f…c2d0   /boot      ext4  defaults    0  2' },
  { id: 'raiz', dev: 'sda3', tam: 38.5, fs: 'ext4', mount: '/', cor: '#F2C14E', texto: 'O resto do disco: a raiz, onde fica todo o sistema. Aqui sem LVM, para começar simples.', fstab: 'UUID=3f2a…9b11   /          ext4  errors=remount-ro  0  1' },
]

const ARVORE: { caminho: string; nivel: number; parte: string }[] = [
  { caminho: '/', nivel: 0, parte: 'raiz' },
  { caminho: 'bin  etc  usr  var  home …', nivel: 1, parte: 'raiz' },
  { caminho: 'boot', nivel: 1, parte: 'boot' },
  { caminho: 'vmlinuz  initrd.img  grub', nivel: 2, parte: 'boot' },
  { caminho: 'efi', nivel: 2, parte: 'efi' },
  { caminho: 'EFI/debian/shimx64.efi', nivel: 3, parte: 'efi' },
]

function DoDiscoAoDiretorio() {
  const [ativa, setAtiva] = useState('raiz')
  const p = PARTES.find((x) => x.id === ativa)!
  return (
    <div className="vis vis-disco">
      <div className="disco-camadas">
        <div className="disco-rotulo">disco · /dev/sda · 40 GiB · tabela GPT</div>
        <div className="disco-barra">
          {PARTES.map((x) => (
            <button key={x.id} style={{ flex: Math.max(x.tam, 7), ['--cor' as string]: x.cor }} className={`seg ${ativa === x.id ? 'ativa' : ''}`} onMouseEnter={() => setAtiva(x.id)} onClick={() => setAtiva(x.id)}>
              <b>{x.dev}</b><span>{x.tam < 1 ? `${x.tam * 1024}M` : `${x.tam}G`} · {x.fs}</span>
            </button>
          ))}
        </div>
        <div className="disco-seta">↓ montadas em</div>
        <div className="arvore-dir">
          {ARVORE.map((a, i) => (
            <div key={i} className={a.parte === ativa ? 'acesa' : ''} style={{ paddingLeft: a.nivel * 18, ['--cor' as string]: PARTES.find((x) => x.id === a.parte)!.cor }} onMouseEnter={() => setAtiva(a.parte)}>
              {a.nivel ? '└ ' : ''}{a.caminho}
            </div>
          ))}
        </div>
      </div>
      <div className="vis-detalhe">
        <div className="rotulo">{p.dev} → {p.mount}</div>
        <p>{p.texto}</p>
        <div className="rotulo">a linha dela no /etc/fstab</div>
        <code className="bloco">{p.fstab}</code>
        <p className="vis-nota">Para o Linux, tudo é <b>uma árvore só</b> que começa em "/". Cada partição é "pendurada" num diretório: isso é <b>montar</b>. Quem lista o que montar no boot é o <code>/etc/fstab</code>.</p>
      </div>
    </div>
  )
}

// ---------- tabelas e sistemas de arquivos ----------

export function Cartoes({ itens }: { itens: { titulo: string; tag?: string; linhas: string[] }[] }) {
  return (
    <div className="cartoes">
      {itens.map((c) => (
        <div key={c.titulo} className="cartao">
          <div className="cartao-cab"><b>{c.titulo}</b>{c.tag && <span>{c.tag}</span>}</div>
          <ul>{c.linhas.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      ))}
    </div>
  )
}

// ---------- laboratório: sem LVM x com LVM ----------

type Modo = 'simples' | 'lvm'

interface EstadoDisco {
  sda: number
  sda3: number
  sdb: number // 0 = não existe
  sdb1: boolean // sem LVM: partição e fs no disco novo
  pvSda: number
  pvSdb: boolean
  root: number
  home: number
  fsRaiz: number // tamanho do sistema de arquivos da raiz no modo simples
  dadosMontado: boolean
  feitos: string[]
}

const INICIAL: EstadoDisco = { sda: 40, sda3: 38.5, sdb: 0, sdb1: false, pvSda: 38.5, pvSdb: false, root: 30, home: 6, fsRaiz: 38.5, dadosMontado: false, feitos: [] }
const SWAP = 2
const g = (n: number) => `${Number(n.toFixed(1))}G`

interface Passo {
  id: string
  cmd: string
  explica: string
  pode: (e: EstadoDisco) => boolean
  aplica: (e: EstadoDisco) => Partial<EstadoDisco>
}

const PASSOS: Record<Modo, Passo[]> = {
  simples: [
    { id: 'growpart', cmd: 'sudo growpart /dev/sda 3', explica: 'Estica a partição sda3 até o fim do disco.', pode: (e) => e.sda > 40 && e.sda3 < e.sda - 1.5, aplica: (e) => ({ sda3: e.sda - 1.5 }) },
    { id: 'resize2fs', cmd: 'sudo resize2fs /dev/sda3', explica: 'Estica o ext4 até ocupar a partição. No xfs seria xfs_growfs /.', pode: (e) => e.fsRaiz < e.sda3, aplica: (e) => ({ fsRaiz: e.sda3 }) },
    { id: 'mkfs', cmd: 'sudo parted /dev/sdb mkpart dados 0% 100% && sudo mkfs.ext4 /dev/sdb1', explica: 'Disco novo vira uma partição com sistema de arquivos próprio.', pode: (e) => e.sdb > 0 && !e.sdb1, aplica: () => ({ sdb1: true }) },
    { id: 'mount', cmd: 'sudo mount /dev/sdb1 /dados', explica: 'Só dá para usá-lo montado em outro diretório. A raiz continua do mesmo tamanho.', pode: (e) => e.sdb1 && !e.dadosMontado, aplica: () => ({ dadosMontado: true }) },
  ],
  lvm: [
    { id: 'growpart', cmd: 'sudo growpart /dev/sda 3', explica: 'Estica a partição sda3 até o fim do disco.', pode: (e) => e.sda > 40 && e.sda3 < e.sda - 1.5, aplica: (e) => ({ sda3: e.sda - 1.5 }) },
    { id: 'pvresize', cmd: 'sudo pvresize /dev/sda3', explica: 'Avisa o LVM que o PV ficou maior. O espaço novo vira espaço livre no VG.', pode: (e) => e.pvSda < e.sda3, aplica: (e) => ({ pvSda: e.sda3 }) },
    { id: 'pvcreate', cmd: 'sudo pvcreate /dev/sdb', explica: 'Transforma o disco novo inteiro num PV.', pode: (e) => e.sdb > 0 && !e.pvSdb && !e.feitos.includes('pvcreate'), aplica: () => ({}) },
    { id: 'vgextend', cmd: 'sudo vgextend vg0 /dev/sdb', explica: 'Coloca o PV novo dentro do vg0. Agora os dois discos são um espaço só.', pode: (e) => e.sdb > 0 && !e.pvSdb && e.feitos.includes('pvcreate'), aplica: () => ({ pvSdb: true }) },
    { id: 'lvextend', cmd: 'sudo lvextend -r -l +100%FREE vg0/root', explica: 'Dá todo o espaço livre do VG para o LV root. O -r já estica o sistema de arquivos junto.', pode: (e) => livre(e) > 1, aplica: (e) => ({ root: e.root + livre(e) }) },
  ],
}

const totalVg = (e: EstadoDisco) => e.pvSda + (e.pvSdb ? e.sdb : 0)
const livre = (e: EstadoDisco) => totalVg(e) - e.root - e.home - SWAP

function lsblk(modo: Modo, e: EstadoDisco) {
  const l = ['NAME           SIZE TYPE MOUNTPOINTS', `sda            ${g(e.sda).padStart(4)} disk`, '├─sda1         512M part /boot/efi', '├─sda2           1G part /boot']
  if (modo === 'simples') l.push(`└─sda3         ${g(e.sda3).padStart(5)} part /`)
  else l.push(`└─sda3         ${g(e.sda3).padStart(5)} part`, `  ├─vg0-root   ${g(e.root).padStart(5)} lvm  /`, `  ├─vg0-swap      2G lvm  [SWAP]`, `  └─vg0-home   ${g(e.home).padStart(5)} lvm  /home`)
  if (e.sdb) {
    l.push(`sdb            ${g(e.sdb).padStart(4)} disk`)
    if (modo === 'simples' && e.sdb1) l.push(`└─sdb1           20G part ${e.dadosMontado ? '/dados' : ''}`)
    if (modo === 'lvm' && e.pvSdb && e.root + e.home + SWAP > e.pvSda + 0.05) l.push(`└─vg0-root   ${g(e.root).padStart(5)} lvm  /`)
  }
  return l.join('\n')
}

function df(modo: Modo, e: EstadoDisco) {
  const raiz = modo === 'simples' ? e.fsRaiz : e.root
  // A raiz começa 91% cheia: é por isso que pediram mais disco.
  const usado = modo === 'simples' ? 35 : 27.3
  const linha = (fs: string, tam: number, uso: number, m: string) => `${fs.padEnd(22)}${g(tam).padStart(6)}${g(uso).padStart(6)}${g(Math.max(0, tam - uso)).padStart(6)}${`${Math.round((uso / tam) * 100)}%`.padStart(5)} ${m}`
  const l = ['Filesystem              Size  Used Avail Use% Mounted on', linha(modo === 'simples' ? '/dev/sda3' : '/dev/mapper/vg0-root', raiz, usado, '/')]
  if (modo === 'lvm') l.push(linha('/dev/mapper/vg0-home', e.home, 3.2, '/home'))
  l.push(linha('/dev/sda2', 1, 0.1, '/boot'))
  if (modo === 'simples' && e.dadosMontado) l.push(linha('/dev/sdb1', 19.6, 0, '/dados'))
  return { texto: l.join('\n'), uso: usado / raiz }
}

export function Laboratorio() {
  const [modo, setModo] = useState<Modo>('lvm')
  const [e, setE] = useState<EstadoDisco>(INICIAL)
  const [ultimo, setUltimo] = useState<string>()
  const trocar = (m: Modo) => { setModo(m); setE(INICIAL); setUltimo(undefined) }
  const passos = PASSOS[modo]
  const dfAgora = useMemo(() => df(modo, e), [modo, e])
  const cheio = dfAgora.uso >= 0.9

  const aplicar = (p: Passo) => {
    setE({ ...e, ...p.aplica(e), feitos: [...e.feitos, p.id] })
    setUltimo(p.explica)
  }

  const escala = (gb: number) => `${(gb / 62) * 100}%`

  return (
    <div className="vis vis-lab">
      <div className="lab-topo">
        <div className="abas-mini">
          <button className={modo === 'simples' ? 'ativa' : ''} onClick={() => trocar('simples')}>Sem LVM</button>
          <button className={modo === 'lvm' ? 'ativa' : ''} onClick={() => trocar('lvm')}>Com LVM</button>
        </div>
        <div className="lab-eventos">
          <button className="botao" disabled={e.sda > 40} onClick={() => { setE({ ...e, sda: 60 }); setUltimo('A equipe de infraestrutura aumentou o disco de 40G para 60G. O Linux já vê o disco maior, mas nada acima dele mudou.') }}>Disco cresceu para 60G</button>
          <button className="botao" disabled={e.sdb > 0} onClick={() => { setE({ ...e, sdb: 20 }); setUltimo('Chegou um disco novo de 20G, o sdb. Está vazio: nenhuma partição, nenhum sistema de arquivos.') }}>Chegou um disco novo de 20G</button>
          <button className="botao fantasma" onClick={() => trocar(modo)}>Recomeçar</button>
        </div>
      </div>

      <div className="lab-pilha">
        <div className="lab-linha">
          <span className="lab-rot">disco</span>
          <div className="lab-trilha">
            <div className="lab-bloco" style={{ width: escala(e.sda), ['--cor' as string]: '#5C6168' }}><b>sda</b> {g(e.sda)}</div>
            {e.sdb > 0 && <div className="lab-bloco novo" style={{ width: escala(e.sdb), ['--cor' as string]: '#5C6168' }}><b>sdb</b> {g(e.sdb)}</div>}
          </div>
        </div>
        <div className="lab-linha">
          <span className="lab-rot">partição</span>
          <div className="lab-trilha">
            <div className="lab-bloco" style={{ width: escala(1.5), ['--cor' as string]: '#8E98A3' }} title="sda1 e sda2: EFI e /boot" />
            <div className="lab-bloco" style={{ width: escala(e.sda3), ['--cor' as string]: '#8E98A3' }}><b>sda3</b> {g(e.sda3)}</div>
            {e.sda - 1.5 - e.sda3 > 0.05 && <div className="lab-bloco vazio" style={{ width: escala(e.sda - 1.5 - e.sda3) }}>livre {g(e.sda - 1.5 - e.sda3)}</div>}
            {e.sdb > 0 && (modo === 'simples' ? (e.sdb1 ? <div className="lab-bloco" style={{ width: escala(e.sdb), ['--cor' as string]: '#8E98A3' }}><b>sdb1</b> 20G</div> : <div className="lab-bloco vazio" style={{ width: escala(e.sdb) }}>sem partição</div>) : <div className={`lab-bloco ${e.pvSdb ? '' : 'vazio'}`} style={{ width: escala(e.sdb), ['--cor' as string]: '#8E98A3' }}>{e.pvSdb || e.feitos.includes('pvcreate') ? 'disco inteiro' : 'vazio'}</div>)}
          </div>
        </div>
        {modo === 'lvm' && (
          <>
            <div className="lab-linha">
              <span className="lab-rot">PV</span>
              <div className="lab-trilha">
                <div className="lab-bloco" style={{ width: escala(1.5), visibility: 'hidden' }} />
                <div className="lab-bloco" style={{ width: escala(e.pvSda), ['--cor' as string]: '#7DA3C8' }}><b>PV sda3</b> {g(e.pvSda)}</div>
                {e.sda - 1.5 - e.pvSda > 0.05 && <div className="lab-bloco fantasma" style={{ width: escala(e.sda - 1.5 - e.pvSda) }} />}
                {e.sdb > 0 && (e.feitos.includes('pvcreate') ? <div className="lab-bloco" style={{ width: escala(e.sdb), ['--cor' as string]: '#7DA3C8' }}><b>PV sdb</b> 20G</div> : <div className="lab-bloco fantasma" style={{ width: escala(e.sdb) }} />)}
              </div>
            </div>
            <div className="lab-linha">
              <span className="lab-rot">VG</span>
              <div className="lab-trilha">
                <div className="lab-bloco" style={{ width: escala(1.5), visibility: 'hidden' }} />
                <div className="lab-bloco vg" style={{ width: escala(totalVg(e)), ['--cor' as string]: '#7DA3C8' }}><b>vg0</b> {g(totalVg(e))} · {g(livre(e))} livre</div>
              </div>
            </div>
            <div className="lab-linha">
              <span className="lab-rot">LV</span>
              <div className="lab-trilha">
                <div className="lab-bloco" style={{ width: escala(1.5), visibility: 'hidden' }} />
                <div className={`lab-bloco ${cheio ? 'quente' : ''}`} style={{ width: escala(e.root), ['--cor' as string]: cheio ? '#F0453A' : '#F2C14E' }}><b>root</b> {g(e.root)} → /</div>
                <div className="lab-bloco" style={{ width: escala(SWAP), ['--cor' as string]: '#8A9097' }} title="swap 2G" />
                <div className="lab-bloco" style={{ width: escala(e.home), ['--cor' as string]: '#F2C14E' }}><b>home</b> {g(e.home)}</div>
                {livre(e) > 0.05 && <div className="lab-bloco vazio" style={{ width: escala(livre(e)) }}>livre</div>}
              </div>
            </div>
          </>
        )}
        {modo === 'simples' && (
          <div className="lab-linha">
            <span className="lab-rot">montado</span>
            <div className="lab-trilha">
              <div className="lab-bloco" style={{ width: escala(1.5), visibility: 'hidden' }} />
              <div className={`lab-bloco ${cheio ? 'quente' : ''}`} style={{ width: escala(e.fsRaiz), ['--cor' as string]: cheio ? '#F0453A' : '#F2C14E' }}><b>ext4</b> {g(e.fsRaiz)} → /</div>
              {e.sda - 1.5 - e.fsRaiz > 0.05 && <div className="lab-bloco fantasma" style={{ width: escala(e.sda - 1.5 - e.fsRaiz) }} />}
              {e.dadosMontado && <div className="lab-bloco" style={{ width: escala(e.sdb), ['--cor' as string]: '#5FC48A' }}><b>ext4</b> 20G → /dados</div>}
            </div>
          </div>
        )}
      </div>

      <p className="lab-evento">{ultimo ?? 'Situação: a raiz "/" está 91% cheia e o banco vai parar de gravar. Escolha um dos dois eventos acima.'}</p>

      <div className="lab-grade">
        <div className="lab-passos">
          <div className="rotulo">comandos disponíveis</div>
          {passos.map((p) => {
            const feito = e.feitos.includes(p.id) && !p.pode(e)
            return (
              <button key={p.id} className={`lab-passo ${feito ? 'feito' : ''}`} disabled={!p.pode(e)} onClick={() => aplicar(p)} title={p.explica}>
                <span className="tique">{feito ? '✓' : '$'}</span><code>{p.cmd}</code>
              </button>
            )
          })}
          <p className="vis-nota">Os comandos acendem quando fazem sentido. Comece por um dos eventos acima.</p>
        </div>
        <div className="lab-saidas">
          <div className="rotulo">lsblk</div>
          <pre className="tela-mini">{lsblk(modo, e)}</pre>
          <div className="rotulo">df -h</div>
          <pre className={`tela-mini ${cheio ? 'alerta' : ''}`}>{dfAgora.texto}</pre>
        </div>
      </div>
      <p className="vis-nota">
        {modo === 'lvm'
          ? 'Com LVM, disco que cresce e disco novo viram a mesma coisa: espaço livre no VG, que você dá para qualquer LV. A raiz pode ocupar dois discos físicos.'
          : 'Sem LVM, o disco que cresceu resolve com growpart e resize2fs. Mas o disco novo não tem como somar à raiz: vira outro diretório, como /dados.'}
      </p>
    </div>
  )
}

// ---------- fstab ----------

const CAMPOS = [
  { txt: 'UUID=9c1e…44af', texto: 'Qual dispositivo. O UUID é o RG do sistema de arquivos e não muda se o disco trocar de nome (sda virar sdb). Veja com blkid ou lsblk -f.' },
  { txt: '/home', texto: 'Onde montar: o diretório que vai mostrar o conteúdo.' },
  { txt: 'ext4', texto: 'O tipo do sistema de arquivos.' },
  { txt: 'defaults', texto: 'Opções de montagem. Duas úteis: ro (só leitura) e nofail (se o disco não existir, o boot segue em vez de travar).' },
  { txt: '0', texto: 'Backup com dump: coisa antiga, quase sempre 0.' },
  { txt: '2', texto: 'Ordem de checagem no boot: 1 para a raiz, 2 para as outras, 0 para não checar.' },
]

function Fstab() {
  const [i, setI] = useState(0)
  return (
    <div className="vis vis-anatomia">
      <div className="anatomia-cmd">
        {CAMPOS.map((c, k) => <button key={k} className={i === k ? 'ativa' : ''} onClick={() => setI(k)} onMouseEnter={() => setI(k)}>{c.txt}</button>)}
      </div>
      <p className="anatomia-texto">{CAMPOS[i].texto}</p>
      <p className="vis-nota alerta">Um UUID errado aqui e o servidor cai em modo de emergência no próximo boot (veja a aula sobre o boot). Antes de reiniciar, teste com <code>sudo mount -a</code>: se não der erro, o fstab está bom.</p>
    </div>
  )
}

// ---------- terminal ----------

const LSBLK = `NAME           MAJ:MIN RM  SIZE RO TYPE MOUNTPOINTS
sda              8:0    0   40G  0 disk
├─sda1           8:1    0  512M  0 part /boot/efi
├─sda2           8:2    0    1G  0 part /boot
└─sda3           8:3    0 38.5G  0 part
  ├─vg0-root   254:0    0   30G  0 lvm  /
  ├─vg0-swap   254:1    0    2G  0 lvm  [SWAP]
  └─vg0-home   254:2    0    6G  0 lvm  /home`

export const executarDisco: Aula['pratica']['executar'] = (linha, estado) => pratica.executar(linha, estado)

const pratica: Aula['pratica'] = {
  abertura: 'O garagem-01 usa LVM. Descubra como o disco está dividido.',
  prompt: 'marina@garagem-01:~$ ',
  tarefas: [
    { texto: 'Veja os discos e partições em árvore', comando: 'lsblk', combina: /^lsblk$/ },
    { texto: 'Veja o tamanho e o uso de cada sistema de arquivos', comando: 'df -h', combina: /^df\s+-h/ },
    { texto: 'Veja o que é montado no boot', comando: 'cat /etc/fstab', combina: /^cat\s+\/etc\/fstab/ },
    { texto: 'Veja os volume groups do LVM', comando: 'sudo vgs', combina: /^(sudo\s+)?vgs/ },
    { texto: 'Veja os logical volumes', comando: 'sudo lvs', combina: /^(sudo\s+)?lvs/ },
  ],
  executar(linha) {
    if (linha === 'lsblk') return { saida: LSBLK }
    if (/^lsblk\s+-f/.test(linha)) return { saida: 'NAME         FSTYPE      UUID                                   MOUNTPOINTS\nsda\n├─sda1       vfat        4B2A-91C0                              /boot/efi\n├─sda2       ext4        a81f0b6e-1c2d-4e57-9a1b-7f3e2c0dc2d0   /boot\n└─sda3       LVM2_member Xn3p2k-8Hq1-…\n  ├─vg0-root ext4        3f2a7c10-55b4-4a0e-8f1d-0c6e4d2a9b11   /\n  ├─vg0-swap swap        c7e0…                                  [SWAP]\n  └─vg0-home ext4        9c1e2f3a-7b6d-4c5e-a1f0-8e2d3b4c44af   /home' }
    if (/^df\s+-h/.test(linha)) return { saida: 'Filesystem            Size  Used Avail Use% Mounted on\n/dev/mapper/vg0-root   30G   11G   18G  38% /\n/dev/sda2             974M   98M  809M  11% /boot\n/dev/sda1             511M  5.9M  506M   2% /boot/efi\n/dev/mapper/vg0-home  5.9G  3.2G  2.4G  58% /home' }
    if (/^df$/.test(linha)) return { saida: '(sem -h os tamanhos saem em blocos de 1K; use df -h, de "human")' }
    if (/^cat\s+\/etc\/fstab/.test(linha)) return { saida: '# <file system>                           <mount point> <type> <options>          <dump> <pass>\n/dev/mapper/vg0-root                       /             ext4   errors=remount-ro  0      1\nUUID=a81f0b6e-1c2d-4e57-9a1b-7f3e2c0dc2d0  /boot         ext4   defaults           0      2\nUUID=4B2A-91C0                             /boot/efi     vfat   umask=0077         0      1\n/dev/mapper/vg0-home                       /home         ext4   defaults           0      2\n/dev/mapper/vg0-swap                       none          swap   sw                 0      0' }
    if (/^(sudo\s+)?pvs/.test(linha)) return { saida: '  PV         VG  Fmt  Attr PSize  PFree\n  /dev/sda3  vg0 lvm2 a--  38.50g 512.00m' }
    if (/^(sudo\s+)?vgs/.test(linha)) return { saida: '  VG  #PV #LV #SN Attr   VSize  VFree\n  vg0   1   3   0 wz--n- 38.50g 512.00m' }
    if (/^(sudo\s+)?lvs/.test(linha)) return { saida: '  LV   VG  Attr       LSize\n  home vg0 -wi-ao----  6.00g\n  root vg0 -wi-ao---- 30.00g\n  swap vg0 -wi-ao----  2.00g' }
    if (/^(pvs|vgs|lvs)/.test(linha)) return { saida: '  WARNING: Running as a non-root user. Functionality may be unavailable.\n(use sudo na frente)' }
    if (/^(sudo\s+)?fdisk\s+-l/.test(linha)) return { saida: 'Disk /dev/sda: 40 GiB, 42949672960 bytes, 83886080 sectors\nDisklabel type: gpt\n\nDevice       Start      End  Sectors  Size Type\n/dev/sda1     2048  1050623  1048576  512M EFI System\n/dev/sda2  1050624  3147775  2097152    1G Linux filesystem\n/dev/sda3  3147776 83884031 80736256 38.5G Linux LVM' }
    if (/^(sudo\s+)?blkid/.test(linha)) return { saida: '/dev/sda1: UUID="4B2A-91C0" TYPE="vfat"\n/dev/sda2: UUID="a81f0b6e-1c2d-4e57-9a1b-7f3e2c0dc2d0" TYPE="ext4"\n/dev/sda3: UUID="Xn3p2k-8Hq1-…" TYPE="LVM2_member"\n/dev/mapper/vg0-root: UUID="3f2a7c10-55b4-4a0e-8f1d-0c6e4d2a9b11" TYPE="ext4"\n/dev/mapper/vg0-home: UUID="9c1e2f3a-7b6d-4c5e-a1f0-8e2d3b4c44af" TYPE="ext4"' }
    if (/^free\s+-h/.test(linha)) return { saida: '               total        used        free      shared  buff/cache   available\nMem:           7.7Gi       1.1Gi       5.2Gi        12Mi       1.6Gi       6.4Gi\nSwap:          2.0Gi          0B       2.0Gi' }
    if (/^(sudo\s+)?swapon\s+--show/.test(linha)) return { saida: 'NAME      TYPE      SIZE USED PRIO\n/dev/dm-1 partition   2G   0B   -2' }
    if (/^(sudo\s+)?mount\s+-a/.test(linha)) return { saida: '(nenhum erro: o fstab está bom)' }
    if (/^findmnt/.test(linha)) return { saida: 'TARGET     SOURCE               FSTYPE OPTIONS\n/          /dev/mapper/vg0-root ext4   rw,relatime,errors=remount-ro\n├─/boot    /dev/sda2            ext4   rw,relatime\n│ └─/boot/efi /dev/sda1         vfat   rw,relatime,fmask=0077\n└─/home    /dev/mapper/vg0-home ext4   rw,relatime' }
    return { saida: `${linha.split(' ')[0]}: este terminal de prática só conhece os comandos da aula. Tente uma das tarefas ao lado.` }
  },
}

export const aulaDisco: Aula = {
  id: 'disco',
  numero: 4,
  titulo: 'Partições e sistemas de arquivos',
  resumo: 'Como um disco vira diretórios: tabela de partições, sistemas de arquivos, montagem e o /etc/fstab.',
  aprende: ['GPT x MBR', 'partições', 'ext4, xfs, vfat e swap', 'montar e o /etc/fstab', 'lsblk, df e blkid'],
  minutos: 9,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M9 6v12M14 6v12" /></svg>
  ),
  antes: ['fhs'],
  secoes: [
    { id: 'arvore', titulo: 'Do disco ao diretório', conteudo: (<><p>Um disco sozinho é só um monte de blocos. Para guardar arquivos, ele é dividido em <b>partições</b>, cada uma recebe um <b>sistema de arquivos</b> e é <b>montada</b> num diretório. Passe o mouse nas partições.</p><DoDiscoAoDiretorio /></>) },
    {
      id: 'tipos', titulo: 'Tabela e sistema de arquivos',
      conteudo: (
        <>
          <p>A <b>tabela de partições</b> fica no começo do disco e diz onde cada partição começa e termina. Hoje quase tudo é GPT.</p>
          <Cartoes itens={[
            { titulo: 'GPT', tag: 'atual', linhas: ['até 128 partições', 'discos de qualquer tamanho', 'usada com UEFI', 'guarda uma cópia da tabela no fim do disco'] },
            { titulo: 'MBR', tag: 'antiga', linhas: ['até 4 partições primárias', 'discos de até 2 TiB', 'usada com BIOS antigo', 'ainda aparece em VMs velhas'] },
          ]} />
          <p>Cada partição recebe um <b>sistema de arquivos</b>, o formato em que os arquivos são organizados.</p>
          <Cartoes itens={[
            { titulo: 'ext4', tag: 'Debian, Ubuntu', linhas: ['o padrão mais comum', 'cresce e encolhe', 'crescer: resize2fs'] },
            { titulo: 'xfs', tag: 'Rocky, RHEL', linhas: ['ótimo com arquivos grandes', 'cresce, mas não encolhe', 'crescer: xfs_growfs'] },
            { titulo: 'vfat', tag: 'partição EFI', linhas: ['FAT32, exigido pelo UEFI', 'só para o boot'] },
            { titulo: 'swap', tag: 'memória extra', linhas: ['não guarda arquivos', 'o kernel usa quando a RAM aperta', 'veja com swapon --show'] },
          ]} />
        </>
      ),
    },
    {
      id: 'camadas', titulo: 'As camadas, na ordem',
      conteudo: (
        <>
          <p>Todo chamado de disco passa por estas camadas. Quando "o espaço não aparece", ele parou em alguma delas. Monte a ordem, de baixo para cima:</p>
          <Ordenar
            instrucao="Do disco físico até a pasta que o usuário vê."
            itens={[
              { id: 'disco', texto: 'disco (/dev/sdb)', explica: 'o que o hipervisor ou o hardware entrega; aparece no lsblk' },
              { id: 'tabela', texto: 'tabela de partições (GPT)', explica: 'criada com fdisk ou parted' },
              { id: 'part', texto: 'partição (/dev/sdb1)', explica: 'um pedaço do disco' },
              { id: 'fs', texto: 'sistema de arquivos (ext4, xfs)', explica: 'criado com mkfs; organiza os arquivos' },
              { id: 'mount', texto: 'montagem (/dados)', explica: 'mount agora, /etc/fstab para depois do boot' },
            ]}
          />
        </>
      ),
    },
    { id: 'fstab', titulo: 'Montagem e o /etc/fstab', conteudo: (<><p>Cada linha do <code>/etc/fstab</code> diz ao systemd o que montar no boot. Clique em cada campo desta linha.</p><Fstab /></>) },
  ],
  pratica: {
    ...pratica,
    abertura: 'O garagem-01 acabou de chegar. Descubra como o disco dele está dividido e montado.',
    tarefas: [
      { texto: 'Veja os discos e partições em árvore', comando: 'lsblk', combina: /^lsblk$/ },
      { texto: 'Veja também o tipo e o UUID de cada um', comando: 'lsblk -f', combina: /^lsblk\s+-f/ },
      { texto: 'Veja o tamanho e o uso de cada sistema de arquivos', comando: 'df -h', combina: /^df\s+-h/ },
      { texto: 'Veja a tabela de partições', comando: 'sudo fdisk -l', combina: /^(sudo\s+)?fdisk\s+-l/ },
      { texto: 'Veja o que é montado no boot', comando: 'cat /etc/fstab', combina: /^cat\s+\/etc\/fstab/ },
    ],
  },
  diferencas: [
    ['Sistema de arquivos padrão', 'ext4', 'xfs'],
    ['Crescer o sistema de arquivos', 'sudo resize2fs /dev/<dispositivo>', 'sudo xfs_growfs <ponto de montagem>'],
    ['Encolher', 'possível no ext4, desmontado', 'impossível no xfs'],
    ['Reserva para o root', '5% do ext4 (ajuste com tune2fs -m)', 'o xfs não reserva'],
    ['Pacote do growpart', 'cloud-guest-utils', 'cloud-utils-growpart'],
  ],
  investigacoes: [
    {
      titulo: 'O disco novo não aparece',
      sintoma: 'Pedi um disco de 50G para o garagem-01. A infra diz que já entregou, mas no df não aparece nada.',
      quem: 'Bruno, desenvolvimento',
      etapas: [
        {
          pergunta: 'O df só mostra o que está montado. Como ver se o disco chegou?',
          opcoes: [
            { cmd: 'lsblk', saida: 'NAME   SIZE TYPE MOUNTPOINTS\nsda     40G disk\n├─sda1 512M part /boot/efi\n├─sda2   1G part /boot\n└─sda3 38.5G part /\nsdb     50G disk', nota: 'O disco chegou: sdb, 50G. Mas não tem partição nem ponto de montagem.', certa: true },
            { cmd: 'df -h', saida: 'Filesystem  Size  Used Avail Use% Mounted on\n/dev/sda3    38G   21G   16G  57% /', nota: 'O df só lista sistemas de arquivos montados. Um disco cru nunca aparece aqui.' },
            { cmd: 'sudo reboot', saida: '', nota: 'Reiniciar não cria partição nem sistema de arquivos.' },
          ],
        },
        {
          pergunta: 'O sdb está cru. Qual o próximo passo?',
          opcoes: [
            { cmd: 'sudo mount /dev/sdb /dados', saida: 'mount: /dados: wrong fs type, bad option, bad superblock on /dev/sdb, missing codepage or helper program, or other error.', nota: 'Não dá para montar o que não tem sistema de arquivos.' },
            { cmd: 'sudo parted -s /dev/sdb mklabel gpt mkpart dados 0% 100% && sudo mkfs.ext4 /dev/sdb1', saida: 'Creating filesystem with 13106688 4k blocks and 3276800 inodes\nWriting superblocks and filesystem accounting information: done', nota: 'Tabela GPT, uma partição ocupando tudo e um ext4 nela. Falta montar.', certa: true },
            { cmd: 'sudo mkfs.ext4 /dev/sda', saida: '/dev/sda contains a gpt partition table\nProceed anyway? (y,N)', nota: 'Disco errado! Isso apagaria o sistema inteiro. Confira sempre o nome no lsblk antes de qualquer mkfs.' },
          ],
        },
        {
          pergunta: 'Sistema de arquivos criado. Como deixar montado, inclusive depois de reiniciar?',
          opcoes: [
            { cmd: 'sudo mount /dev/sdb1 /dados', saida: '', nota: 'Monta agora, mas some no próximo boot.' },
            { cmd: 'echo "UUID=$(sudo blkid -s UUID -o value /dev/sdb1) /dados ext4 defaults,nofail 0 2" | sudo tee -a /etc/fstab && sudo mkdir -p /dados && sudo mount -a', saida: 'UUID=5d2c8e10-… /dados ext4 defaults,nofail 0 2', nota: 'Uma linha no fstab pelo UUID, com nofail para o boot não travar se o disco sumir, e mount -a para montar e testar a linha na hora.', certa: true },
          ],
        },
      ],
      causa: 'O disco foi entregue, mas um disco novo vem cru: sem tabela de partições, sem sistema de arquivos e sem ponto de montagem. O df só mostra o que está montado.',
      solucao: ['lsblk', 'sudo parted -s /dev/sdb mklabel gpt mkpart dados 0% 100%', 'sudo mkfs.ext4 /dev/sdb1', 'linha no /etc/fstab pelo UUID, com nofail', 'sudo mkdir -p /dados && sudo mount -a', 'df -h /dados'],
    },
  ],
  cola: [
    ['lsblk', 'discos e partições em árvore'],
    ['lsblk -f', 'com tipo de sistema de arquivos e UUID'],
    ['df -h', 'tamanho e uso do que está montado'],
    ['sudo fdisk -l', 'tabelas de partições'],
    ['sudo blkid', 'UUID de cada sistema de arquivos'],
    ['sudo mkfs.ext4 /dev/sdb1', 'criar um ext4 (apaga o que houver)'],
    ['sudo mount /dev/sdb1 /dados', 'montar agora'],
    ['sudo mount -a', 'montar tudo do fstab e testar o arquivo'],
    ['findmnt', 'árvore do que está montado e de onde'],
  ],
  quiz: [
    { texto: 'Um disco novo foi entregue mas não aparece no df -h. Qual comando confirma se ele chegou?', opcoes: ['df -i', 'lsblk', 'free -h', 'mount -a'], certa: 1, explica: 'O lsblk mostra todos os discos, montados ou não. O df só mostra sistemas de arquivos montados.' },
    { texto: 'Sem LVM, o disco cresceu e você já rodou growpart. A raiz é ext4. O que falta?', opcoes: ['pvresize', 'lvextend', 'resize2fs', 'mkfs.ext4'], certa: 2, explica: 'Falta esticar o sistema de arquivos até o tamanho novo da partição. mkfs apagaria tudo.' },
    { texto: 'Por que usar UUID no /etc/fstab em vez de /dev/sdb1?', opcoes: ['É mais rápido', 'O nome sdb pode mudar quando discos são adicionados; o UUID não', 'É obrigatório no xfs', 'O UUID aparece no df'], certa: 1, explica: 'A ordem em que os discos são detectados pode mudar, e sdb vira sdc. O UUID pertence ao sistema de arquivos e não muda.' },
    { texto: 'Qual comando testa o /etc/fstab antes de reiniciar?', opcoes: ['sudo mount -a', 'sudo reboot', 'df -h', 'sudo fsck /'], certa: 0, explica: 'O mount -a tenta montar tudo o que está no fstab. Se der erro agora, o boot também daria.' },
  ],
}
