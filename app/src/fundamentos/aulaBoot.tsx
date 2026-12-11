import { useEffect, useRef, useState } from 'react'
import { Ordenar } from './Interativos'
import type { Aula } from './tipos'

interface Estagio {
  id: string
  nome: string
  curto: string
  faz: string
  onde: string[]
  comandos: [string, string][]
  tela: string[]
  quebra: { sintoma: string; tela: string[]; causa: string }
}

const ESTAGIOS: Estagio[] = [
  {
    id: 'firmware', nome: 'Firmware', curto: 'BIOS ou UEFI',
    faz: 'É o programa gravado na placa-mãe (ou no hypervisor, numa VM). Faz o POST, o autoteste de memória, CPU e discos, e procura um dispositivo de boot na ordem configurada. No UEFI, ele lê a partição EFI, uma pequena partição FAT32, e executa o carregador que está lá.',
    onde: ['/boot/efi, a partição EFI montada', 'NVRAM da placa: a ordem de boot'],
    comandos: [['efibootmgr -v', 'lista as entradas de boot do UEFI'], ['ls /boot/efi/EFI', 'mostra os carregadores instalados']],
    tela: ['UEFI firmware v2.70', 'POST ........................ ok', 'Memory test: 8192 MB ........ ok', 'Detecting drives:', '  disk0  QEMU HARDDISK  40.0 GiB', 'Boot order: disk0, network', 'Booting \\EFI\\debian\\shimx64.efi'],
    quebra: { sintoma: 'Nenhum dispositivo de boot', tela: ['Boot order: disk0, network', 'disk0: no bootable partition found', 'PXE: no DHCP offer', '', 'No bootable device.', 'Insert boot disk and press any key_'], causa: 'Disco que sumiu, partição EFI apagada ou ordem de boot apontando para o lugar errado.' },
  },
  {
    id: 'grub', nome: 'Carregador', curto: 'GRUB',
    faz: 'O GRUB mostra o menu (às vezes por um segundo só), deixa escolher qual kernel iniciar e passa parâmetros para ele, como em qual disco está a raiz. Depois carrega na memória o kernel e o initramfs, que ficam em /boot.',
    onde: ['/boot/grub/grub.cfg (gerado: não edite à mão)', '/etc/default/grub (é aqui que se muda)'],
    comandos: [['cat /proc/cmdline', 'parâmetros que o GRUB passou ao kernel'], ['sudo update-grub', 'regera o grub.cfg no Debian e Ubuntu'], ['sudo grub2-mkconfig -o /boot/grub2/grub.cfg', 'o mesmo no Rocky']],
    tela: [],
    quebra: { sintoma: 'grub rescue', tela: ['error: no such partition.', 'Entering rescue mode...', 'grub rescue> _'], causa: 'O GRUB não achou a partição /boot: disco trocado de ordem, partição apagada ou UUID que mudou.' },
  },
  {
    id: 'kernel', nome: 'Kernel', curto: 'o Linux sobe',
    faz: 'O kernel se descompacta na memória, detecta CPU, memória e dispositivos e carrega os drivers. Ainda não consegue ler o disco de verdade: para isso usa o initramfs, que veio junto.',
    onde: ['/boot/vmlinuz-6.1.0-28-amd64, o kernel', '/lib/modules/6.1.0-28-amd64, os drivers'],
    comandos: [['uname -r', 'versão do kernel em uso'], ['dmesg | less', 'as mensagens do kernel desde o boot']],
    tela: ['[    0.000000] Linux version 6.1.0-28-amd64 (debian-kernel@lists.debian.org)', '[    0.000000] Command line: BOOT_IMAGE=/vmlinuz-6.1.0-28-amd64 root=/dev/mapper/vg0-root ro quiet', '[    0.004120] BIOS-provided physical RAM map:', '[    0.212391] Memory: 8045528K/8388088K available', '[    0.401552] smpboot: Allowing 2 CPUs', '[    1.203117] sd 0:0:0:0: [sda] 83886080 512-byte logical blocks: (42.9 GB/40.0 GiB)', '[    1.209850]  sda: sda1 sda2 sda3'],
    quebra: { sintoma: 'Kernel panic', tela: ['[    1.874203] VFS: Cannot open root device "mapper/vg0-root"', '[    1.874301] Please append a correct "root=" boot option', '[    1.874510] Kernel panic - not syncing: VFS: Unable to mount root fs', '[    1.874622] ---[ end Kernel panic ]---'], causa: 'O kernel não conseguiu montar a raiz: parâmetro root= errado, driver de disco faltando ou initramfs quebrado. Dá para escolher o kernel anterior no menu do GRUB.' },
  },
  {
    id: 'initramfs', nome: 'initramfs', curto: 'acha a raiz',
    faz: 'Um mini sistema que roda só na memória. Tem os drivers e ferramentas para encontrar o disco real, inclusive se ele usa LVM, RAID ou criptografia. Ativa o LVM, monta a raiz "/" e passa o controle para o sistema de verdade.',
    onde: ['/boot/initrd.img-6.1.0-28-amd64 (Debian)', '/boot/initramfs-5.14.0-427.el9.x86_64.img (Rocky)'],
    comandos: [['lsinitramfs /boot/initrd.img-$(uname -r) | less', 'o que tem dentro dele, no Debian'], ['sudo update-initramfs -u', 'regera no Debian'], ['sudo dracut -f', 'regera no Rocky']],
    tela: ['Loading initial ramdisk ...', 'Begin: Loading essential drivers ... done.', 'Begin: Running /scripts/local-top ...', '  2 logical volume(s) in volume group "vg0" now active', 'done.', 'Begin: Mounting root file system ...', '/dev/mapper/vg0-root: clean, 61204/1966080 files, 2871310/7864320 blocks', 'done.'],
    quebra: { sintoma: 'Desiste de esperar a raiz', tela: ['Begin: Waiting for root file system ...', 'Gave up waiting for root file system device.', 'ALERT!  /dev/mapper/vg0-root does not exist.', 'Dropping to a shell!', '', '(initramfs) _'], causa: 'O volume da raiz não apareceu: LVM que não ativou, disco que mudou de nome ou driver ausente no initramfs.' },
  },
  {
    id: 'systemd', nome: 'systemd', curto: 'PID 1',
    faz: 'O primeiro processo do sistema: tem o número 1 e é pai de todos os outros. Lê as units, monta o que está no /etc/fstab e sobe os serviços em paralelo até chegar ao alvo: multi-user.target num servidor, graphical.target num desktop.',
    onde: ['/etc/fstab, o que montar no boot', '/etc/systemd/system, as units do administrador', '/lib/systemd/system, as units dos pacotes'],
    comandos: [['systemd-analyze', 'quanto tempo levou cada fase do boot'], ['systemd-analyze blame', 'os serviços mais lentos'], ['systemctl --failed', 'o que falhou ao subir'], ['journalctl -b', 'todo o log deste boot']],
    tela: ['[  OK  ] Finished systemd-fsck-root.service - File System Check on Root Device.', '[  OK  ] Mounted boot.mount - /boot.', '[  OK  ] Mounted boot-efi.mount - /boot/efi.', '[  OK  ] Mounted home.mount - /home.', '[  OK  ] Reached target local-fs.target - Local File Systems.', '[  OK  ] Started cron.service - Regular background program processing daemon.', '[  OK  ] Started ssh.service - OpenBSD Secure Shell server.', '[  OK  ] Reached target multi-user.target - Multi-User System.'],
    quebra: { sintoma: 'Modo de emergência', tela: ['[ TIME ] Timed out waiting for device dev-disk-by\\x2duuid-9c1e.device.', '[DEPEND] Dependency failed for home.mount - /home.', '[DEPEND] Dependency failed for local-fs.target.', 'You are in emergency mode. After logging in, type "journalctl -xb" to view', 'system logs, "systemctl reboot" to reboot.', 'Give root password for maintenance', '(or press Control-D to continue): _'], causa: 'Quase sempre uma linha errada no /etc/fstab: um UUID que não existe mais ou um disco que foi removido. É um chamado clássico, e você vai ver de novo na aula de partições.' },
  },
  {
    id: 'login', nome: 'Login', curto: 'pronto',
    faz: 'Os serviços estão no ar. No console aparece o pedido de login (getty) e o sshd já aceita conexões pela rede: é por aqui que você entra no dia a dia.',
    onde: ['/etc/ssh/sshd_config, a configuração do SSH', '/var/log/auth.log (Debian) ou /var/log/secure (Rocky), os logins'],
    comandos: [['systemctl status ssh', 'se o SSH está rodando (sshd no Rocky)'], ['last -n 5', 'os últimos logins'], ['uptime', 'há quanto tempo a máquina está ligada']],
    tela: ['', 'Debian GNU/Linux 12 garagem-01 tty1', '', 'garagem-01 login: _'],
    quebra: { sintoma: 'Sobe, mas ninguém entra', tela: ['', 'Debian GNU/Linux 12 garagem-01 tty1', '', 'garagem-01 login: _', '', '(de fora: ssh: connect to host 192.168.0.10 port 22: Connection refused)'], causa: 'A máquina ligou, mas o sshd não subiu ou o firewall bloqueia a 22. Só dá para entrar pelo console.' },
  },
]

function MenuGrub({ aoEscolher }: { aoEscolher: (recuperacao: boolean) => void }) {
  const [i, setI] = useState(0)
  const opcoes = ['Debian GNU/Linux', 'Advanced options for Debian GNU/Linux', '  Debian GNU/Linux, with Linux 6.1.0-28-amd64 (recovery mode)', '  Debian GNU/Linux, with Linux 6.1.0-27-amd64']
  return (
    <div className="grub" tabIndex={0} onKeyDown={(e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setI((i + 1) % opcoes.length) }
      if (e.key === 'ArrowUp') { e.preventDefault(); setI((i - 1 + opcoes.length) % opcoes.length) }
      if (e.key === 'Enter') aoEscolher(i === 2)
    }}>
      <div className="grub-titulo">GNU GRUB  version 2.06-13</div>
      <div className="grub-caixa">
        {opcoes.map((o, k) => (
          <div key={k} className={k === i ? 'sel' : ''} onMouseEnter={() => setI(k)} onClick={() => aoEscolher(k === 2)}>{k === i ? '*' : ' '}{o}</div>
        ))}
      </div>
      <div className="grub-rodape">Use ↑ e ↓ para escolher e Enter para iniciar. Clique também funciona.</div>
    </div>
  )
}

function Boot() {
  const [atual, setAtual] = useState(-1)
  const [ligando, setLigando] = useState(false)
  const [linhas, setLinhas] = useState(0)
  const [quebrado, setQuebrado] = useState(false)
  const [recuperacao, setRecuperacao] = useState(false)
  const [esperandoGrub, setEsperandoGrub] = useState(false)
  const timer = useRef<number>()

  const est = atual >= 0 ? ESTAGIOS[atual] : undefined
  const tela = est ? (quebrado ? est.quebra.tela : est.tela) : []

  // Animação: as linhas aparecem uma a uma; no GRUB a pessoa escolhe a entrada.
  useEffect(() => {
    if (!ligando || atual < 0) return
    if (ESTAGIOS[atual].id === 'grub') {
      setEsperandoGrub(true)
      return
    }
    if (linhas < tela.length) {
      timer.current = window.setTimeout(() => setLinhas((l) => l + 1), 230)
      return () => clearTimeout(timer.current)
    }
    if (atual < ESTAGIOS.length - 1) {
      timer.current = window.setTimeout(() => { setAtual(atual + 1); setLinhas(0) }, 900)
      return () => clearTimeout(timer.current)
    }
    setLigando(false)
  }, [ligando, atual, linhas, tela.length])

  const ligar = () => {
    clearTimeout(timer.current)
    setQuebrado(false)
    setRecuperacao(false)
    setAtual(0)
    setLinhas(0)
    setLigando(true)
  }
  const ver = (i: number) => {
    clearTimeout(timer.current)
    setLigando(false)
    setEsperandoGrub(false)
    setAtual(i)
    setLinhas(99)
  }

  return (
    <div className="vis vis-boot">
      <div className="boot-linha">
        {ESTAGIOS.map((e, i) => (
          <button key={e.id} className={`boot-etapa ${i === atual ? 'ativa' : ''} ${i < atual ? 'feita' : ''}`} onClick={() => ver(i)}>
            <span className="boot-num">{i + 1}</span>
            <b>{e.nome}</b>
            <span>{e.curto}</span>
          </button>
        ))}
      </div>
      <div className="boot-corpo">
        <div className={`monitor ${quebrado ? 'quebrado' : ''}`}>
          <div className="monitor-tela">
            {atual < 0 && (
              <div className="monitor-desligado">
                <button className="botao principal" onClick={ligar}>⏻ Ligar o servidor</button>
                <span>ou clique numa etapa acima</span>
              </div>
            )}
            {est?.id === 'grub' && !quebrado ? (
              <MenuGrub aoEscolher={(rec) => {
                setRecuperacao(rec)
                setEsperandoGrub(false)
                if (ligando) { setAtual(atual + 1); setLinhas(0) }
              }} />
            ) : (
              <pre>{tela.slice(0, linhas).join('\n')}{est?.id === 'systemd' && recuperacao && !quebrado && linhas >= tela.length ? '\n\n(modo de recuperação: o sistema pararia aqui pedindo a senha de root, com o mínimo de serviços)' : ''}</pre>
            )}
          </div>
          <div className="monitor-base">
            <span>{est ? `etapa ${atual + 1} de 6 · ${est.nome}` : 'desligado'}</span>
            {esperandoGrub && <b>escolha uma entrada no menu</b>}
            {est && (
              <button className={`botao pequeno ${quebrado ? 'perigo' : ''}`} onClick={() => { setQuebrado(!quebrado); setLigando(false); setLinhas(99) }}>
                {quebrado ? 'Ver funcionando' : 'Ver como quebra'}
              </button>
            )}
            {atual >= 0 && <button className="botao pequeno" onClick={ligar}>⏻ Religar</button>}
          </div>
        </div>
        <div className="boot-info">
          {est ? (
            quebrado ? (
              <>
                <div className="rotulo" style={{ color: 'var(--rosa)' }}>quando quebra aqui · {est.quebra.sintoma}</div>
                <p>{est.quebra.causa}</p>
                <div className="rotulo">por onde investigar</div>
                <ul className="boot-cmds">{est.comandos.map(([c, d]) => <li key={c}><code>{c}</code><span>{d}</span></li>)}</ul>
              </>
            ) : (
              <>
                <div className="rotulo">{est.nome} · o que faz</div>
                <p>{est.faz}</p>
                <div className="rotulo">onde fica</div>
                <ul className="boot-onde">{est.onde.map((o) => <li key={o}>{o}</li>)}</ul>
                <div className="rotulo">comandos para olhar</div>
                <ul className="boot-cmds">{est.comandos.map(([c, d]) => <li key={c}><code>{c}</code><span>{d}</span></li>)}</ul>
              </>
            )
          ) : (
            <p>Ligue o servidor e acompanhe as seis etapas, do firmware até o pedido de login. No menu do GRUB, você escolhe a entrada.</p>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------- terminal ----------

const pratica: Aula['pratica'] = {
  abertura: 'O garagem-01 acabou de reiniciar. Investigue como foi o boot.',
  prompt: 'marina@garagem-01:~$ ',
  tarefas: [
    { texto: 'Veja quanto tempo levou cada fase do boot', comando: 'systemd-analyze', combina: /^systemd-analyze$/ },
    { texto: 'Descubra os serviços mais lentos', comando: 'systemd-analyze blame', combina: /^systemd-analyze\s+blame/ },
    { texto: 'Veja os arquivos de boot', comando: 'ls /boot', combina: /^ls\s+(-\w+\s+)?\/boot\/?$/ },
    { texto: 'Veja o que o GRUB passou ao kernel', comando: 'cat /proc/cmdline', combina: /^cat\s+\/proc\/cmdline/ },
    { texto: 'Procure algo que falhou', comando: 'systemctl --failed', combina: /^systemctl\s+--failed|^journalctl\s+-b\s+-p\s*err/ },
  ],
  executar(linha) {
    if (linha === 'systemd-analyze') return { saida: 'Startup finished in 2.104s (firmware) + 1.802s (loader) + 1.231s (kernel) + 4.377s (userspace) = 9.515s\nmulti-user.target reached after 4.351s in userspace.' }
    if (/^systemd-analyze\s+blame/.test(linha)) return { saida: '2.011s apt-daily-upgrade.service\n1.204s systemd-fsck@dev-disk-by\\x2duuid-4B2A\\x2d91C0.service\n 812ms lvm2-monitor.service\n 640ms ssh.service\n 402ms systemd-journald.service\n 221ms cron.service' }
    if (/^ls\s+(-\w+\s+)?\/boot\/?$/.test(linha)) return { saida: 'config-6.1.0-27-amd64  initrd.img-6.1.0-27-amd64  System.map-6.1.0-27-amd64  vmlinuz-6.1.0-27-amd64\nconfig-6.1.0-28-amd64  initrd.img-6.1.0-28-amd64  System.map-6.1.0-28-amd64  vmlinuz-6.1.0-28-amd64\nefi  grub' }
    if (/^ls\s+(-\w+\s+)?\/boot\/efi\/EFI\/?$/.test(linha)) return { saida: 'BOOT  debian' }
    if (/^cat\s+\/proc\/cmdline/.test(linha)) return { saida: 'BOOT_IMAGE=/vmlinuz-6.1.0-28-amd64 root=/dev/mapper/vg0-root ro quiet' }
    if (/^systemctl\s+--failed/.test(linha)) return { saida: '  UNIT LOAD ACTIVE SUB DESCRIPTION\n0 loaded units listed.\n(nada falhou neste boot)' }
    if (/^journalctl\s+-b\s+-p\s*err/.test(linha)) return { saida: '-- No entries --' }
    if (/^journalctl\s+-b/.test(linha)) return { saida: 'Dec 08 09:11:02 garagem-01 kernel: Linux version 6.1.0-28-amd64 ...\nDec 08 09:11:04 garagem-01 systemd[1]: Mounted boot.mount - /boot.\nDec 08 09:11:05 garagem-01 systemd[1]: Started ssh.service - OpenBSD Secure Shell server.\nDec 08 09:11:05 garagem-01 systemd[1]: Reached target multi-user.target - Multi-User System.\n(no terminal real, use as setas e q para sair)' }
    if (/^systemctl\s+get-default/.test(linha)) return { saida: 'multi-user.target' }
    if (linha === 'uname -r') return { saida: '6.1.0-28-amd64' }
    if (linha === 'uptime') return { saida: ' 09:14:31 up 3 min,  1 user,  load average: 0.08, 0.11, 0.05' }
    if (/^ps\s+(-p\s*1|1)\b/.test(linha) || /^ps\s+-p\s*1/.test(linha)) return { saida: '    PID TTY          TIME CMD\n      1 ?        00:00:01 systemd' }
    if (/^dmesg/.test(linha)) return { saida: '[    0.000000] Linux version 6.1.0-28-amd64 (debian-kernel@lists.debian.org)\n[    0.212391] Memory: 8045528K/8388088K available\n[    1.203117] sd 0:0:0:0: [sda] 83886080 512-byte logical blocks: (42.9 GB/40.0 GiB)' }
    if (/^cat\s+\/etc\/default\/grub/.test(linha)) return { saida: 'GRUB_DEFAULT=0\nGRUB_TIMEOUT=5\nGRUB_DISTRIBUTOR=`lsb_release -i -s 2> /dev/null || echo Debian`\nGRUB_CMDLINE_LINUX_DEFAULT="quiet"\nGRUB_CMDLINE_LINUX=""' }
    if (/^systemctl\s+status\s+sshd?\b/.test(linha)) return { saida: '● ssh.service - OpenBSD Secure Shell server\n     Loaded: loaded (/lib/systemd/system/ssh.service; enabled; preset: enabled)\n     Active: active (running) since Mon 2025-12-08 09:11:05 -03; 3min ago' }
    return { saida: `${linha.split(' ')[0]}: este terminal de prática só conhece os comandos da aula. Tente uma das tarefas ao lado.` }
  },
}

export const aulaBoot: Aula = {
  id: 'boot',
  numero: 3,
  titulo: 'O processo de boot',
  resumo: 'Do botão de ligar ao pedido de login: as seis etapas, onde cada uma fica e como cada uma quebra.',
  aprende: ['firmware, GRUB, kernel e initramfs', 'systemd e o PID 1', 'o que é o modo de emergência', 'systemd-analyze e journalctl'],
  minutos: 8,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M12 3v8" /><path d="M7.5 6.2a7 7 0 1 0 9 0" /></svg>
  ),
  secoes: [
    { id: 'boot', titulo: 'Ligue o servidor', conteudo: (<><p>Entre apertar o botão e ver o pedido de login, o servidor passa por seis etapas. Cada uma entrega o controle para a seguinte. Ligue e acompanhe, ou clique numa etapa para ler com calma. Em cada uma, veja também como ela quebra: é assim que o problema aparece num chamado.</p><Boot /></>) },
    {
      id: 'resumo', titulo: 'A corrente inteira',
      conteudo: (
        <>
          <p>Vale saber a ordem de cor. Quando um servidor não volta depois de reiniciar, a primeira pergunta é: <b>até onde ele chegou?</b> A última mensagem na tela diz em que etapa parou. Monte a sequência:</p>
          <Ordenar
            instrucao="Clique nas etapas na ordem em que acontecem no boot."
            itens={[
              { id: 'fw', texto: 'Firmware (UEFI)', explica: 'testa o hardware e acha o disco de boot' },
              { id: 'grub', texto: 'GRUB', explica: 'mostra o menu e carrega kernel e initramfs' },
              { id: 'kernel', texto: 'Kernel', explica: 'detecta o hardware e carrega drivers' },
              { id: 'initramfs', texto: 'initramfs', explica: 'encontra e monta a raiz' },
              { id: 'systemd', texto: 'systemd', explica: 'monta o fstab e sobe os serviços' },
              { id: 'login', texto: 'Login', explica: 'console e sshd prontos' },
            ]}
          />
          <p>E o sintoma de cada etapa quando ela falha:</p>
          <div className="corrente">
            {ESTAGIOS.map((e, i) => (
              <div key={e.id} className="elo"><span>{i + 1}</span><b>{e.nome}</b><em>{e.quebra.sintoma}</em></div>
            ))}
          </div>
          <p className="vis-nota">Na linha de baixo, o sintoma típico de cada etapa quando ela falha. Se a tela mostra <code>grub rescue&gt;</code>, o problema está antes do kernel; se mostra "emergency mode", o kernel subiu e o problema está nos discos ou serviços.</p>
        </>
      ),
    },
  ],
  pratica,
  antes: ['distros', 'disco'],
  diferencas: [
    ['Configuração do GRUB', '/etc/default/grub', '/etc/default/grub'],
    ['Regerar o menu', 'sudo update-grub', 'sudo grub2-mkconfig -o /boot/grub2/grub.cfg'],
    ['Pasta do GRUB', '/boot/grub', '/boot/grub2'],
    ['Mudar parâmetros do kernel', 'editar /etc/default/grub e rodar update-grub', 'sudo grubby --update-kernel=ALL --args="..."'],
    ['Gerador do initramfs', 'update-initramfs', 'dracut'],
    ['Arquivo do initramfs', '/boot/initrd.img-<versão>', '/boot/initramfs-<versão>.img'],
    ['Kernels instalados', 'dpkg -l "linux-image*"', 'rpm -q kernel'],
  ],
  investigacoes: [
    {
      titulo: 'O servidor não voltou depois do reboot',
      sintoma: 'O web-02 foi reiniciado para atualizar o kernel e não voltou. No console da VM aparece "You are in emergency mode".',
      quem: 'alerta do monitoramento',
      etapas: [
        {
          pergunta: 'Você digitou a senha de root no console. Qual o primeiro comando?',
          opcoes: [
            { cmd: 'journalctl -xb -p err', saida: 'systemd[1]: dev-disk-by\\x2duuid-9c1e2f3a.device: Job timed out.\nsystemd[1]: Timed out waiting for device /dev/disk/by-uuid/9c1e2f3a-7b6d-4c5e-a1f0-8e2d3b4c44af.\nsystemd[1]: Dependency failed for dados.mount - /dados.\nsystemd[1]: Dependency failed for local-fs.target.', nota: 'O systemd esperou um disco pelo UUID 9c1e… e ele nunca apareceu. Por isso local-fs.target falhou e o boot parou.', certa: true },
            { cmd: 'systemctl reboot', saida: '(alguns minutos depois, a mesma tela)\nYou are in emergency mode.', nota: 'O problema está na configuração. Reiniciar de novo não muda nada.' },
            { cmd: 'fsck -y /dev/mapper/rl-root', saida: '/dev/mapper/rl-root is mounted.\nfsck: cannot check: filesystem is mounted', nota: 'A raiz montou sem problema. Não é corrupção.' },
          ],
        },
        {
          pergunta: 'Quem pediu ao systemd para esperar esse disco?',
          opcoes: [
            { cmd: 'cat /etc/default/grub', saida: 'GRUB_TIMEOUT=5\nGRUB_CMDLINE_LINUX="crashkernel=1G-4G:192M rd.lvm.lv=rl/root"', nota: 'O GRUB não fala do /dados. O boot passou dessa etapa.' },
            { cmd: 'cat /etc/fstab', saida: '/dev/mapper/rl-root  /       xfs   defaults  0 0\nUUID=a81f…c2d0       /boot   xfs   defaults  0 0\nUUID=9c1e2f3a-7b6d…  /dados  xfs   defaults  0 0', nota: 'Achou: a última linha pede um disco que não existe mais.', certa: true },
            { cmd: 'lsblk -f', saida: 'NAME        FSTYPE      UUID\nsda\n├─sda1      vfat        4B2A-91C0\n├─sda2      xfs         a81f…c2d0\n└─sda3      LVM2_member Xn3p2k…\n  ├─rl-root xfs         3f2a…9b11\n  └─rl-swap swap        c7e0…', nota: 'Confirma que nenhum disco tem o UUID 9c1e. Mas quem pede por ele é outro arquivo.' },
          ],
        },
        {
          pergunta: 'O disco do /dados foi removido semana passada. Como fazer o servidor subir?',
          opcoes: [
            { cmd: "sudo sed -i 's|^UUID=9c1e|#UUID=9c1e|' /etc/fstab && sudo mount -a", saida: '', nota: 'A linha ficou comentada e o mount -a não reclamou: o próximo boot passa.', certa: true },
            { cmd: 'sudo rm /etc/fstab', saida: '', nota: 'Nunca. Sem o fstab, nem /boot nem a swap montam.' },
            { cmd: 'sudo dracut -f', saida: '', nota: 'Regerar o initramfs não muda o fstab. O problema é posterior ao initramfs.' },
          ],
        },
      ],
      causa: 'Uma linha do /etc/fstab pedia um disco removido. O systemd esperou o disco, desistiu e parou o boot em modo de emergência. A atualização do kernel não tinha nada a ver: foi só o primeiro reboot depois da remoção.',
      solucao: ['journalctl -xb -p err', 'cat /etc/fstab', 'comentar a linha do disco que não existe mais', 'sudo mount -a', 'systemctl reboot', 'dica: discos que podem faltar levam a opção nofail no fstab'],
    },
  ],
  cola: [
    ['systemd-analyze', 'quanto tempo levou cada fase do boot'],
    ['systemd-analyze blame', 'os serviços mais lentos'],
    ['systemctl --failed', 'o que falhou ao subir'],
    ['journalctl -b', 'todo o log deste boot'],
    ['journalctl -b -1', 'o log do boot anterior (o que travou)'],
    ['journalctl -xb -p err', 'só os erros deste boot, com explicação'],
    ['cat /proc/cmdline', 'parâmetros que o GRUB passou ao kernel'],
    ['sudo mount -a', 'testar o /etc/fstab antes de reiniciar'],
    ['ls /boot', 'kernels e initramfs instalados'],
  ],
  quiz: [
    { texto: 'A tela do servidor mostra "grub rescue>". Em que etapa o problema está?', opcoes: ['Firmware', 'GRUB, antes de o kernel carregar', 'systemd', 'sshd'], certa: 1, explica: 'O GRUB começou, mas não achou os próprios arquivos em /boot. O kernel nem chegou a carregar.' },
    { texto: 'Qual é a ordem certa do boot?', opcoes: ['Kernel → GRUB → firmware → systemd', 'Firmware → GRUB → kernel → initramfs → systemd', 'GRUB → firmware → systemd → kernel', 'Firmware → systemd → kernel → GRUB'], certa: 1, explica: 'O firmware acha o disco, o GRUB carrega o kernel, o initramfs encontra a raiz e o systemd sobe o resto.' },
    { texto: 'Qual processo tem o número 1?', opcoes: ['bash', 'sshd', 'systemd', 'grub'], certa: 2, explica: 'O systemd é o primeiro processo do sistema e pai de todos os outros.' },
    { texto: 'Depois de uma mudança no /etc/fstab, o servidor cai em "emergency mode". Em que etapa o problema está?', opcoes: ['Firmware', 'GRUB', 'systemd, ao montar os discos', 'Login'], certa: 2, explica: 'O kernel subiu e a raiz foi montada. Quem lê o fstab é o systemd: uma linha errada ali trava o boot nessa etapa.' },
    { texto: 'Onde ficam o kernel e o initramfs?', opcoes: ['/etc', '/boot', '/var/log', '/home'], certa: 1, explica: 'Em /boot: vmlinuz é o kernel e initrd.img (ou initramfs) é o mini sistema que ele usa para achar a raiz.' },
  ],
}
