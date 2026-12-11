import { aulaBoot } from './aulaBoot'
import { aulaDisco } from './aulaDisco'
import { aulaDistros } from './aulaDistros'
import { aulaSsh } from './aulaSsh'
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
    resumo: 'O que é o Linux, como ele chega numa máquina e como os arquivos dele estão organizados.',
    itens: [
      pronta(aulaDistros),
      { id: 'instalacao', titulo: 'Instalação do Linux', resumo: 'Do download da imagem ao primeiro login, numa máquina virtual.', topicos: ['escolher distro e versão (LTS)', 'baixar a ISO e conferir o hash', 'máquina virtual x máquina física', 'particionar na instalação: automático x manual', 'usuário comum, root e sudo', 'primeiro login e primeiras atualizações'] },
      { id: 'fhs', titulo: 'Estrutura de diretórios (FHS)', resumo: 'Por que tudo começa em "/" e o que mora em cada pasta.', topicos: ['a árvore única que começa em /', '/etc: configuração', '/var: o que muda (logs, filas, bancos)', '/home, /root e /tmp', '/usr, /bin e /sbin: programas', '/dev, /proc e /sys: diretórios que não estão no disco'] },
    ],
  },
  {
    numero: 2, id: 'como-liga', titulo: 'Como o sistema liga',
    resumo: 'O caminho do botão de ligar até os serviços no ar, e como mandar neles.',
    itens: [
      pronta(aulaBoot),
      { id: 'systemd', titulo: 'systemd', resumo: 'Serviços, alvos e logs: o que o PID 1 controla e como você conversa com ele.', topicos: ['units: service, timer, mount e target', 'systemctl start, stop, restart, enable e status', 'targets e o alvo padrão', 'journalctl: filtrar por serviço, boot e prioridade', 'escrever uma unit simples', 'dependências e ordem de subida'] },
    ],
  },
  {
    numero: 3, id: 'armazenamento', titulo: 'Armazenamento',
    resumo: 'Discos, partições, sistemas de arquivos, LVM e RAID: o caminho do disco físico até a pasta.',
    itens: [
      pronta(aulaDisco),
      { id: 'montar', titulo: 'Criar, formatar e montar', resumo: 'Um disco novo chegou: do zero até ele aparecer numa pasta, inclusive depois de reiniciar.', topicos: ['fdisk e parted: criar partições', 'mkfs: escolher e criar o sistema de arquivos', 'mount e umount', 'UUID e o /etc/fstab na prática', 'swap: criar e ativar', 'fsck: checar e reparar'] },
      { id: 'lvm', titulo: 'LVM a fundo', resumo: 'Além de crescer: criar, mover, tirar foto e encolher volumes com segurança.', topicos: ['pvcreate, vgcreate e lvcreate do zero', 'extents e espaço livre', 'pvmove: trocar disco com o sistema ligado', 'snapshots antes de mudanças arriscadas', 'encolher um LV sem perder dados', 'LVM em xfs x ext4'] },
      { id: 'raid', titulo: 'RAID', resumo: 'Juntar discos para ganhar velocidade, segurança ou os dois, e o que fazer quando um morre.', topicos: ['RAID 0, 1, 5, 6 e 10: o que cada um protege', 'RAID por software com mdadm', 'acompanhar em /proc/mdstat', 'disco falhou: trocar e reconstruir', 'RAID não é backup', 'RAID e LVM juntos'] },
    ],
  },
  {
    numero: 4, id: 'terminal', titulo: 'O terminal',
    resumo: 'O Bash de verdade: navegar, combinar comandos, editar, achar coisas e automatizar.',
    itens: [
      { id: 'bash-navegar', titulo: 'Bash: andar pelo sistema', resumo: 'Os comandos que você usa cem vezes por dia.', topicos: ['caminho absoluto e relativo', 'ls, cd, pwd e o atalho ~', 'cp, mv, rm e mkdir sem medo', 'curingas: * ? e [ ]', 'Tab, histórico e atalhos de teclado'] },
      { id: 'bash-pipes', titulo: 'Redirecionamento e pipes', resumo: 'Juntar comandos pequenos para responder perguntas grandes.', topicos: ['entrada, saída e saída de erro', '>, >> e 2>', 'o pipe |', 'grep, sort, uniq, wc, cut, head e tail', 'tee e xargs'] },
      { id: 'bash-ambiente', titulo: 'Variáveis e ambiente', resumo: 'O que o shell lembra entre um comando e outro.', topicos: ['variáveis e export', 'o PATH e por que "command not found"', 'aspas simples x duplas', 'aliases', '.bashrc e .profile'] },
      { id: 'documentacao', titulo: 'Documentação', resumo: 'Achar a resposta dentro da própria máquina, sem internet.', topicos: ['man e as seções do manual', 'ler uma página de man sem se perder', '--help', 'apropos: achar o comando certo', '/usr/share/doc'] },
      { id: 'vim', titulo: 'Vim', resumo: 'O editor que está em todo servidor: o bastante para editar e sair.', topicos: ['modos normal, inserção e comando', 'salvar e sair (e sair sem salvar)', 'mover, apagar, copiar e colar', 'buscar e substituir', 'nano como alternativa'] },
      { id: 'encontrar', titulo: 'Encontrar arquivos', resumo: 'Onde está aquele arquivo, e o que está ocupando o disco.', topicos: ['find por nome, tamanho, data e dono', 'find com -exec', 'locate e updatedb', 'which, whereis e type', 'grep -r dentro de arquivos', 'du para achar o que enche o disco'] },
      { id: 'links', titulo: 'Links simbólicos e físicos', resumo: 'Dois nomes para o mesmo arquivo, e a diferença que isso faz.', topicos: ['inode: o arquivo por trás do nome', 'link físico (ln)', 'link simbólico (ln -s)', 'link quebrado', 'onde o sistema usa links'] },
      { id: 'compactacao', titulo: 'Compactação e compressão', resumo: 'Empacotar, comprimir e abrir arquivos .tar.gz e companhia.', topicos: ['empacotar x comprimir', 'tar: criar, listar e extrair', 'gzip, bzip2, xz e zstd', 'zip e unzip', 'qual escolher para backup'] },
      { id: 'shell-script', titulo: 'Shell script', resumo: 'Transformar uma sequência de comandos num programa que roda sozinho.', topicos: ['shebang e permissão de execução', 'variáveis e argumentos ($1, $@)', 'if, test e códigos de saída', 'for e while', 'funções', 'set -euo pipefail para scripts seguros'] },
    ],
  },
  {
    numero: 5, id: 'administracao', titulo: 'Administração',
    resumo: 'O dia a dia de quem cuida do servidor: pacotes, processos, hardware, permissões, usuários e tarefas agendadas.',
    itens: [
      { id: 'pacotes', titulo: 'Gerenciamento de pacotes', resumo: 'Instalar, atualizar e remover sem quebrar o sistema.', topicos: ['repositórios e chaves', 'apt e dpkg', 'dnf e rpm', 'dependências', 'atualizações de segurança', 'segurar a versão de um pacote'] },
      { id: 'processos', titulo: 'Processos', resumo: 'O que está rodando, quanto consome e como parar.', topicos: ['PID, pai e filho', 'ps, top e htop', 'sinais: kill, TERM e KILL', 'prioridade: nice e renice', 'jobs, bg, fg e nohup', 'processo zumbi e travado'] },
      { id: 'hardware', titulo: 'Hardware e módulos', resumo: 'Descobrir o que tem na máquina e como o kernel fala com cada peça.', topicos: ['lscpu, free e lsblk', 'lspci e lsusb', 'dmesg para ver o hardware chegando', 'módulos do kernel: lsmod e modprobe', 'udev e /sys'] },
      { id: 'permissoes', titulo: 'Permissões', resumo: 'Quem pode ler, escrever e executar cada arquivo, e por quê.', topicos: ['dono, grupo e outros', 'rwx em arquivos e diretórios', 'chmod numérico e simbólico', 'chown e chgrp', 'umask', 'SUID, SGID e sticky bit', 'ACLs com setfacl'] },
      { id: 'usuarios', titulo: 'Usuários e grupos', resumo: 'Criar, travar e organizar contas, e dar poder de root com cuidado.', topicos: ['/etc/passwd, /etc/shadow e /etc/group', 'useradd, usermod e userdel', 'passwd e expiração de senha', 'grupos', 'sudo e o arquivo sudoers', 'travar uma conta'] },
      { id: 'cron', titulo: 'Agendamento de tarefas', resumo: 'Fazer o servidor trabalhar sozinho no horário certo.', topicos: ['crontab e a sintaxe dos cinco campos', 'cron do sistema e /etc/cron.d', 'timers do systemd', 'at para uma vez só', 'onde ver se rodou'] },
    ],
  },
  {
    numero: 6, id: 'redes', titulo: 'Redes',
    resumo: 'Como as máquinas se acham e conversam, e como entrar, nomear, sincronizar e proteger cada uma.',
    itens: [
      { id: 'redes', titulo: 'Redes no Linux', resumo: 'IP, máscara, gateway e rotas, e as ferramentas para ver tudo isso.', topicos: ['IP, máscara e CIDR', 'gateway e rotas', 'ip addr e ip route', 'ping, traceroute e ss', 'configurar IP fixo (netplan e NetworkManager)'] },
      pronta(aulaSsh),
      { id: 'dns', titulo: 'DNS', resumo: 'Como um nome vira IP, e por que "é sempre o DNS".', topicos: ['resolução passo a passo', '/etc/hosts e /etc/resolv.conf', 'dig e host', 'registros A, AAAA, CNAME, MX e TXT', 'TTL e cache', 'servidor DNS com BIND'] },
      { id: 'dhcp', titulo: 'DHCP', resumo: 'Como uma máquina ganha IP sozinha ao entrar na rede.', topicos: ['as quatro mensagens do DHCP', 'lease e renovação', 'servidor DHCP', 'reserva de IP por MAC', 'quando o DHCP falha'] },
      { id: 'ntp', titulo: 'NTP e hora', resumo: 'Por que um relógio errado derruba login, certificado e log.', topicos: ['por que a hora importa', 'timedatectl e fuso horário', 'chrony', 'conferir a sincronização', 'hora em VMs'] },
      { id: 'firewall', titulo: 'Firewall', resumo: 'Decidir o que entra e o que sai, sem se trancar do lado de fora.', topicos: ['política padrão e regras', 'nftables e iptables: o que existe por baixo', 'ufw no Debian e Ubuntu', 'firewalld e zonas no Rocky', 'liberar uma porta com segurança', 'não perder o próprio SSH'] },
    ],
  },
  {
    numero: 7, id: 'servicos', titulo: 'Serviços',
    resumo: 'Os servidores que as empresas rodam em Linux: web, arquivos, proxy, e-mail, diretório, logs e backup.',
    itens: [
      { id: 'web', titulo: 'Servidor web', resumo: 'Colocar um site no ar com nginx ou Apache, com HTTPS.', topicos: ['nginx e Apache', 'sites e virtual hosts', 'HTTPS e certificados (Let\'s Encrypt)', 'logs de acesso e de erro', 'proxy reverso'] },
      { id: 'ftp', titulo: 'FTP e SFTP', resumo: 'Transferir arquivos, e por que o SFTP venceu.', topicos: ['como o FTP funciona e seus problemas', 'vsftpd', 'SFTP por cima do SSH', 'prender o usuário na pasta dele'] },
      { id: 'nfs', titulo: 'NFS', resumo: 'Compartilhar pastas entre servidores Linux.', topicos: ['servidor e cliente NFSv4', '/etc/exports', 'montar no cliente e no fstab', 'permissões e root_squash'] },
      { id: 'samba', titulo: 'Samba', resumo: 'Compartilhar pastas com máquinas Windows.', topicos: ['o que é SMB', 'smb.conf e compartilhamentos', 'usuários do Samba', 'acessar do Windows e do Linux'] },
      { id: 'squid', titulo: 'Proxy com Squid', resumo: 'Um intermediário entre a rede e a internet: cache e controle de acesso.', topicos: ['proxy e proxy reverso', 'instalar e configurar o Squid', 'ACLs: quem pode acessar o quê', 'cache e logs'] },
      { id: 'email', titulo: 'E-mail: SMTP e IMAP', resumo: 'O caminho de uma mensagem, do envio até a caixa de entrada.', topicos: ['SMTP, IMAP e POP', 'Postfix para enviar e receber', 'Dovecot para a caixa de entrada', 'registros MX, SPF e DKIM', 'filas e logs de e-mail'] },
      { id: 'ldap', titulo: 'LDAP', resumo: 'Um cadastro central de usuários para todas as máquinas.', topicos: ['diretório, DN e a árvore do LDAP', 'OpenLDAP', 'buscar com ldapsearch', 'login das máquinas pelo LDAP (SSSD)'] },
      { id: 'rsyslog', titulo: 'Logs com rsyslog', resumo: 'Juntar os logs de todas as máquinas num lugar só.', topicos: ['rsyslog e journald', 'facility e severidade', 'enviar logs para um servidor central', 'logrotate'] },
      { id: 'rsync', titulo: 'Backup com rsync', resumo: 'Copiar só o que mudou, local ou pela rede.', topicos: ['rsync local e via SSH', 'as opções que importam', '--delete com cuidado', 'backup incremental', 'agendar com cron e testar a restauração'] },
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
