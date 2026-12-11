import { useState } from 'react'
import { executarDisco, Laboratorio } from './aulaDisco'
import type { Aula } from './tipos'

// ---------- monte um VG ----------

const DISCOS = [
  { dev: '/dev/sdb', tam: 20 },
  { dev: '/dev/sdc', tam: 30 },
  { dev: '/dev/sdd', tam: 50 },
]

/** Escolha os discos, veja o VG crescer e reparta em LVs: os comandos aparecem conforme você mexe. */
function MonteUmVg() {
  const [pvs, setPvs] = useState<string[]>(['/dev/sdb', '/dev/sdc'])
  const [lvs, setLvs] = useState<{ nome: string; tam: number; mount: string }[]>([
    { nome: 'banco', tam: 30, mount: '/var/lib/mysql' },
    { nome: 'logs', tam: 10, mount: '/var/log/app' },
  ])
  const total = DISCOS.filter((d) => pvs.includes(d.dev)).reduce((s, d) => s + d.tam, 0)
  const usado = lvs.reduce((s, l) => s + l.tam, 0)
  const livre = total - usado
  const estourou = livre < 0

  const alternar = (dev: string) => setPvs(pvs.includes(dev) ? pvs.filter((x) => x !== dev) : [...pvs, dev])
  const mudar = (i: number, tam: number) => setLvs(lvs.map((l, k) => (k === i ? { ...l, tam } : l)))

  const cores = ['#F2C14E', '#5FC48A', '#FF6B1A']
  const comandos = [
    pvs.length ? `sudo pvcreate ${pvs.join(' ')}` : '# escolha ao menos um disco',
    pvs.length ? `sudo vgcreate dados ${pvs.join(' ')}` : '',
    ...lvs.map((l) => `sudo lvcreate -L ${l.tam}G -n ${l.nome} dados`),
    ...lvs.map((l) => `sudo mkfs.xfs /dev/dados/${l.nome}`),
  ].filter(Boolean)

  return (
    <div className="vis monte-vg">
      <div className="mvg-grade">
        <div>
          <div className="rotulo">1 · discos que viram PV</div>
          <div className="mvg-discos">
            {DISCOS.map((d) => (
              <button key={d.dev} className={pvs.includes(d.dev) ? 'ativo' : ''} onClick={() => alternar(d.dev)}>
                <span className="mvg-check">{pvs.includes(d.dev) ? '✓' : ''}</span>
                <code>{d.dev}</code>
                <span>{d.tam}G</span>
              </button>
            ))}
          </div>

          <div className="rotulo" style={{ marginTop: 16 }}>2 · o VG "dados" junta tudo</div>
          <div className={`mvg-vg ${estourou ? 'estourou' : ''}`}>
            <div className="mvg-barra">
              {lvs.map((l, i) => total > 0 && (
                <i key={l.nome} style={{ width: `${Math.min(100, (l.tam / Math.max(total, usado)) * 100)}%`, background: cores[i] }} title={`${l.nome} ${l.tam}G`} />
              ))}
            </div>
            <div className="mvg-legenda">
              <span>{total}G no VG</span>
              <span className={estourou ? 'ruim' : ''}>{estourou ? `faltam ${-livre}G` : `${livre}G livres`}</span>
            </div>
          </div>

          <div className="rotulo" style={{ marginTop: 16 }}>3 · fatie em LVs</div>
          <div className="mvg-lvs">
            {lvs.map((l, i) => (
              <label key={l.nome} className="mvg-lv">
                <span className="mvg-cor" style={{ background: cores[i] }} />
                <b>{l.nome}</b>
                <input type="range" min={1} max={100} value={l.tam} onChange={(e) => mudar(i, Number(e.target.value))} aria-label={`Tamanho do LV ${l.nome}`} />
                <span className="mvg-tam">{l.tam}G</span>
                <code>{l.mount}</code>
              </label>
            ))}
          </div>
        </div>
        <div>
          <div className="rotulo">os comandos para fazer isso de verdade</div>
          <pre className="tela-mini mvg-cmds">{comandos.join('\n')}</pre>
          {estourou ? (
            <p className="vis-nota alerta">Os LVs pedem mais do que o VG tem. O lvcreate responderia "Volume group "dados" has insufficient free space". Adicione um disco ou diminua um LV.</p>
          ) : (
            <p className="vis-nota">Repare: o LV banco pode ter 30G mesmo que nenhum disco sozinho tenha sobra para isso. O LVM espalha os dados pelos PVs, e você nunca precisa pensar em qual disco está cada pedaço.</p>
          )}
          {!estourou && <p className="vis-nota">{livre > 0 ? `Os ${livre}G livres do VG ficam guardados` : 'Quando sobrar espaço no VG, ele fica guardado'}: amanhã, se o banco precisar crescer, é um <code>lvextend</code> com o sistema ligado.</p>}
        </div>
      </div>
    </div>
  )
}

// ---------- nomes e caminhos ----------

function Caminhos() {
  return (
    <div className="vis">
      <table className="tabela-cmd">
        <tbody>
          <tr><td>Caminho curto</td><td><code>/dev/dados/banco</code></td></tr>
          <tr><td>Caminho do device mapper</td><td><code>/dev/mapper/dados-banco</code></td></tr>
          <tr><td>Nome no lvextend e lvs</td><td><code>dados/banco</code></td></tr>
          <tr><td>VG com hífen no nome (Debian: debian-vg)</td><td><code>/dev/mapper/debian--vg-root</code> · o hífen do nome vira hífen duplo</td></tr>
        </tbody>
      </table>
      <p className="vis-nota">Os três primeiros apontam para o mesmo volume. No fstab e nos chamados você vai ver todos eles.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica: Aula['pratica'] = {
  abertura: 'O garagem-01 usa LVM. Descubra como os volumes estão organizados e quanto sobra.',
  prompt: 'marina@garagem-01:~$ ',
  tarefas: [
    { texto: 'Veja os PVs: que discos estão no LVM', comando: 'sudo pvs', combina: /^(sudo\s+)?pvs/ },
    { texto: 'Veja o VG e quanto está livre', comando: 'sudo vgs', combina: /^(sudo\s+)?vgs/ },
    { texto: 'Veja os LVs e o tamanho de cada um', comando: 'sudo lvs', combina: /^(sudo\s+)?lvs/ },
    { texto: 'Veja tudo em árvore', comando: 'lsblk', combina: /^lsblk$/ },
    { texto: 'Confira o espaço visto pelo sistema de arquivos', comando: 'df -h', combina: /^df\s+-h/ },
  ],
  executar: executarDisco,
}

export const aulaLvm: Aula = {
  id: 'lvm',
  numero: 5,
  titulo: 'LVM',
  resumo: 'PV, VG e LV: a camada que deixa juntar discos e crescer volumes com o sistema ligado.',
  aprende: ['PV, VG e LV', 'criar um VG do zero', 'crescer com e sem LVM', 'disco novo dentro do VG', 'nomes e caminhos dos volumes'],
  minutos: 12,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="15" width="7" height="5" rx="1" /><rect x="14" y="15" width="7" height="5" rx="1" /><rect x="3" y="4" width="18" height="7" rx="1.5" /><path d="M6.5 15v-4M17.5 15v-4" /></svg>
  ),
  antes: ['disco'],
  secoes: [
    {
      id: 'camadas', titulo: 'PV, VG e LV',
      conteudo: (
        <>
          <p>O <b>LVM</b> põe uma camada entre os discos e os sistemas de arquivos. Discos ou partições viram <b>PVs</b> (volumes físicos), os PVs se juntam num <b>VG</b> (grupo de volumes) e o VG é fatiado em <b>LVs</b> (volumes lógicos). Cada LV funciona como uma partição, mas pode crescer a qualquer momento e ocupar mais de um disco.</p>
          <p>Monte um VG: escolha os discos, mexa no tamanho dos LVs e veja os comandos mudarem.</p>
          <MonteUmVg />
        </>
      ),
    },
    {
      id: 'lab', titulo: 'Sem LVM x com LVM',
      conteudo: (
        <>
          <p>A diferença aparece no dia em que falta espaço. Faça o mesmo teste nos dois modos: aumente o disco ou coloque um disco novo e veja o que dá para fazer em cada caso.</p>
          <Laboratorio />
          <p className="vis-nota">O chamado #1042 do capítulo 2 do plantão é exatamente "o disco cresceu e o df não mudou": o espaço parou numa das camadas.</p>
        </>
      ),
    },
    { id: 'caminhos', titulo: 'Nomes e caminhos', conteudo: (<><p>O mesmo LV aparece com nomes diferentes dependendo da ferramenta. Saber que são a mesma coisa evita muita confusão.</p><Caminhos /></>) },
  ],
  pratica,
  diferencas: [
    ['Nome do VG criado na instalação', '<nome-da-máquina>-vg', 'rl'],
    ['LV da raiz', '/dev/mapper/<nome>--vg-root', '/dev/mapper/rl-root'],
    ['Sistema de arquivos dos LVs', 'ext4', 'xfs'],
    ['Crescer LV e sistema de arquivos juntos', 'sudo lvextend -r -L +10G vg/lv', 'sudo lvextend -r -L +10G vg/lv'],
    ['Encolher um LV', 'possível com ext4 (lvreduce -r, desmontado)', 'impossível com xfs'],
  ],
  investigacoes: [
    {
      titulo: 'lvextend diz que não tem espaço',
      sintoma: 'A infra aumentou o disco do db-02 de 40G para 60G. Rodei o lvextend e deu "Insufficient free space".',
      quem: 'Marina, plantão da noite',
      etapas: [
        {
          pergunta: 'O lvextend tira espaço do VG. Onde conferir quanto o VG tem livre?',
          opcoes: [
            { cmd: 'sudo vgs', saida: '  VG #PV #LV Attr   VSize  VFree\n  rl   1   2 wz--n- 38.50g    0 ', nota: 'O VG continua com 38,5G e nada livre. O espaço novo não chegou até ele.', certa: true },
            { cmd: 'df -h /', saida: '/dev/mapper/rl-root   35G   33G  2.0G  95% /', nota: 'O df está no topo da pilha. Ele só muda depois que tudo abaixo crescer.' },
            { cmd: 'sudo lvextend -r -l +100%FREE rl/root', saida: '  New size (8832 extents) matches existing size (8832 extents).', nota: 'Rodar de novo não adianta: o VG não tem nada livre para dar.' },
          ],
        },
        {
          pergunta: 'O VG não cresceu. Qual camada parou?',
          opcoes: [
            { cmd: 'lsblk /dev/sda', saida: 'NAME        SIZE TYPE\nsda          60G disk\n├─sda1      600M part\n├─sda2        1G part\n└─sda3     38.4G part\n  ├─rl-root  34.5G lvm\n  └─rl-swap     4G lvm', nota: 'O disco já tem 60G, mas a partição sda3 continua com 38,4G. O espaço novo está solto no fim do disco.', certa: true },
            { cmd: 'free -h', saida: '               total        used\nMem:            15Gi       9.1Gi', nota: 'Memória não tem relação com espaço em disco.' },
          ],
        },
        {
          pergunta: 'A partição não cresceu. O que faz o espaço subir até o VG?',
          opcoes: [
            { cmd: 'sudo growpart /dev/sda 3 && sudo pvresize /dev/sda3', saida: 'CHANGED: partition=3 start=3328000 old: size=80525312 end=83853312 new: size=122501087 end=125829087\n  Physical volume "/dev/sda3" changed\n  1 physical volume(s) resized or updated / 0 physical volume(s) not resized', nota: 'A partição ocupou o resto do disco e o PV foi avisado. Agora o VG tem 20G livres.', certa: true },
            { cmd: 'sudo vgextend rl /dev/sda', saida: '  Physical volume \'/dev/sda\' is already in volume group \'rl\'\n  Unable to add physical volume \'/dev/sda\' to volume group \'rl\'', nota: 'vgextend é para colocar um disco novo no VG. Aqui o disco é o mesmo, só cresceu.' },
          ],
        },
      ],
      causa: 'O disco cresceu, mas o espaço novo ficou depois da partição sda3. Sem growpart e pvresize, ele não chega ao VG, e o lvextend não tem o que dar.',
      solucao: ['sudo growpart /dev/sda 3', 'sudo pvresize /dev/sda3', 'sudo vgs   # agora com VFree', 'sudo lvextend -r -l +100%FREE rl/root', 'df -h /'],
    },
  ],
  cola: [
    ['sudo pvs · sudo vgs · sudo lvs', 'resumo de PVs, VGs e LVs'],
    ['sudo pvcreate /dev/sdb', 'transformar um disco em PV'],
    ['sudo vgcreate dados /dev/sdb', 'criar um VG'],
    ['sudo vgextend dados /dev/sdc', 'colocar mais um disco no VG'],
    ['sudo lvcreate -L 20G -n banco dados', 'criar um LV de 20G'],
    ['sudo lvextend -r -L +5G dados/banco', 'crescer o LV e o sistema de arquivos juntos'],
    ['sudo lvextend -r -l +100%FREE dados/banco', 'dar todo o espaço livre do VG ao LV'],
    ['sudo pvresize /dev/sda3', 'avisar o LVM que a partição cresceu'],
  ],
  quiz: [
    { texto: 'No LVM, um LV é tirado de onde?', opcoes: ['Direto do disco', 'De um VG, que junta um ou mais PVs', 'Do /etc/fstab', 'De uma partição EFI'], certa: 1, explica: 'Discos ou partições viram PVs, os PVs formam um VG e o VG é fatiado em LVs.' },
    { texto: 'O vgs mostra VFree 0, mas o lsblk mostra o disco com 20G a mais. O que falta?', opcoes: ['lvextend', 'growpart e pvresize', 'mkfs', 'reiniciar'], certa: 1, explica: 'O espaço está no disco, mas não na partição nem no PV. growpart estica a partição e pvresize passa o espaço para o VG.' },
    { texto: 'Chegou um disco novo, o sdc. Como colocar o espaço dele no LV root?', opcoes: ['pvcreate, vgextend e lvextend', 'mkfs.xfs /dev/sdc e mount', 'growpart /dev/sdc', 'pvresize /dev/sdc'], certa: 0, explica: 'O disco vira PV, entra no VG e o LV cresce com o espaço novo. É a grande vantagem do LVM: a raiz pode ocupar dois discos.' },
    { texto: 'Para que serve o -r no lvextend -r?', opcoes: ['Repetir o comando', 'Crescer também o sistema de arquivos', 'Reiniciar o serviço', 'Usar o espaço restante'], certa: 1, explica: 'Sem o -r, o LV cresce mas o sistema de arquivos não, e o df continua igual. Com ele, o lvextend chama resize2fs ou xfs_growfs por você.' },
  ],
}
