import { aulaBoot } from './aulaBoot'
import { aulaDisco } from './aulaDisco'
import { aulaDistros } from './aulaDistros'
import { aulaSsh } from './aulaSsh'
import { aulaLvm } from './aulaLvm'
import { aulaExpandir } from './aulaExpandir'
import { aulaDiscoCheio } from './aulaDiscoCheio'
import type { Aula } from './tipos'

/** Uma aula da trilha. Se `aula` existe, ela está pronta; senão, mostra o roteiro do que vai ter. */
export interface ItemDaTrilha {
  id: string
  titulo: string
  resumo: string
  topicos: string[]
  aula?: Aula
}

export interface Modulo {
  numero: number
  id: string
  titulo: string
  resumo: string
  itens: ItemDaTrilha[]
}

const pronta = (aula: Aula): ItemDaTrilha => ({ id: aula.id, titulo: aula.titulo, resumo: aula.resumo, topicos: aula.aprende, aula })

export const MODULOS: Modulo[] = [
  {
    numero: 1, id: 'primeiros-passos', titulo: 'Primeiros passos',
    resumo: 'O que é o Linux, como ele chega numa máquina, como você entra nela e como os arquivos estão organizados.',
    itens: [
      pronta(aulaDistros),
      { id: 'instalacao', titulo: 'Instalação do Linux', resumo: 'Do download da imagem ao primeiro login, numa máquina virtual.', topicos: ['escolher distro e versão (LTS)', 'baixar a ISO e conferir o hash', 'criar a máquina virtual', 'particionar na instalação: automático x manual', 'usuário comum, root e sudo', 'primeiro login e primeiras atualizações'] },
      pronta(aulaSsh),
      { id: 'fhs', titulo: 'Estrutura de diretórios (FHS)', resumo: 'Por que tudo começa em "/" e o que mora em cada pasta.', topicos: ['a árvore única que começa em /', '/etc: configuração', '/var: o que muda (logs, filas, bancos)', '/home, /root e /tmp', '/usr, /bin e /sbin: programas', '/dev, /proc e /sys: diretórios que não estão no disco'] },
    ],
  },
  {
    numero: 2, id: 'terminal', titulo: 'O terminal',
    resumo: 'O Bash de verdade: andar, mexer em arquivos, ler, editar, combinar comandos e achar coisas.',
    itens: [
      { id: 'bash-navegar', titulo: 'Andar pelo sistema', resumo: 'Os comandos que você usa cem vezes por dia.', topicos: ['caminho absoluto e relativo', 'ls, cd, pwd e o atalho ~', 'Tab, histórico e atalhos de teclado', 'o prompt: quem, onde e se é root'] },
      { id: 'arquivos', titulo: 'Arquivos e curingas', resumo: 'Criar, copiar, mover e apagar sem medo.', topicos: ['cp, mv, rm, mkdir e touch', 'curingas: * ? e [ ]', 'rm -rf: o que pode dar errado', 'ls -l: tipo, tamanho e data'] },
      { id: 'ler-editar', titulo: 'Ler e editar texto', resumo: 'Abrir um log gigante e editar uma configuração no servidor.', topicos: ['cat, less, head e tail -f', 'nano para o básico', 'vim: modos, salvar e sair', 'buscar e substituir no vim'] },
      { id: 'documentacao', titulo: 'Documentação', resumo: 'Achar a resposta dentro da própria máquina, sem internet.', topicos: ['man e as seções do manual', 'ler uma página de man sem se perder', '--help', 'apropos: achar o comando certo', '/usr/share/doc'] },
      { id: 'pipes', titulo: 'Redirecionamento e pipes', resumo: 'Juntar comandos pequenos para responder perguntas grandes.', topicos: ['entrada, saída e saída de erro', '>, >> e 2>', 'o pipe |', 'sort, uniq, wc, cut', 'tee e xargs'] },
      { id: 'texto', titulo: 'Texto com grep, sed e awk', resumo: 'Tirar a informação certa de um log de milhares de linhas.', topicos: ['grep com expressões regulares', 'sed: trocar texto em arquivos', 'awk: pegar colunas e somar', 'contar erros por hora num log real'] },
      { id: 'encontrar', titulo: 'Encontrar arquivos', resumo: 'Onde está aquele arquivo, e quem mexeu nele.', topicos: ['find por nome, tamanho, data e dono', 'find com -exec', 'locate', 'which, whereis e type', 'grep -r dentro de arquivos'] },
      { id: 'compactacao', titulo: 'Compactação', resumo: 'Empacotar, comprimir e abrir .tar.gz e companhia.', topicos: ['empacotar x comprimir', 'tar: criar, listar e extrair', 'gzip, xz e zstd', 'zip e unzip'] },
    ],
  },
  {
    numero: 3, id: 'usuarios-permissoes', titulo: 'Usuários e permissões',
    resumo: 'Quem pode fazer o quê no sistema, e como dar poder de root sem perder o controle.',
    itens: [
      { id: 'usuarios', titulo: 'Usuários e grupos', resumo: 'Criar, travar e organizar contas.', topicos: ['/etc/passwd, /etc/shadow e /etc/group', 'useradd, usermod e userdel', 'passwd e expiração de senha', 'grupos e grupos secundários', 'travar uma conta'] },
      { id: 'sudo', titulo: 'sudo e root', resumo: 'Poder de administrador com rastro e com limite.', topicos: ['root x usuário comum', 'sudo e o arquivo sudoers', 'visudo e /etc/sudoers.d', 'dar só um comando a alguém', 'onde fica o registro do que foi feito'] },
      { id: 'permissoes', titulo: 'Permissões', resumo: 'Quem pode ler, escrever e executar cada arquivo, e por quê.', topicos: ['dono, grupo e outros', 'rwx em arquivos e em diretórios', 'chmod numérico e simbólico', 'chown e chgrp', 'umask', 'SUID, SGID e sticky bit', 'ACLs com setfacl'] },
      { id: 'links', titulo: 'Links e inodes', resumo: 'Dois nomes para o mesmo arquivo, e a diferença que isso faz.', topicos: ['inode: o arquivo por trás do nome', 'link físico (ln)', 'link simbólico (ln -s)', 'link quebrado'] },
    ],
  },
  {
    numero: 4, id: 'sistema-rodando', titulo: 'O sistema rodando',
    resumo: 'Processos, memória, pacotes, serviços e logs: o que acontece no servidor ligado e como olhar.',
    itens: [
      { id: 'processos', titulo: 'Processos', resumo: 'O que está rodando, quanto consome e como parar.', topicos: ['PID, pai e filho', 'ps, top e htop', 'sinais: TERM, KILL e HUP', 'nice e renice', 'jobs, bg, fg e nohup', 'processo zumbi e travado (estado D)'] },
      { id: 'memoria', titulo: 'Memória e swap', resumo: 'Por que o Linux "usa toda a RAM" e quando isso é problema de verdade.', topicos: ['free -h e a coluna available', 'buff/cache não é memória perdida', '/proc/meminfo', 'swap: quando ajuda e quando atrapalha', 'o OOM killer e como achar quem ele matou', 'criar e ajustar swap'] },
      { id: 'pacotes', titulo: 'Pacotes', resumo: 'Instalar, atualizar e remover sem quebrar o sistema.', topicos: ['repositórios e chaves', 'apt e dpkg', 'dnf e rpm', 'dependências', 'atualizações de segurança', 'segurar a versão de um pacote'] },
      { id: 'systemd', titulo: 'Serviços com systemd', resumo: 'Subir, parar e consertar serviços, e escrever o seu.', topicos: ['units: service, timer, mount e target', 'systemctl start, stop, restart, enable e status', 'por que um serviço não sobe', 'escrever uma unit simples', 'dependências e ordem de subida'] },
      { id: 'logs', titulo: 'Logs', resumo: 'Onde o sistema conta o que aconteceu.', topicos: ['journalctl: filtrar por serviço, boot e prioridade', '/var/log e o rsyslog', 'auth.log e secure', 'logrotate', 'achar o erro certo no meio do barulho'] },
      { id: 'desempenho', titulo: 'Desempenho', resumo: 'Descobrir se o gargalo é CPU, memória ou disco.', topicos: ['load average de verdade', 'vmstat e iostat', 'iowait', 'quem está consumindo o quê', 'sar e o histórico'] },
    ],
  },
  {
    numero: 5, id: 'por-dentro', titulo: 'Por dentro da máquina',
    resumo: 'Do botão de ligar ao kernel: como o sistema sobe e como ele fala com o hardware.',
    itens: [
      pronta(aulaBoot),
      { id: 'hardware', titulo: 'Hardware e módulos do kernel', resumo: 'Descobrir o que tem na máquina e como o kernel fala com cada peça.', topicos: ['lscpu, lsmem, lsblk, lspci e lsusb', 'dmesg: o hardware chegando', 'módulos: lsmod e modprobe', 'udev e /sys'] },
      { id: 'sysctl', titulo: 'Parâmetros do kernel', resumo: 'Ajustar o comportamento do kernel sem recompilar nada.', topicos: ['/proc/sys e sysctl', 'vm.swappiness', 'limites de arquivos abertos (ulimit)', 'tornar permanente em /etc/sysctl.d'] },
    ],
  },
  {
    numero: 6, id: 'armazenamento', titulo: 'Armazenamento',
    resumo: 'Do disco físico até a pasta: partições, LVM, RAID e os chamados de disco do dia a dia.',
    itens: [
      pronta(aulaDisco),
      { id: 'montar', titulo: 'Criar, formatar e montar', resumo: 'Um disco novo chegou: do zero até ele aparecer numa pasta, mesmo depois de reiniciar.', topicos: ['fdisk e parted', 'mkfs: criar o sistema de arquivos', 'mount e umount', 'UUID e o /etc/fstab na prática', 'swap em arquivo ou partição', 'fsck: checar e reparar'] },
      pronta(aulaLvm),
      pronta(aulaExpandir),
      pronta(aulaDiscoCheio),
      { id: 'raid', titulo: 'RAID', resumo: 'Juntar discos para ganhar velocidade, segurança ou os dois, e o que fazer quando um morre.', topicos: ['RAID 0, 1, 5, 6 e 10: o que cada um protege', 'RAID por software com mdadm', 'acompanhar em /proc/mdstat', 'disco falhou: trocar e reconstruir', 'RAID não é backup', 'RAID e LVM juntos'] },
    ],
  },
  {
    numero: 7, id: 'redes', titulo: 'Redes',
    resumo: 'Como as máquinas se acham e conversam, e como configurar, nomear, sincronizar e proteger cada uma.',
    itens: [
      { id: 'redes', titulo: 'Fundamentos de rede', resumo: 'IP, máscara, gateway e rotas, e as ferramentas para ver tudo isso.', topicos: ['IP, máscara e CIDR', 'gateway e rotas', 'ip addr e ip route', 'ping, traceroute e ss', 'portas e quem está escutando'] },
      { id: 'configurar-rede', titulo: 'Configurar a rede', resumo: 'Dar IP fixo, trocar DNS e não perder o acesso no meio.', topicos: ['NetworkManager e nmcli', 'netplan no Ubuntu', 'interfaces no Debian', 'testar antes de aplicar'] },
      { id: 'dns', titulo: 'DNS', resumo: 'Como um nome vira IP, e por que "é sempre o DNS".', topicos: ['resolução passo a passo', '/etc/hosts e /etc/resolv.conf', 'dig e host', 'registros A, AAAA, CNAME, MX e TXT', 'TTL e cache', 'servidor DNS com BIND'] },
      { id: 'dhcp', titulo: 'DHCP', resumo: 'Como uma máquina ganha IP sozinha ao entrar na rede.', topicos: ['as quatro mensagens do DHCP', 'lease e renovação', 'servidor DHCP', 'reserva de IP por MAC'] },
      { id: 'ntp', titulo: 'NTP e hora', resumo: 'Por que um relógio errado derruba login, certificado e log.', topicos: ['por que a hora importa', 'timedatectl e fuso horário', 'chrony', 'conferir a sincronização'] },
      { id: 'ssh-avancado', titulo: 'SSH a fundo', resumo: 'Chaves, atalhos, túneis e cópia de arquivos.', topicos: ['~/.ssh/config', 'agente de chaves', 'scp e sftp', 'túnel com -L e -R', 'endurecer o sshd'] },
      { id: 'firewall', titulo: 'Firewall', resumo: 'Decidir o que entra e o que sai, sem se trancar do lado de fora.', topicos: ['política padrão e regras', 'nftables por baixo de tudo', 'ufw no Debian e Ubuntu', 'firewalld e zonas no Rocky', 'não perder o próprio SSH'] },
    ],
  },
  {
    numero: 8, id: 'automacao-seguranca', titulo: 'Automação e segurança',
    resumo: 'Fazer o servidor trabalhar sozinho, guardar cópia de tudo e fechar as portas certas.',
    itens: [
      { id: 'shell-script', titulo: 'Shell script', resumo: 'Transformar uma sequência de comandos num programa que roda sozinho.', topicos: ['shebang e permissão de execução', 'variáveis e argumentos', 'if, test e códigos de saída', 'for e while', 'funções', 'set -euo pipefail'] },
      { id: 'agendamento', titulo: 'Agendamento: cron e timers', resumo: 'Fazer o servidor trabalhar no horário certo.', topicos: ['crontab e os cinco campos', 'cron do sistema e /etc/cron.d', 'timers do systemd', 'onde ver se rodou'] },
      { id: 'backup', titulo: 'Backup com rsync', resumo: 'Copiar só o que mudou, e saber restaurar.', topicos: ['rsync local e via SSH', 'as opções que importam', '--delete com cuidado', 'backup incremental', 'testar a restauração'] },
      { id: 'seguranca', titulo: 'Segurança básica', resumo: 'O mínimo que todo servidor exposto precisa ter.', topicos: ['atualizações automáticas de segurança', 'SSH sem senha e sem root', 'fail2ban', 'SELinux: modos, contextos e o audit.log', 'AppArmor no Ubuntu'] },
      { id: 'tmux', titulo: 'tmux', resumo: 'Operações longas que não morrem quando a conexão cai.', topicos: ['sessões, janelas e painéis', 'desanexar e voltar', 'compartilhar a tela com alguém'] },
    ],
  },
  {
    numero: 9, id: 'servicos', titulo: 'Serviços',
    resumo: 'Os servidores que as empresas rodam em Linux, do site ao diretório de usuários.',
    itens: [
      { id: 'web', titulo: 'Servidor web com nginx', resumo: 'Colocar um site no ar com HTTPS.', topicos: ['nginx e Apache', 'sites e virtual hosts', 'HTTPS e certificados', 'logs de acesso e de erro', 'proxy reverso'] },
      { id: 'nfs', titulo: 'NFS', resumo: 'Compartilhar pastas entre servidores Linux.', topicos: ['servidor e cliente NFSv4', '/etc/exports', 'montar no cliente e no fstab', 'root_squash'] },
      { id: 'samba', titulo: 'Samba', resumo: 'Compartilhar pastas com máquinas Windows.', topicos: ['o que é SMB', 'smb.conf', 'usuários do Samba', 'acessar do Windows e do Linux'] },
      { id: 'email', titulo: 'E-mail: SMTP e IMAP', resumo: 'O caminho de uma mensagem, do envio até a caixa de entrada.', topicos: ['SMTP, IMAP e POP', 'Postfix', 'Dovecot', 'MX, SPF e DKIM', 'filas e logs de e-mail'] },
      { id: 'ldap', titulo: 'LDAP', resumo: 'Um cadastro central de usuários para todas as máquinas.', topicos: ['diretório, DN e a árvore', 'OpenLDAP', 'ldapsearch', 'login das máquinas pelo LDAP (SSSD)'] },
      { id: 'logs-central', titulo: 'Logs centralizados', resumo: 'Juntar os logs de todas as máquinas num lugar só.', topicos: ['rsyslog cliente e servidor', 'facility e severidade', 'enviar por TCP com TLS'] },
      { id: 'squid', titulo: 'Proxy com Squid', resumo: 'Cache e controle de acesso à internet.', topicos: ['proxy e proxy reverso', 'ACLs', 'cache e logs'] },
      { id: 'ftp', titulo: 'FTP e SFTP', resumo: 'Transferir arquivos, e por que o SFTP venceu.', topicos: ['como o FTP funciona e seus problemas', 'vsftpd', 'SFTP preso na pasta do usuário'] },
      { id: 'containers', titulo: 'Containers', resumo: 'Docker e Podman: o que são, e o que muda para quem cuida do servidor.', topicos: ['container x máquina virtual', 'imagens e containers', 'podman e docker na prática', 'volumes e portas', 'onde os containers enchem o disco'] },
    ],
  },
]

export const ITENS = MODULOS.flatMap((m) => m.itens.map((i) => ({ ...i, modulo: m })))
export const AULAS_PRONTAS = ITENS.filter((i) => i.aula)

export const itemPorId = (id: string) => ITENS.find((i) => i.id === id)

/** A próxima aula pronta que a pessoa ainda não fez, na ordem da trilha. */
export const proximaAula = (feitas: Record<string, number>) => AULAS_PRONTAS.find((i) => feitas[i.id] === undefined)

/** A aula pronta que vem depois desta, na ordem da trilha. */
export const aulaSeguinte = (id: string) => {
  const k = AULAS_PRONTAS.findIndex((i) => i.id === id)
  return k >= 0 ? AULAS_PRONTAS[k + 1] : undefined
}
