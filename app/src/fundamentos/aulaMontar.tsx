import { Camadas, Classificar, LabComandos, Ordenar } from './Interativos'
import type { Aula } from './tipos'

// ---------- o disco novo, passo a passo ----------

interface DiscoNovo {
  tabela: boolean
  part: boolean
  fs: boolean
  dir: boolean
  montado: boolean
  fstabOk: boolean
  fstabErrado: boolean
  emergencia: boolean
  reinicios: number
}
const NOVO: DiscoNovo = { tabela: false, part: false, fs: false, dir: false, montado: false, fstabOk: false, fstabErrado: false, emergencia: false, reinicios: 0 }
const UUID = '5d2c8e10-4b7a-4c1e-9f0d-2a6b8c3e7f41'

function rodarMontar(cmd: string, s: DiscoNovo): { saida: string; nota: string; estado: DiscoNovo } {
  const c = cmd.replace(/^sudo\s+/, '').trim()
  const fica = (saida: string, nota: string) => ({ saida, nota, estado: s })
  if (s.emergencia && !/sed\s+-i/.test(c) && !/reboot/.test(c))
    return fica('Give root password for maintenance\n(or press Control-D to continue):', 'O servidor está em modo de emergência por causa do fstab. Corrija a linha errada e reinicie.')

  if (/^lsblk/.test(c))
    return fica(`NAME   SIZE TYPE MOUNTPOINTS\nsda     40G disk\n├─sda1 512M part /boot/efi\n├─sda2   1G part /boot\n└─sda3 38.5G part /\nsdb     50G disk${s.part ? `\n└─sdb1   50G part ${s.montado ? '/dados' : ''}` : ''}`, s.part ? 'O sdb1 existe. A coluna MOUNTPOINTS diz se ele está montado.' : 'O disco sdb chegou, cru: nenhuma partição embaixo dele.')

  if (/parted\s+-s\s+\/dev\/sdb\s+mklabel\s+gpt/.test(c)) {
    if (s.montado) return fica('Error: Partition(s) 1 on /dev/sdb have been written, but we have been unable to inform the kernel of the change, probably because it/they are in use.', 'O disco está montado e em uso. Ainda bem: recriar a tabela agora apagaria tudo.')
    if (s.part) return { saida: '', nota: 'Com -s o parted não pergunta nada: a tabela foi recriada e a partição que existia sumiu, com o sistema de arquivos dentro. Num disco com dados, isso seria a perda de tudo. Confira sempre o disco no lsblk antes.', estado: { ...s, tabela: true, part: false, fs: false } }
    return { saida: '', nota: 'O disco agora tem uma tabela de partições GPT, ainda vazia.', estado: { ...s, tabela: true } }
  }
  if (/parted\s+-s\s+\/dev\/sdb\s+mkpart/.test(c)) {
    if (!s.tabela) return fica('Error: /dev/sdb: unrecognised disk label', 'Sem tabela de partições, não há onde criar uma partição. Primeiro o mklabel.')
    if (s.part) return fica('Warning: You requested a partition from 0.00B to 53.7GB.\nThe closest location we can manage is 53.7GB to 53.7GB.', 'Já existe uma partição ocupando o disco inteiro.')
    return { saida: '', nota: 'Criada a partição sdb1, do começo ao fim do disco. O 0% faz o parted alinhar o início corretamente.', estado: { ...s, part: true } }
  }
  if (/mkfs\.(ext4|xfs)/.test(c)) {
    if (!s.part) return fica('mke2fs 1.47.0 (5-Feb-2023)\nThe file /dev/sdb1 does not exist and no size was specified.', 'O sdb1 ainda não existe. Crie a tabela e a partição antes.')
    if (s.montado) return fica('/dev/sdb1 contains a ext4 file system labelled \'dados\'\nmke2fs: /dev/sdb1 is mounted; will not make a filesystem here!', 'O mkfs se recusa a formatar algo montado. Formatar apaga tudo o que está dentro.')
    return { saida: `mke2fs 1.47.0 (5-Feb-2023)\nCreating filesystem with 13106688 4k blocks and 3276800 inodes\nFilesystem UUID: ${UUID}\nWriting superblocks and filesystem accounting information: done`, nota: 'O sdb1 agora tem um ext4, com o rótulo "dados". Repare no UUID: é ele que vai no fstab.', estado: { ...s, fs: true } }
  }
  if (/mkdir\s+(-p\s+)?\/dados/.test(c)) return { saida: '', nota: 'A pasta /dados existe, ainda no disco da raiz. Ela vai servir de "porta" para o disco novo.', estado: { ...s, dir: true } }
  if (/^mount\s+\/dev\/sdb1\s+\/dados/.test(c)) {
    if (!s.dir) return fica('mount: /dados: mount point does not exist.', 'Falta criar a pasta onde montar.')
    if (!s.part) return fica('mount: /dados: special device /dev/sdb1 does not exist.', 'O sdb1 ainda não existe.')
    if (!s.fs) return fica('mount: /dados: wrong fs type, bad option, bad superblock on /dev/sdb1, missing codepage or helper program, or other error.', 'A partição existe, mas está vazia: sem sistema de arquivos, não há o que montar.')
    if (s.montado) return fica('mount: /dados: /dev/sdb1 already mounted on /dados.', 'Já está montado.')
    return { saida: '', nota: 'Montado! Mas só até o próximo reboot: nada disso foi gravado no fstab.', estado: { ...s, montado: true } }
  }
  if (/tee\s+-a\s+\/etc\/fstab/.test(c) && /UUID/.test(c)) {
    if (!s.fs) return { saida: 'UUID= /dados ext4 defaults,nofail 0 2', nota: 'O blkid não achou UUID nenhum, porque o sdb1 ainda não tem sistema de arquivos. A linha entrou quebrada.', estado: { ...s, fstabErrado: true } }
    return { saida: `UUID=${UUID} /dados ext4 defaults,nofail 0 2`, nota: 'Linha gravada pelo UUID, com nofail: se um dia o disco sumir, o boot segue em vez de travar. Antes de confiar, teste com mount -a.', estado: { ...s, fstabOk: true } }
  }
  if (/tee\s+-a\s+\/etc\/fstab/.test(c) && /sdc1/.test(c)) return { saida: '/dev/sdc1 /dados ext4 defaults 0 2', nota: 'Gravada uma linha para /dev/sdc1, que não existe, e sem nofail. Ninguém testou...', estado: { ...s, fstabErrado: true } }
  if (/sed\s+-i/.test(c)) return { saida: '', nota: 'A linha errada saiu do fstab.', estado: { ...s, fstabErrado: false, emergencia: false } }
  if (/^mount\s+-a/.test(c)) {
    if (s.fstabErrado) return fica('mount: /dados: special device /dev/sdc1 does not exist.', 'O mount -a pegou o erro agora, com o servidor de pé. Se fosse no boot, seria modo de emergência. Corrija a linha antes de reiniciar.')
    if (s.fstabOk && !s.dir) return fica('mount: /dados: mount point does not exist.', 'A linha está certa, mas falta a pasta.')
    if (s.fstabOk) return { saida: '', nota: 'Sem erro: a linha do fstab funciona. O próximo boot vai montar o disco sozinho.', estado: { ...s, montado: true } }
    return fica('', 'Nada a montar: o fstab não fala do /dados.')
  }
  if (/reboot/.test(c)) {
    const n = s.reinicios + 1
    if (s.fstabErrado) return { saida: '[ TIME ] Timed out waiting for device dev-sdc1.device.\n[DEPEND] Dependency failed for dados.mount - /dados.\nYou are in emergency mode. After logging in, type "journalctl -xb" to view system logs.', nota: 'O servidor não voltou: a linha errada do fstab, sem nofail, parou o boot. Corrija pelo console.', estado: { ...s, emergencia: true, montado: false, reinicios: n } }
    const monta = s.fstabOk && s.fs && s.dir
    return { saida: 'Connection to db-02 closed by remote host.\n(um minuto depois)\nLast login: …', nota: monta ? 'Voltou, e o /dados montou sozinho pelo fstab.' : s.montado ? 'Voltou, mas o /dados não está mais montado: a montagem manual não sobrevive ao reboot. Faltou o fstab.' : 'Voltou.', estado: { ...s, montado: Boolean(monta), emergencia: false, reinicios: n } }
  }
  if (/^df/.test(c)) return fica(s.montado ? 'Filesystem      Size  Used Avail Use% Mounted on\n/dev/sdb1        49G   24K   47G   1% /dados' : 'Filesystem      Size  Used Avail Use% Mounted on\n/dev/sda3        38G   21G   16G  57% /', s.montado ? 'O /dados está no disco novo.' : 'O df mostra o disco da raiz: /dados ainda é uma pasta comum, e o que for gravado ali enche a raiz.')
  if (/^blkid/.test(c)) return fica(s.fs ? `/dev/sdb1: LABEL="dados" UUID="${UUID}" TYPE="ext4" PARTLABEL="dados"` : s.part ? '/dev/sdb1: PARTLABEL="dados"' : '', '')
  if (/^cat\s+\/etc\/fstab/.test(c)) return fica(`/dev/mapper/vg0-root  /      ext4  errors=remount-ro  0 1\nUUID=a81f…c2d0        /boot  ext4  defaults           0 2${s.fstabOk ? `\nUUID=${UUID} /dados ext4 defaults,nofail 0 2` : ''}${s.fstabErrado ? '\n/dev/sdc1 /dados ext4 defaults 0 2' : ''}`, '')
  return fica('', '')
}

const ACOES_MONTAR = [
  { rotulo: 'lsblk', cmd: 'lsblk' },
  { rotulo: 'sudo parted -s /dev/sdb mklabel gpt', cmd: 'sudo parted -s /dev/sdb mklabel gpt' },
  { rotulo: 'sudo parted -s /dev/sdb mkpart dados 0% 100%', cmd: 'sudo parted -s /dev/sdb mkpart dados 0% 100%' },
  { rotulo: 'sudo mkfs.ext4 -L dados /dev/sdb1', cmd: 'sudo mkfs.ext4 -L dados /dev/sdb1' },
  { rotulo: 'sudo mkdir -p /dados', cmd: 'sudo mkdir -p /dados' },
  { rotulo: 'sudo mount /dev/sdb1 /dados', cmd: 'sudo mount /dev/sdb1 /dados' },
  { rotulo: 'linha no fstab pelo UUID, com nofail', cmd: 'echo "UUID=$(sudo blkid -s UUID -o value /dev/sdb1) /dados ext4 defaults,nofail 0 2" | sudo tee -a /etc/fstab' },
  { rotulo: 'linha no fstab com /dev/sdc1 (errada)', cmd: 'echo "/dev/sdc1 /dados ext4 defaults 0 2" | sudo tee -a /etc/fstab' },
  { rotulo: 'sudo mount -a', cmd: 'sudo mount -a' },
  { rotulo: 'sudo reboot', cmd: 'sudo reboot' },
  { rotulo: "sudo sed -i '/sdc1/d' /etc/fstab", cmd: "sudo sed -i '/sdc1/d' /etc/fstab" },
  { rotulo: 'df -h /dados', cmd: 'df -h /dados' },
]

function visualMontar(s: DiscoNovo) {
  return (
    <>
      <div className="rotulo">o disco sdb · 50G</div>
      <Camadas
        itens={[
          { nome: 'tabela de partições', valor: s.tabela ? 'GPT' : 'nenhuma', ok: s.tabela },
          { nome: 'partição', valor: s.part ? '/dev/sdb1' : '—', ok: s.part },
          { nome: 'sistema de arquivos', valor: s.fs ? 'ext4 · dados' : '—', ok: s.fs },
          { nome: 'pasta de montagem', valor: s.dir ? '/dados' : '—', ok: s.dir },
          { nome: 'montado agora', valor: s.montado ? 'sim' : 'não', ok: s.montado },
          { nome: 'no /etc/fstab', valor: s.fstabErrado ? 'linha errada!' : s.fstabOk ? 'UUID, nofail' : 'não', ok: s.fstabOk && !s.fstabErrado, alerta: s.fstabErrado },
          { nome: 'servidor', valor: s.emergencia ? 'modo de emergência' : s.reinicios ? `de pé · reiniciado ${s.reinicios}x` : 'de pé', ok: !s.emergencia, alerta: s.emergencia },
        ]}
      />
    </>
  )
}

// ---------- terminal ----------

const pratica: Aula['pratica'] = {
  abertura: 'O db-02 ganhou um disco de 50G, o sdb. Deixe-o montado em /dados, de um jeito que sobreviva ao reboot.',
  prompt: 'marina@db-02:~$ ',
  tarefas: [
    { texto: 'Confirme que o disco chegou', comando: 'lsblk', combina: /^lsblk/ },
    { texto: 'Crie a tabela GPT', comando: 'sudo parted -s /dev/sdb mklabel gpt', combina: /mklabel\s+gpt/ },
    { texto: 'Crie a partição', comando: 'sudo parted -s /dev/sdb mkpart dados 0% 100%', combina: /mkpart/ },
    { texto: 'Crie o sistema de arquivos', comando: 'sudo mkfs.ext4 -L dados /dev/sdb1', combina: /mkfs\.(ext4|xfs)/ },
    { texto: 'Crie a pasta e monte', comando: 'sudo mkdir -p /dados', combina: /mkdir/ },
    { texto: 'Grave no fstab pelo UUID', comando: 'echo "UUID=$(sudo blkid -s UUID -o value /dev/sdb1) /dados ext4 defaults,nofail 0 2" | sudo tee -a /etc/fstab', combina: /tee\s+-a\s+\/etc\/fstab/ },
    { texto: 'Teste o fstab', comando: 'sudo mount -a', combina: /mount\s+-a/ },
    { texto: 'Confira', comando: 'df -h /dados', combina: /^df/ },
  ],
  executar(linha, estado) {
    const s = (estado.s as DiscoNovo | undefined) ?? NOVO
    const r = rodarMontar(linha, s)
    estado.s = r.estado
    if (!r.saida && !r.nota) return { saida: `${linha.split(' ')[0]}: este terminal de prática só conhece os comandos da aula. Tente uma das tarefas ao lado.` }
    return { saida: r.saida || '(sem saída: no Linux, silêncio quase sempre quer dizer que deu certo)' }
  },
}

export const aulaMontar: Aula = {
  id: 'montar',
  numero: 8,
  titulo: 'Criar, formatar e montar',
  resumo: 'Um disco novo chegou: do zero até ele aparecer numa pasta, inclusive depois de reiniciar.',
  aprende: ['parted: tabela e partição', 'mkfs e a escolha do sistema de arquivos', 'mount, umount e o fstab', 'swap em arquivo', '"target is busy"'],
  minutos: 12,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M12 9v6M9 12h6" /></svg>
  ),
  antes: ['disco'],
  secoes: [
    {
      id: 'lab', titulo: 'Um disco novo, do zero',
      conteudo: (
        <>
          <p>É uma das tarefas mais comuns de quem cuida de servidor, e tem uma ordem certa: <b>tabela → partição → sistema de arquivos → pasta → montar → fstab → testar</b>. Faça o chamado no laboratório. Experimente também a ordem errada, a linha errada no fstab e o reboot: cada erro aparece como apareceria de verdade.</p>
          <LabComandos
            acoes={ACOES_MONTAR}
            inicial={NOVO}
            rodar={rodarMontar}
            visual={visualMontar}
            chamado={<><span className="pilula p-ambar">#2231 · P3</span><span><b>db-02:</b> "o disco de 50G para os relatórios já foi entregue, pode deixar em /dados?"</span></>}
            dica="Depois de tudo certo, use o reboot para provar que o /dados volta sozinho."
          />
          <p className="vis-nota alerta">O parted com -s e o mkfs não pedem confirmação. Antes de qualquer um dos dois, confira no lsblk que o disco é o certo: sdb vazio, sem nada montado.</p>
        </>
      ),
    },
    {
      id: 'escolher', titulo: 'Qual sistema de arquivos?',
      conteudo: (
        <>
          <p>Na dúvida, siga o padrão da distro: ext4 no Debian e no Ubuntu, xfs no Rocky. Mas há casos em que a escolha importa. Para cada situação, escolha o formato:</p>
          <Classificar
            instrucao="Que sistema de arquivos você usaria?"
            grupos={[
              { id: 'ext4', nome: 'ext4', cor: '#E0457B' },
              { id: 'xfs', nome: 'xfs', cor: '#3FB97F' },
              { id: 'vfat', nome: 'vfat', cor: '#7DA3C8' },
              { id: 'swap', nome: 'swap', cor: '#F2C14E' },
            ]}
            itens={[
              { texto: 'A raiz de um servidor Rocky 9', grupo: 'xfs', explica: 'É o padrão da família Red Hat, e o instalador já faz assim.' },
              { texto: 'Um volume que talvez precise encolher no futuro', grupo: 'ext4', explica: 'O ext4 encolhe (desmontado). O xfs só cresce.' },
              { texto: 'A partição EFI, de onde o firmware carrega o boot', grupo: 'vfat', explica: 'O UEFI exige FAT32. É a única partição em vfat de um servidor.' },
              { texto: 'Espaço extra para quando a memória apertar', grupo: 'swap', explica: 'A swap não guarda arquivos: é uma extensão da memória.' },
              { texto: 'Um disco de 10T para arquivos de vídeo grandes', grupo: 'xfs', explica: 'O xfs foi feito para arquivos e discos grandes, com muita escrita em paralelo.' },
              { texto: 'Um disco de dados num servidor Debian', grupo: 'ext4', explica: 'O padrão da família Debian. Simples, robusto e conhecido por todas as ferramentas.' },
            ]}
          />
        </>
      ),
    },
    {
      id: 'swap', titulo: 'Swap em arquivo',
      conteudo: (
        <>
          <p>Swap é um espaço em disco que o kernel usa quando a memória aperta. Hoje é comum usar um <b>arquivo</b> de swap em vez de uma partição: dá para criar, aumentar e remover sem mexer em partições. Monte a sequência:</p>
          <Ordenar
            instrucao="A ordem para criar uma swap de 2G em arquivo."
            itens={[
              { id: 'fallocate', texto: 'sudo fallocate -l 2G /swapfile', explica: 'reserva 2G no disco' },
              { id: 'chmod', texto: 'sudo chmod 600 /swapfile', explica: 'só o root lê: a swap pode conter senhas que estavam na memória' },
              { id: 'mkswap', texto: 'sudo mkswap /swapfile', explica: 'formata como swap' },
              { id: 'swapon', texto: 'sudo swapon /swapfile', explica: 'começa a usar agora' },
              { id: 'fstab', texto: "echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab", explica: 'continua ativa depois do reboot' },
            ]}
          />
          <p className="vis-nota">Confira com <code>swapon --show</code> e <code>free -h</code>. Swap não substitui memória: se ela fica cheia o tempo todo, o servidor precisa de mais RAM.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Sistema de arquivos padrão', 'ext4', 'xfs'],
    ['Criar um xfs', 'sudo apt install xfsprogs, depois mkfs.xfs', 'mkfs.xfs (já vem instalado)'],
    ['Checar e reparar', 'sudo e2fsck -f /dev/sdb1 (desmontado)', 'sudo xfs_repair /dev/sdb1 (desmontado)'],
    ['Último campo do fstab (fsck no boot)', '2 para discos de dados ext4', '0 para xfs (ele se verifica sozinho)'],
    ['Particionar', 'parted ou fdisk', 'parted ou fdisk'],
  ],
  investigacoes: [
    {
      titulo: 'umount: target is busy',
      sintoma: 'Preciso trocar o disco do /dados hoje à noite, mas o umount só responde "target is busy".',
      quem: 'Bruno, infraestrutura',
      etapas: [
        {
          pergunta: 'O que está usando o /dados?',
          opcoes: [
            { cmd: 'sudo fuser -vm /dados', saida: '                     USER        PID ACCESS COMMAND\n/dados:              root     kernel mount /dados\n                     marina     2231 ..c.. bash\n                     backup     2290 F.... rsync', nota: 'Dois culpados: um bash da marina com o diretório atual dentro de /dados (c) e um rsync com arquivo aberto (F).', certa: true },
            { cmd: 'sudo umount -f /dados', saida: 'umount: /dados: target is busy.', nota: 'O -f é para compartilhamento de rede travado. Num disco local, não força nada.' },
            { cmd: 'sudo reboot', saida: '', nota: 'Resolveria, à força, derrubando todo o resto do servidor. Primeiro descubra quem está usando.' },
          ],
        },
        {
          pergunta: 'Um terminal parado e um backup rodando. O que fazer?',
          opcoes: [
            { cmd: 'sudo kill -9 2231 2290', saida: '', nota: 'Funciona, mas mata o trabalho dos outros sem aviso, e o rsync pode deixar o backup pela metade.' },
            { cmd: 'avisar a marina e parar o backup: sudo systemctl stop backup.service', saida: 'marina: saí do /dados!\n(o backup.service parou)', nota: 'O jeito educado e seguro: o bash saiu da pasta e o backup parou de forma limpa.', certa: true },
            { cmd: 'sudo umount -l /dados', saida: '', nota: 'O "lazy" tira o /dados da árvore, mas o disco continua em uso por baixo. Arrancar o disco agora corromperia os dados.' },
          ],
        },
        {
          pergunta: 'Ninguém mais usa o /dados. E agora?',
          opcoes: [
            { cmd: 'sudo umount /dados && lsblk /dev/sdb', saida: 'NAME   SIZE TYPE MOUNTPOINTS\nsdb     50G disk\n└─sdb1   50G part', nota: 'Desmontado: a coluna MOUNTPOINTS ficou vazia. O disco pode ser trocado.', certa: true },
          ],
        },
      ],
      causa: 'Um disco só desmonta quando nenhum processo usa algo dentro dele, nem como diretório atual. O fuser (ou o lsof) mostra quem é.',
      solucao: ['sudo fuser -vm /dados   # ou: sudo lsof +f -- /dados', 'avisar quem está usando e parar os serviços envolvidos', 'sudo umount /dados', 'lsblk para confirmar'],
    },
  ],
  cola: [
    ['sudo parted -s /dev/sdb mklabel gpt', 'criar tabela GPT (apaga o que houver)'],
    ['sudo parted -s /dev/sdb mkpart dados 0% 100%', 'uma partição do disco inteiro'],
    ['sudo mkfs.ext4 -L dados /dev/sdb1', 'criar um ext4 com rótulo'],
    ['sudo mkfs.xfs /dev/sdb1', 'criar um xfs'],
    ['sudo blkid -s UUID -o value /dev/sdb1', 'só o UUID, para o fstab'],
    ['UUID=… /dados ext4 defaults,nofail 0 2', 'modelo de linha do fstab'],
    ['sudo mount -a', 'montar e testar o fstab'],
    ['sudo fuser -vm /dados', 'quem está usando um ponto de montagem'],
    ['swapon --show · free -h', 'conferir a swap'],
  ],
  quiz: [
    { texto: 'Você montou o disco com mount e tudo funcionou. Depois do reboot, o /dados está vazio. Por quê?', opcoes: ['O disco queimou', 'Faltou a linha no /etc/fstab', 'O mkfs não terminou', 'Faltou o chmod'], certa: 1, explica: 'O mount vale até o próximo boot. Quem monta sozinho no boot é o fstab.' },
    { texto: 'O mount responde "wrong fs type, bad option, bad superblock". O que é mais provável num disco novo?', opcoes: ['Falta o sistema de arquivos (mkfs)', 'Falta a pasta', 'O disco está cheio', 'Falta o fstab'], certa: 0, explica: 'A partição existe, mas está vazia. Se faltasse a pasta, o erro seria "mount point does not exist".' },
    { texto: 'Por que usar nofail no fstab de um disco de dados?', opcoes: ['Deixa o disco mais rápido', 'Se o disco sumir, o boot segue em vez de cair em modo de emergência', 'Evita erros de escrita', 'É obrigatório para ext4'], certa: 1, explica: 'Sem nofail, um disco ausente trava o boot. Para discos que não são essenciais ao sistema, nofail evita que o servidor fique sem acesso.' },
    { texto: 'O umount diz "target is busy". Qual o primeiro comando?', opcoes: ['sudo umount -f', 'sudo fuser -vm /dados', 'sudo reboot', 'sudo mkfs'], certa: 1, explica: 'Descubra quem está usando antes de forçar qualquer coisa.' },
  ],
}
