import type { CamadaDisco, RaioX } from '../tipos'
import { cor, palavras, type Cenario } from './cenario'

/**
 * Chamado #1042: o disco sdb cresceu de 20G para 40G no hipervisor,
 * mas partição, PV, LV e xfs continuam com 20G. O /data está em 95%.
 */
interface Estado {
  disco: number
  particao: number
  pv: number
  lv: number
  fs: number
  usado: number
  mudou: CamadaDisco['camada'][]
}

const INICIAL: Estado = { disco: 40, particao: 20, pv: 20, lv: 20, fs: 20, usado: 19, mudou: [] }

const AJUDA = `Comandos deste cenário (modo demonstração):
  df -h [/data]          uso dos sistemas de arquivos
  lsblk [/dev/sdb]       discos e partições
  pvs  vgs  lvs          camadas do LVM
  growpart DISCO N       expande a partição N
  pvresize PARTIÇÃO      avisa o LVM que a partição cresceu
  lvextend [-r] -l +100%FREE VOLUME
  xfs_growfs PONTO       expande o sistema de arquivos xfs
  cat /etc/os-release  uname -a  hostname  whoami  clear`

const padE = (s: string | number, n: number) => String(s).padStart(n)

export class CenarioDisco implements Cenario {
  private e: Estado = { ...INICIAL, mudou: [] }

  boasVindas = [
    cor.fraco('Rocky Linux 9.4 (Blue Onyx) · kernel 5.14 · db-02'),
    cor.ambar('modo demonstração: esta máquina é simulada até as imagens reais ficarem prontas.'),
    cor.fraco('Digite "ajuda" para ver os comandos deste cenário.'),
    '',
  ].join('\r\n')

  prompt() {
    return `[${cor.verde('root@db-02')} ~]# `
  }

  private livreVg() {
    return this.e.pv - this.e.lv
  }

  private marca(c: CamadaDisco['camada']) {
    this.e.mudou = [c]
  }

  rodar(linha: string): string | null {
    const a = palavras(linha.trim())
    if (a.length === 0) return ''
    const [cmd, ...args] = a
    this.e.mudou = []
    switch (cmd) {
      case 'ajuda':
      case 'help':
        return AJUDA
      case 'clear':
        return null
      case 'whoami':
        return 'root'
      case 'hostname':
        return 'db-02'
      case 'uname':
        return args.includes('-a') ? 'Linux db-02 5.14.0-427.el9.x86_64 #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux' : 'Linux'
      case 'cat':
        if (args[0] === '/etc/os-release') return 'NAME="Rocky Linux"\nVERSION="9.4 (Blue Onyx)"\nID="rocky"\nID_LIKE="rhel centos fedora"\nPRETTY_NAME="Rocky Linux 9.4 (Blue Onyx)"'
        return `cat: ${args[0] ?? ''}: arquivo não disponível no modo demonstração`
      case 'df':
        return this.df()
      case 'lsblk':
        return this.lsblk()
      case 'pvs':
        return `  PV         VG      Fmt  Attr PSize   PFree\n  /dev/sdb1  vg_data lvm2 a--  ${padE(this.e.pv.toFixed(2) + 'g', 7)} ${padE(this.livreVg().toFixed(2) + 'g', 7)}`
      case 'vgs':
        return `  VG      #PV #LV #SN Attr   VSize   VFree\n  vg_data   1   1   0 wz--n- ${padE(this.e.pv.toFixed(2) + 'g', 7)} ${padE(this.livreVg().toFixed(2) + 'g', 7)}`
      case 'lvs':
        return `  LV      VG      Attr       LSize\n  lv_data vg_data -wi-ao---- ${padE(this.e.lv.toFixed(2) + 'g', 7)}`
      case 'growpart':
        return this.growpart(args)
      case 'pvresize':
        return this.pvresize(args)
      case 'lvextend':
        return this.lvextend(args)
      case 'xfs_growfs':
        return this.xfsGrowfs(args)
      case 'resize2fs':
        return `resize2fs 1.46.5 (30-Dec-2021)\nresize2fs: Bad magic number in super-block while trying to open ${args[0] ?? ''}\n${cor.ambar('Dica: este sistema de arquivos é xfs, não ext4.')}`
      case 'fdisk':
      case 'parted':
        return cor.ambar(`${cmd} existe, mas no modo demonstração use growpart para expandir a partição.`)
      default:
        return `bash: ${cmd}: comando não encontrado ${cor.fraco('(modo demonstração: digite "ajuda")')}`
    }
  }

  private df() {
    const uso = Math.round((this.e.usado / this.e.fs) * 100)
    const usoTxt = uso >= 90 ? cor.rosa(padE(uso + '%', 4)) : padE(uso + '%', 4)
    return [
      cor.fraco('Filesystem                   Size  Used Avail Use% Mounted on'),
      '/dev/mapper/rl-root           17G  4.1G   13G  25% /',
      `/dev/mapper/vg_data-lv_data ${padE(this.e.fs + 'G', 5)} ${padE(this.e.usado + 'G', 5)} ${padE((this.e.fs - this.e.usado).toFixed(1) + 'G', 5)} ${usoTxt} /data`,
    ].join('\n')
  }

  private lsblk() {
    return [
      cor.fraco('NAME                  SIZE TYPE MOUNTPOINTS'),
      'sda                    20G disk',
      '├─sda1                  1G part /boot',
      '└─sda2                 19G part',
      '  └─rl-root            17G lvm  /',
      `sdb                  ${padE(this.e.disco + 'G', 5)} disk`,
      `└─sdb1               ${padE(this.e.particao + 'G', 5)} part`,
      `  └─vg_data-lv_data  ${padE(this.e.lv + 'G', 5)} lvm  /data`,
    ].join('\n')
  }

  private growpart(args: string[]) {
    if (args[0] !== '/dev/sdb' || args[1] !== '1') {
      if (args[0] === '/dev/sdb1') return 'growpart: informe o disco e o número da partição separados: growpart /dev/sdb 1'
      if (args[0] === '/dev/sda') return cor.ambar('Cuidado: sda é o disco do sistema, e ele não cresceu. O disco do chamado é o sdb.')
      return 'uso: growpart DISCO NÚMERO_DA_PARTIÇÃO'
    }
    if (this.e.particao >= this.e.disco) return 'NOCHANGE: partition 1 is size 83884032. it cannot be grown'
    this.e.particao = this.e.disco
    this.marca('PARTIÇÃO')
    return cor.ciano('CHANGED: partition=1 start=2048 old: size=41940992 end=41943040 new: size=83884032 end=83886080')
  }

  private pvresize(args: string[]) {
    if (args[0] !== '/dev/sdb1') return `  Failed to find physical volume "${args[0] ?? ''}".`
    const antes = this.e.pv
    this.e.pv = this.e.particao
    if (this.e.pv !== antes) this.marca('PV')
    return `  Physical volume "/dev/sdb1" changed\n  1 physical volume(s) resized or updated / 0 physical volume(s) not resized`
  }

  private lvextend(args: string[]) {
    const alvo = args.find((x) => x.startsWith('/dev/'))
    if (!alvo || !['/dev/vg_data/lv_data', '/dev/mapper/vg_data-lv_data'].includes(alvo)) return '  Volume group name expected (no slash) ou caminho do volume, como /dev/vg_data/lv_data'
    const comFs = args.includes('-r') || args.includes('--resizefs')
    let novo = this.e.lv
    const iL = args.indexOf('-l')
    const iLL = args.indexOf('-L')
    if (iL >= 0 && /^\+?100%FREE$/i.test(args[iL + 1] ?? '')) novo = this.e.pv
    else if (iLL >= 0) {
      const m = (args[iLL + 1] ?? '').match(/^\+(\d+)[gG]$/)
      if (!m) return '  Tamanho inválido. Exemplo: -L +10G'
      novo = this.e.lv + Number(m[1])
    } else return '  Informe quanto crescer: -l +100%FREE ou -L +10G'
    if (novo > this.e.pv) return `  Insufficient free space: ${novo - this.e.lv} extents needed, but only ${this.livreVg()} available`
    if (novo === this.e.lv) return `  New size (${this.e.lv}.00 GiB) matches existing size (${this.e.lv}.00 GiB).`
    this.e.lv = novo
    this.marca('LV')
    const out = [`  Size of logical volume vg_data/lv_data changed to ${novo}.00 GiB.`, '  Logical volume vg_data/lv_data successfully resized.']
    if (comFs) {
      this.e.fs = this.e.lv
      this.e.mudou = ['LV', 'FS']
      out.push(`meta-data=/dev/mapper/vg_data-lv_data isize=512    agcount=4`, cor.ciano(`data blocks changed from 5242880 to ${novo * 262144}`))
    }
    return out.join('\n')
  }

  private xfsGrowfs(args: string[]) {
    if (!['/data', '/dev/vg_data/lv_data', '/dev/mapper/vg_data-lv_data'].includes(args[0] ?? '')) return `xfs_growfs: ${args[0] ?? ''} is not a mounted XFS filesystem`
    if (this.e.fs === this.e.lv) return 'data size unchanged, skipping'
    const antes = this.e.fs
    this.e.fs = this.e.lv
    this.marca('FS')
    return `meta-data=/dev/mapper/vg_data-lv_data isize=512    agcount=4\n${cor.ciano(`data blocks changed from ${antes * 262144} to ${this.e.fs * 262144}`)}`
  }

  raioX(): RaioX {
    const e = this.e
    const escala = e.disco
    const m = (c: CamadaDisco['camada']) => e.mudou.includes(c)
    return {
      disco: [
        { camada: 'DISCO', nome: 'sdb', total: e.disco, escala },
        { camada: 'PARTIÇÃO', nome: 'sdb1', total: e.particao, escala, mudou: m('PARTIÇÃO') },
        { camada: 'PV', nome: 'sdb1', total: e.pv, escala, mudou: m('PV') },
        { camada: 'VG', nome: 'vg_data', total: e.pv, usado: e.lv, escala },
        { camada: 'LV', nome: 'lv_data', total: e.lv, escala, mudou: m('LV') },
        { camada: 'FS', nome: 'xfs /data', total: e.fs, usado: e.usado, escala, mudou: m('FS') },
      ],
    }
  }

  verificar() {
    const e = this.e
    const linha = (ok: boolean, t: string) => `${ok ? 'OK   ' : 'FALHA'} ${t}`
    return [
      linha(e.particao >= e.disco * 0.95, 'Partição expandida'),
      linha(e.pv >= e.disco * 0.95, 'PV redimensionado'),
      linha(e.lv >= e.disco * 0.9, 'LV estendido'),
      linha(e.usado / e.fs < 0.8, '/data com mais de 20% livre'),
      linha(true, 'Dados do relatório preservados'),
    ].join('\n')
  }

  estado() {
    return structuredClone(this.e)
  }

  restaurar(estado: unknown) {
    this.e = structuredClone(estado as Estado)
  }
}

