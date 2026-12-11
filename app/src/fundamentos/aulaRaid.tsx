import { useState } from 'react'
import { Classificar, LabComandos } from './Interativos'
import type { Aula } from './tipos'

// ---------- os níveis, com discos que você derruba ----------

type Nivel = 0 | 1 | 5 | 6 | 10
const MINIMO: Record<Nivel, number> = { 0: 2, 1: 2, 5: 3, 6: 4, 10: 4 }
const TAM = 4 // TB por disco

const INFO: Record<Nivel, { nome: string; texto: string }> = {
  0: { nome: 'RAID 0 · faixas', texto: 'Os dados são fatiados entre os discos. Fica rápido e usa todo o espaço, mas não tem cópia nenhuma: um disco morto leva tudo junto.' },
  1: { nome: 'RAID 1 · espelho', texto: 'Cada disco tem uma cópia inteira dos dados. Aguenta perder todos menos um, mas o espaço é o de um disco só.' },
  5: { nome: 'RAID 5 · paridade', texto: 'Dados fatiados mais um bloco de paridade (P) que gira entre os discos. Com a paridade, os dados de qualquer disco perdido podem ser recalculados. Aguenta um disco.' },
  6: { nome: 'RAID 6 · paridade dupla', texto: 'Como o RAID 5, mas com duas paridades (P e Q). Aguenta dois discos ao mesmo tempo, o que importa em discos grandes, que levam horas para reconstruir.' },
  10: { nome: 'RAID 10 · espelhos em faixas', texto: 'Pares espelhados, com os dados fatiados entre os pares. Rápido e seguro: aguenta perder um disco de cada par, mas nunca os dois do mesmo par.' },
}

function bloco(nivel: Nivel, n: number, linha: number, disco: number): string {
  if (nivel === 0) return `D${linha * n + disco + 1}`
  if (nivel === 1) return `D${linha + 1}`
  if (nivel === 10) {
    const pares = n / 2
    return `D${linha * pares + Math.floor(disco / 2) + 1}`
  }
  const p = n - 1 - (linha % n)
  const q = (p + 1) % n
  if (disco === p) return 'P'
  if (nivel === 6 && disco === q) return 'Q'
  const dados = nivel === 5 ? n - 1 : n - 2
  const ordem = Array.from({ length: n }, (_, i) => i).filter((i) => i !== p && !(nivel === 6 && i === q))
  return `D${linha * dados + ordem.indexOf(disco) + 1}`
}

function sobrevive(nivel: Nivel, n: number, mortos: number[]): boolean {
  const f = mortos.length
  if (nivel === 0) return f === 0
  if (nivel === 1) return f < n
  if (nivel === 5) return f <= 1
  if (nivel === 6) return f <= 2
  for (let par = 0; par < n / 2; par++) if (mortos.includes(par * 2) && mortos.includes(par * 2 + 1)) return false
  return true
}

const capacidade = (nivel: Nivel, n: number) => (nivel === 0 ? n : nivel === 1 ? 1 : nivel === 5 ? n - 1 : nivel === 6 ? n - 2 : n / 2) * TAM
const aguenta = (nivel: Nivel, n: number) => (nivel === 0 ? 'nenhum disco' : nivel === 1 ? `${n - 1} ${n - 1 === 1 ? 'disco' : 'discos'}` : nivel === 5 ? '1 disco' : nivel === 6 ? '2 discos' : '1 por par')

function Niveis() {
  const [nivel, setNivel] = useState<Nivel>(5)
  const [n, setN] = useState(4)
  const [mortos, setMortos] = useState<number[]>([])
  const qtd = nivel === 10 && n % 2 ? n + 1 : Math.max(n, MINIMO[nivel])
  const vivo = sobrevive(nivel, qtd, mortos)

  const trocarNivel = (x: Nivel) => { setNivel(x); setMortos([]) }
  const alternar = (d: number) => setMortos(mortos.includes(d) ? mortos.filter((x) => x !== d) : [...mortos, d])

  return (
    <div className="vis raid-niveis">
      <div className="raid-topo">
        <div className="abas-mini">{([0, 1, 5, 6, 10] as Nivel[]).map((x) => <button key={x} className={nivel === x ? 'ativa' : ''} onClick={() => trocarNivel(x)}>RAID {x}</button>)}</div>
        <label className="raid-qtd">
          discos
          <input type="range" min={MINIMO[nivel]} max={6} step={nivel === 10 ? 2 : 1} value={qtd} onChange={(e) => { setN(Number(e.target.value)); setMortos([]) }} />
          <b>{qtd}</b>
        </label>
      </div>
      <p className="raid-texto"><b>{INFO[nivel].nome}.</b> {INFO[nivel].texto}</p>
      <div className="raid-discos" style={{ gridTemplateColumns: `repeat(${qtd}, minmax(0, 1fr))` }}>
        {Array.from({ length: qtd }, (_, d) => {
          const morto = mortos.includes(d)
          return (
            <button key={d} className={`raid-disco ${morto ? 'morto' : ''} ${nivel === 10 ? `par${Math.floor(d / 2) % 2}` : ''}`} onClick={() => alternar(d)} title={morto ? 'Clique para trocar o disco' : 'Clique para o disco morrer'}>
              <span className="raid-nome">sd{String.fromCharCode(98 + d)}</span>
              {[0, 1, 2, 3].map((l) => {
                const b = bloco(nivel, qtd, l, d)
                return <span key={l} className={`raid-bloco ${b === 'P' || b === 'Q' ? 'paridade' : ''} ${!vivo ? 'perdido' : ''}`}>{morto ? '✕' : b}</span>
              })}
              <span className="raid-estado">{morto ? 'morto' : 'ok'}</span>
            </button>
          )
        })}
      </div>
      <div className={`raid-veredito ${vivo ? (mortos.length ? 'degradado' : 'ok') : 'morto'}`}>
        <b>{!vivo ? 'Dados perdidos.' : mortos.length ? 'Degradado, mas funcionando.' : 'Tudo saudável.'}</b>
        <span>
          {!vivo
            ? nivel === 10 ? 'Os dois discos do mesmo par morreram.' : `O RAID ${nivel} não aguenta ${mortos.length === 1 ? 'nem um disco' : `${mortos.length} discos`}.`
            : mortos.length ? 'Os dados continuam acessíveis, mas troque o disco logo: outra falha agora pode ser a última.' : 'Clique num disco para ele morrer.'}
        </span>
      </div>
      <div className="raid-numeros">
        <div><span>espaço útil</span><b>{capacidade(nivel, qtd)}T</b><em>de {qtd * TAM}T brutos</em></div>
        <div><span>aguenta perder</span><b>{aguenta(nivel, qtd)}</b></div>
        <div><span>bom para</span><b>{nivel === 0 ? 'dados descartáveis, velocidade' : nivel === 1 ? 'sistema, servidores pequenos' : nivel === 5 ? 'arquivos, leitura' : nivel === 6 ? 'discos grandes, arquivamento' : 'bancos de dados'}</b></div>
      </div>
    </div>
  )
}

// ---------- mdadm na prática ----------

type EstDisco = 'ok' | 'falho' | 'removido'
interface Md {
  criado: boolean
  sdb: EstDisco
  sdc: EstDisco
  sdd: 'ausente' | 'livre' | 'no-array'
  sync: number
  modo: 'resync' | 'recovery' | null
  fs: boolean
  conf: boolean
}
const MD0: Md = { criado: false, sdb: 'ok', sdc: 'ok', sdd: 'ausente', sync: 100, modo: null, fs: false, conf: false }

function mdstat(m: Md) {
  if (!m.criado) return 'Personalities : [raid1]\nunused devices: <none>'
  const membros = [m.sdd === 'no-array' ? 'sdd[2]' : '', m.sdc === 'ok' ? 'sdc[1]' : m.sdc === 'falho' ? 'sdc[1](F)' : '', 'sdb[0]'].filter(Boolean).join(' ')
  const ativos = (m.sdc === 'ok' ? 1 : 0) + 1 + (m.sdd === 'no-array' && m.sync >= 100 ? 1 : 0)
  const mapa = ativos === 2 ? '[UU]' : '[U_]'
  const barra = m.modo ? `\n      [${'='.repeat(Math.floor(m.sync / 5))}>${'.'.repeat(Math.max(0, 19 - Math.floor(m.sync / 5)))}]  ${m.modo} = ${m.sync.toFixed(1)}% (${Math.round(52395008 * m.sync / 100)}/52395008) finish=${(3.5 * (100 - m.sync) / 100).toFixed(1)}min speed=203845K/sec` : ''
  return `Personalities : [raid1]\nmd0 : active raid1 ${membros}\n      52395008 blocks super 1.2 [2/${ativos}] ${mapa}${barra}\n\nunused devices: <none>`
}

function rodarRaid(cmd: string, m: Md): { saida: string; nota: string; estado: Md } {
  const c = cmd.replace(/^sudo\s+/, '').trim()
  const fica = (saida: string, nota: string) => ({ saida, nota, estado: m })
  if (/^lsblk/.test(c)) return fica(`NAME   SIZE TYPE  MOUNTPOINTS\nsda     40G disk\nsdb     50G disk${m.criado ? '\n└─md0   50G raid1' : ''}\nsdc     50G disk${m.criado && m.sdc !== 'removido' ? '\n└─md0   50G raid1' : ''}${m.sdd !== 'ausente' ? `\nsdd     50G disk${m.sdd === 'no-array' ? '\n└─md0   50G raid1' : ''}` : ''}`, m.criado ? 'O md0 aparece embaixo de cada disco que faz parte dele.' : 'Dois discos vazios do mesmo tamanho: sdb e sdc.')
  if (/mdadm\s+--create/.test(c)) {
    if (m.criado) return fica('mdadm: device /dev/md0 already exists', 'O array já existe.')
    return { saida: 'mdadm: Note: this array has metadata at the start and\n    may not be suitable as a boot device.\nContinue creating array? y\nmdadm: Defaulting to version 1.2 metadata\nmdadm: array /dev/md0 started.', nota: 'O md0 nasceu e começou a sincronizar os dois discos (resync). Acompanhe com cat /proc/mdstat.', estado: { ...m, criado: true, sync: 0, modo: 'resync' } }
  }
  if (/cat\s+\/proc\/mdstat/.test(c) || /watch/.test(c)) {
    const avancou = m.modo ? { ...m, sync: Math.min(100, m.sync + 34.2) } : m
    const terminou = avancou.modo && avancou.sync >= 100
    const novo: Md = terminou ? { ...avancou, modo: null, sync: 100, sdd: avancou.sdd } : avancou
    const nota = m.modo ? (terminou ? 'Sincronização terminada: [UU], os dois discos com cópia completa.' : 'Ainda sincronizando. Dá para usar o md0 enquanto isso, só fica mais lento. Rode de novo para acompanhar.') : m.sdc === 'falho' ? '[U_] e o (F): o sdc foi marcado como falho. O array está degradado: funciona, mas sem cópia.' : m.sdc === 'removido' && m.sdd !== 'no-array' ? 'Só um disco no array: [2/1]. Falta colocar o substituto.' : ''
    return { saida: mdstat(novo), nota, estado: novo }
  }
  if (/mdadm\s+--detail\s+\/dev\/md0/.test(c)) {
    if (!m.criado) return fica('mdadm: cannot open /dev/md0: No such file or directory', '')
    const estado = m.modo ? (m.modo === 'resync' ? 'clean, resyncing' : 'clean, degraded, recovering') : m.sdc !== 'ok' && m.sdd !== 'no-array' ? 'clean, degraded' : 'clean'
    return fica(`/dev/md0:\n        Raid Level : raid1\n        Array Size : 52395008 (49.97 GiB 53.65 GB)\n     Raid Devices : 2\n            State : ${estado}\n    Active Devices : ${m.sdc === 'ok' || (m.sdd === 'no-array' && !m.modo) ? 2 : 1}\n    Failed Devices : ${m.sdc === 'falho' ? 1 : 0}\n\n    Number   Major   Minor   RaidDevice State\n       0       8       16        0      active sync   /dev/sdb\n       ${m.sdc === 'ok' ? '1       8       32        1      active sync   /dev/sdc' : m.sdd === 'no-array' ? `2       8       48        1      ${m.modo ? 'spare rebuilding' : 'active sync'}   /dev/sdd` : '-       0        0        1      removed'}${m.sdc === 'falho' ? '\n\n       1       8       32        -      faulty   /dev/sdc' : ''}`, '')
  }
  if (/mkfs/.test(c)) {
    if (!m.criado) return fica('mkfs.xfs: cannot open /dev/md0: No such file or directory', 'Crie o array antes.')
    return { saida: 'meta-data=/dev/md0  isize=512  agcount=4, agsize=3274688 blks\ndata     =          bsize=4096   blocks=13098752', nota: 'O md0 é um disco como outro qualquer: recebe sistema de arquivos, pode virar PV do LVM e entra no fstab.', estado: { ...m, fs: true } }
  }
  if (c === 'falha-sdc') {
    if (!m.criado || m.sdc !== 'ok') return fica('', 'Nada a falhar agora.')
    return { saida: 'kernel: blk_update_request: I/O error, dev sdc, sector 41943040\nkernel: md/raid1:md0: Disk failure on sdc, disabling device.\nmd/raid1:md0: Operation continuing on 1 devices.', nota: 'O sdc começou a dar erro de leitura e o kernel o tirou do array sozinho. O md0 segue funcionando, com um disco só.', estado: { ...m, sdc: 'falho', modo: null, sync: 100 } }
  }
  if (/mdadm\s+\/dev\/md0\s+--remove\s+\/dev\/sdc/.test(c)) {
    if (m.sdc === 'ok') return fica('mdadm: hot remove failed for /dev/sdc: Device or resource busy', 'Um disco ativo não sai direto: primeiro ele precisa estar marcado como falho (o kernel faz isso sozinho quando o disco quebra, ou você usa --fail).')
    if (m.sdc === 'removido') return fica('mdadm: stat failed for /dev/sdc: No such file or directory', 'Já foi removido.')
    return { saida: 'mdadm: hot removed /dev/sdc from /dev/md0', nota: 'O disco falho saiu do array. Agora ele pode ser trocado fisicamente.', estado: { ...m, sdc: 'removido' } }
  }
  if (c === 'troca-sdd') {
    if (m.sdc !== 'removido') return fica('', 'Primeiro tire o disco ruim do array, depois troque.')
    if (m.sdd !== 'ausente') return fica('', 'O disco novo já foi instalado.')
    return { saida: 'kernel: sd 2:0:3:0: [sdd] 104857600 512-byte logical blocks: (53.7 GB/50.0 GiB)', nota: 'O disco novo chegou como sdd. Ele ainda não faz parte de nada.', estado: { ...m, sdd: 'livre' } }
  }
  if (/mdadm\s+\/dev\/md0\s+--add\s+\/dev\/sdd/.test(c)) {
    if (m.sdd === 'ausente') return fica('mdadm: stat failed for /dev/sdd: No such file or directory', 'O sdd ainda não existe: falta instalar o disco novo.')
    if (m.sdd === 'no-array') return fica('mdadm: Cannot open /dev/sdd: Device or resource busy', 'Já está no array.')
    return { saida: 'mdadm: added /dev/sdd', nota: 'O sdd entrou e a reconstrução (recovery) começou: o mdadm copia tudo do sdb para ele. Acompanhe no /proc/mdstat.', estado: { ...m, sdd: 'no-array', modo: 'recovery', sync: 0 } }
  }
  if (/--detail\s+--scan/.test(c)) {
    if (!m.criado) return fica('', 'Não há array para registrar.')
    return { saida: 'ARRAY /dev/md0 metadata=1.2 UUID=8a1f2c3d:4e5b6a7c:8d9e0f1a:2b3c4d5e', nota: 'Registrado no mdadm.conf. No Debian, rode também sudo update-initramfs -u, para o array subir com o mesmo nome no boot.', estado: { ...m, conf: true } }
  }
  return fica('', '')
}

const ACOES_RAID = [
  { rotulo: 'lsblk', cmd: 'lsblk' },
  { rotulo: 'sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc', cmd: 'sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc' },
  { rotulo: 'cat /proc/mdstat', cmd: 'cat /proc/mdstat' },
  { rotulo: 'sudo mdadm --detail /dev/md0', cmd: 'sudo mdadm --detail /dev/md0' },
  { rotulo: 'sudo mkfs.xfs /dev/md0', cmd: 'sudo mkfs.xfs /dev/md0' },
  { rotulo: 'sudo mdadm --detail --scan | sudo tee -a /etc/mdadm/mdadm.conf', cmd: 'sudo mdadm --detail --scan | sudo tee -a /etc/mdadm/mdadm.conf' },
  { rotulo: 'o disco sdc começa a falhar', cmd: 'falha-sdc', tipo: 'hv' as const },
  { rotulo: 'sudo mdadm /dev/md0 --remove /dev/sdc', cmd: 'sudo mdadm /dev/md0 --remove /dev/sdc' },
  { rotulo: 'trocar o disco físico por um novo (sdd)', cmd: 'troca-sdd', tipo: 'hv' as const },
  { rotulo: 'sudo mdadm /dev/md0 --add /dev/sdd', cmd: 'sudo mdadm /dev/md0 --add /dev/sdd' },
]

function visualRaid(m: Md) {
  const disco = (nome: string, est: string) => (
    <div className={`md-disco ${est}`}>
      <b>{nome}</b>
      <span>{est === 'ok' ? 'ativo' : est === 'falho' ? 'falho (F)' : est === 'removido' ? 'removido' : est === 'livre' ? 'novo, fora do array' : est === 'no-array' ? (m.modo ? 'reconstruindo' : 'ativo') : 'não instalado'}</span>
    </div>
  )
  const estado = !m.criado ? 'sem array' : m.modo === 'resync' ? 'sincronizando' : m.modo === 'recovery' ? 'reconstruindo' : m.sdc !== 'ok' && m.sdd !== 'no-array' ? 'degradado' : 'saudável'
  return (
    <>
      <div className="rotulo">md0 · RAID 1</div>
      <div className={`md-array ${estado === 'degradado' ? 'alerta' : estado === 'saudável' ? 'ok' : ''}`}>
        <div className="md-estado">{estado}</div>
        {m.modo && <div className="md-progresso"><i style={{ width: `${m.sync}%` }} /><span>{m.modo} {m.sync.toFixed(0)}%</span></div>}
        <div className="md-discos">
          {disco('sdb', 'ok')}
          {disco('sdc', m.sdc)}
          {m.sdd !== 'ausente' && disco('sdd', m.sdd)}
        </div>
      </div>
      <Classes m={m} />
    </>
  )
}

function Classes({ m }: { m: Md }) {
  return (
    <div className="md-extras">
      <span className={m.fs ? 'ok' : ''}>{m.fs ? '✓' : '·'} sistema de arquivos no md0</span>
      <span className={m.conf ? 'ok' : ''}>{m.conf ? '✓' : '·'} registrado no mdadm.conf</span>
    </div>
  )
}

// ---------- terminal ----------

const pratica: Aula['pratica'] = {
  abertura: 'O backup-01 tem dois discos novos, sdb e sdc. Crie um espelho (RAID 1) com eles e confira a sincronização.',
  prompt: 'marina@backup-01:~$ ',
  tarefas: [
    { texto: 'Veja os discos', comando: 'lsblk', combina: /^lsblk/ },
    { texto: 'Crie o RAID 1', comando: 'sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc', combina: /mdadm\s+--create/ },
    { texto: 'Acompanhe a sincronização (rode algumas vezes)', comando: 'cat /proc/mdstat', combina: /cat\s+\/proc\/mdstat/ },
    { texto: 'Veja os detalhes do array', comando: 'sudo mdadm --detail /dev/md0', combina: /--detail\s+\/dev\/md0/ },
    { texto: 'Crie o sistema de arquivos', comando: 'sudo mkfs.xfs /dev/md0', combina: /mkfs/ },
    { texto: 'Registre o array', comando: 'sudo mdadm --detail --scan | sudo tee -a /etc/mdadm/mdadm.conf', combina: /--detail\s+--scan/ },
  ],
  executar(linha, estado) {
    const m = (estado.m as Md | undefined) ?? MD0
    const r = rodarRaid(linha, m)
    estado.m = r.estado
    if (!r.saida && !r.nota) return { saida: `${linha.split(' ')[0]}: este terminal de prática só conhece os comandos da aula. Tente uma das tarefas ao lado.` }
    return { saida: r.saida || '(sem saída)' }
  },
}

export const aulaRaid: Aula = {
  id: 'raid',
  numero: 9,
  titulo: 'RAID',
  resumo: 'Juntar discos para ganhar velocidade, segurança ou os dois, e o que fazer quando um morre.',
  aprende: ['RAID 0, 1, 5, 6 e 10', 'mdadm e o /proc/mdstat', 'array degradado', 'trocar um disco e reconstruir', 'RAID não é backup'],
  minutos: 13,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="4" width="7" height="16" rx="1.5" /><rect x="14" y="4" width="7" height="16" rx="1.5" /><path d="M6.5 8h0M17.5 8h0M10 12h4" /></svg>
  ),
  antes: ['disco', 'lvm'],
  secoes: [
    {
      id: 'niveis', titulo: 'Os níveis de RAID',
      conteudo: (
        <>
          <p>RAID junta vários discos para que o sistema os enxergue como um só. Cada <b>nível</b> faz uma troca diferente entre espaço, velocidade e segurança. Escolha um nível, mude o número de discos e <b>clique num disco para ele morrer</b>. Veja quando os dados sobrevivem.</p>
          <Niveis />
          <p className="vis-nota">Os blocos D são dados; P e Q são paridade, um cálculo que permite reconstruir o que estava num disco perdido. Discos grandes levam horas para reconstruir, e é por isso que o RAID 6 virou padrão para discos acima de alguns terabytes.</p>
        </>
      ),
    },
    {
      id: 'mdadm', titulo: 'mdadm na prática',
      conteudo: (
        <>
          <p>No Linux, o RAID por software é feito pelo <code>mdadm</code>, e o estado aparece em <code>/proc/mdstat</code>. Crie um espelho, deixe sincronizar, faça um disco falhar e troque-o: é o ciclo completo de um chamado de RAID.</p>
          <LabComandos
            acoes={ACOES_RAID}
            inicial={MD0}
            rodar={rodarRaid}
            visual={visualRaid}
            chamado={<><span className="pilula p-ambar">#2240 · P3</span><span><b>backup-01:</b> "chegaram dois discos de 50G; quero os backups espelhados"</span></>}
            dica="Rode cat /proc/mdstat várias vezes para acompanhar a sincronização."
          />
          <p className="vis-nota">Em servidores físicos é comum o RAID ser feito pela controladora (RAID por hardware). Aí o Linux enxerga um disco só, e o estado é visto com a ferramenta do fabricante, como storcli ou perccli, não com o mdadm.</p>
        </>
      ),
    },
    {
      id: 'backup', titulo: 'RAID não é backup',
      conteudo: (
        <>
          <p>É a frase mais repetida de infraestrutura, e com razão. O RAID protege contra <b>disco quebrado</b>. Contra quase todo o resto, não. Para cada situação, decida:</p>
          <Classificar
            instrucao="O RAID salva os dados nesta situação?"
            grupos={[
              { id: 'sim', nome: 'RAID protege', cor: '#5FC48A' },
              { id: 'nao', nome: 'só backup salva', cor: '#F0453A' },
            ]}
            itens={[
              { texto: 'Um disco do RAID 1 parou de funcionar', grupo: 'sim', explica: 'É exatamente para isso que ele existe.' },
              { texto: 'Alguém rodou rm -rf na pasta errada', grupo: 'nao', explica: 'O RAID copia o apagamento para todos os discos na hora.' },
              { texto: 'Um ransomware criptografou os arquivos', grupo: 'nao', explica: 'Os arquivos criptografados são espelhados como qualquer outro.' },
              { texto: 'O servidor inteiro foi roubado ou pegou fogo', grupo: 'nao', explica: 'Todos os discos estavam no mesmo lugar. Backup precisa de uma cópia em outro lugar.' },
              { texto: 'Um disco começou a ter setores ruins', grupo: 'sim', explica: 'O mdadm lê o dado do outro disco e marca o ruim como falho.' },
              { texto: 'Um bug do sistema corrompeu o banco de dados', grupo: 'nao', explica: 'A corrupção é gravada igualzinho em todos os discos.' },
            ]}
          />
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Pacote', 'mdadm', 'mdadm'],
    ['Arquivo de configuração', '/etc/mdadm/mdadm.conf', '/etc/mdadm.conf'],
    ['Depois de mudar a configuração', 'sudo update-initramfs -u', 'sudo dracut -f'],
    ['Alerta por e-mail', 'MAILADDR no mdadm.conf', 'MAILADDR no mdadm.conf (serviço mdmonitor)'],
    ['Estado dos arrays', 'cat /proc/mdstat', 'cat /proc/mdstat'],
  ],
  investigacoes: [
    {
      titulo: 'Alerta: md0 degradado',
      sintoma: 'Chegou um e-mail do mdadm: "DegradedArray event detected on md device /dev/md0". Os backups continuam rodando normalmente.',
      quem: 'mdmonitor do backup-01',
      etapas: [
        {
          pergunta: 'O primeiro olhar no estado do array:',
          opcoes: [
            { cmd: 'cat /proc/mdstat', saida: 'md0 : active raid1 sdc[1](F) sdb[0]\n      52395008 blocks super 1.2 [2/1] [U_]', nota: 'Degradado: [U_] e o sdc marcado com (F). O array funciona só com o sdb, sem nenhuma cópia.', certa: true },
            { cmd: 'df -h /backup', saida: '/dev/md0   50G   31G   19G  62% /backup', nota: 'O df parece normal: um RAID degradado continua funcionando. Por isso o alerta é importante.' },
            { cmd: 'ignorar: os backups estão rodando', saida: '', nota: 'É assim que se perde tudo: se o sdb falhar antes da troca, não sobra cópia nenhuma.' },
          ],
        },
        {
          pergunta: 'O sdc foi marcado como falho. Ele está mesmo morrendo?',
          opcoes: [
            { cmd: 'sudo smartctl -a /dev/sdc | grep -i -E "result|realloc|pending"', saida: 'SMART overall-health self-assessment test result: FAILED!\n  5 Reallocated_Sector_Ct   0x0033   001   001   036    Pre-fail  Always   FAILING_NOW 4087\n197 Current_Pending_Sector  0x0012   100   100   000    Old_age   Always       -       312', nota: 'O SMART confirma: milhares de setores realocados e centenas pendentes. O disco está morrendo e precisa ser trocado.', certa: true },
            { cmd: 'sudo mdadm /dev/md0 --add /dev/sdc', saida: 'mdadm: Cannot open /dev/sdc: Device or resource busy', nota: 'Colocar de volta um disco que está falhando só adia o problema e pode corromper a reconstrução.' },
          ],
        },
        {
          pergunta: 'O disco novo chegou e foi instalado como sdd. Qual a sequência?',
          opcoes: [
            { cmd: 'sudo mdadm /dev/md0 --remove /dev/sdc && sudo mdadm /dev/md0 --add /dev/sdd', saida: 'mdadm: hot removed /dev/sdc from /dev/md0\nmdadm: added /dev/sdd', nota: 'O falho sai, o novo entra, e a reconstrução começa sozinha. Acompanhe no /proc/mdstat até voltar a [UU].', certa: true },
            { cmd: 'sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdd', saida: 'mdadm: /dev/sdb appears to be part of a raid array', nota: 'Criar de novo um array que já existe arrisca apagar os dados do disco bom. Para trocar disco, use --remove e --add.' },
          ],
        },
      ],
      causa: 'O disco sdc acumulou setores ruins e o kernel o tirou do array. O md0 continuou funcionando degradado, só com o sdb, até a troca.',
      solucao: ['cat /proc/mdstat', 'sudo mdadm --detail /dev/md0', 'sudo smartctl -a /dev/sdc', 'sudo mdadm /dev/md0 --remove /dev/sdc', 'trocar o disco físico', 'sudo mdadm /dev/md0 --add /dev/sdd', 'watch cat /proc/mdstat   # até [UU]'],
    },
  ],
  cola: [
    ['cat /proc/mdstat', 'estado de todos os arrays ([UU] saudável, [U_] degradado)'],
    ['sudo mdadm --detail /dev/md0', 'detalhes de um array'],
    ['sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc', 'criar um RAID 1'],
    ['sudo mdadm /dev/md0 --fail /dev/sdc', 'marcar um disco como falho'],
    ['sudo mdadm /dev/md0 --remove /dev/sdc', 'tirar um disco falho do array'],
    ['sudo mdadm /dev/md0 --add /dev/sdd', 'colocar um disco novo e reconstruir'],
    ['sudo mdadm --detail --scan', 'linha para o mdadm.conf'],
    ['sudo smartctl -a /dev/sdc', 'saúde do disco (pacote smartmontools)'],
    ['watch cat /proc/mdstat', 'acompanhar a reconstrução'],
  ],
  quiz: [
    { texto: 'O /proc/mdstat mostra [U_]. O que isso quer dizer?', opcoes: ['Tudo certo', 'Array degradado: um dos dois discos está fora', 'O array está desligado', 'O disco está cheio'], certa: 1, explica: 'Cada letra é um disco: U está ativo, _ está faltando. O array funciona, mas sem cópia.' },
    { texto: 'Você tem 4 discos de 4T e precisa aguentar a perda de quaisquer dois. Qual nível?', opcoes: ['RAID 0', 'RAID 5', 'RAID 6', 'RAID 10'], certa: 2, explica: 'O RAID 6 aguenta dois discos quaisquer. O RAID 10 aguenta dois só se forem de pares diferentes; o RAID 5, só um.' },
    { texto: 'Alguém apagou uma pasta importante num servidor com RAID 1. Os dados estão no outro disco?', opcoes: ['Sim, é um espelho', 'Não: o apagamento foi para os dois discos', 'Só se o RAID estiver degradado', 'Só no RAID 5'], certa: 1, explica: 'RAID não é backup. Ele espelha tudo, inclusive o rm.' },
    { texto: 'Qual a forma certa de trocar um disco falho no mdadm?', opcoes: ['--create de novo com o disco novo', '--remove o falho e --add o novo', 'mkfs no disco novo', 'reiniciar o servidor'], certa: 1, explica: 'O array continua o mesmo. O disco falho sai, o novo entra e o mdadm reconstrói sozinho.' },
  ],
}
