import { useState } from 'react'
import { SeloDistro } from '../componentes/Distro'
import type { Aula } from './tipos'

// ---------- ciclo de vida ----------

interface Versao {
  nome: string
  lancada: number // ano com fração
  normal: number
  estendido: number
  extNome: string
  nota: string
}
const VERSOES: Versao[] = [
  { nome: 'Debian 12', lancada: 2023.45, normal: 2026.45, estendido: 2028.45, extNome: 'LTS', nota: 'Lançado em junho de 2023. O suporte normal acabou em meados de 2026; até 2028 ele recebe correções de segurança pelo projeto Debian LTS. Ainda serve, mas servidores novos devem ir para o Debian 13.' },
  { nome: 'Debian 13', lancada: 2025.6, normal: 2028.6, estendido: 2030.45, extNome: 'LTS', nota: 'Lançado em agosto de 2025. Cerca de três anos de suporte normal mais dois de LTS: a escolha para um Debian novo hoje.' },
  { nome: 'Ubuntu 24.04 LTS', lancada: 2024.3, normal: 2029.4, estendido: 2034.3, extNome: 'Ubuntu Pro', nota: 'Versões LTS saem a cada dois anos, em abril. Cinco anos de suporte padrão, e mais cinco com a assinatura Ubuntu Pro (gratuita para uso pessoal em poucas máquinas).' },
  { nome: 'Rocky 9', lancada: 2022.55, normal: 2027.4, estendido: 2032.4, extNome: 'só segurança', nota: 'Acompanha o RHEL 9: dez anos de vida, sendo os cinco primeiros com novidades e correções e os cinco últimos só com segurança.' },
  { nome: 'Rocky 10', lancada: 2025.45, normal: 2030.4, estendido: 2035.4, extNome: 'só segurança', nota: 'Acompanha o RHEL 10, lançado em 2025. Para um servidor da família Red Hat instalado hoje, é a que dura mais.' },
  { nome: 'Fedora', lancada: 2026.3, normal: 2027.4, estendido: 2027.4, extNome: '', nota: 'Uma versão nova a cada seis meses, cada uma com cerca de 13 meses de suporte. Ótima para desktop e para conhecer o que vem no RHEL, ruim para servidor: você reinstalaria todo ano.' },
]
const INI = 2022
const FIM = 2036
const HOJE = 2026.95
const pos = (a: number) => `${((a - INI) / (FIM - INI)) * 100}%`

function CicloDeVida() {
  const [sel, setSel] = useState(1)
  const v = VERSOES[sel]
  return (
    <div className="vis ciclo">
      <div className="ciclo-anos">{Array.from({ length: FIM - INI + 1 }, (_, i) => <span key={i} style={{ left: pos(INI + i) }}>{String(INI + i).slice(2)}</span>)}</div>
      <div className="ciclo-linhas">
        <i className="ciclo-hoje" style={{ left: `calc(var(--nome) + (100% - var(--nome)) * ${(HOJE - INI) / (FIM - INI)})` }}><span>hoje</span></i>
        {VERSOES.map((x, i) => (
          <button key={x.nome} className={`ciclo-linha ${sel === i ? 'ativa' : ''}`} onClick={() => setSel(i)}>
            <span className="ciclo-nome"><SeloDistro distro={x.nome} />{x.nome}</span>
            <span className="ciclo-trilho">
              <i className="normal" style={{ left: pos(x.lancada), width: `calc(${pos(x.normal)} - ${pos(x.lancada)})` }} />
              {x.estendido > x.normal && <i className="estendido" style={{ left: pos(x.normal), width: `calc(${pos(x.estendido)} - ${pos(x.normal)})` }} />}
            </span>
          </button>
        ))}
      </div>
      <div className="ciclo-legenda"><span><i className="normal" /> suporte completo</span><span><i className="estendido" /> só correções de segurança</span></div>
      <p className="lab-evento"><b>{v.nome}.</b> {v.nota}</p>
      <p className="vis-nota">Datas aproximadas. Antes de instalar um servidor de verdade, confira o ciclo na página oficial da distro.</p>
    </div>
  )
}

// ---------- conferir a ISO ----------

const OFICIAL = 'b2f0a1e6c4d97e3f5a8b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f60718293a4b5'
const CORROMPIDA = 'b2f0a1e6c4d97e3f5a8b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6071829e7c11'

function ConferirIso() {
  const [baixada, setBaixada] = useState<'boa' | 'ruim'>('boa')
  const [conferido, setConferido] = useState(false)
  const calc = baixada === 'boa' ? OFICIAL : CORROMPIDA
  const igual = calc === OFICIAL
  return (
    <div className="vis iso">
      <div className="abas-mini">
        <button className={baixada === 'boa' ? 'ativa' : ''} onClick={() => { setBaixada('boa'); setConferido(false) }}>Download completo</button>
        <button className={baixada === 'ruim' ? 'ativa' : ''} onClick={() => { setBaixada('ruim'); setConferido(false) }}>Download que caiu no meio</button>
      </div>
      <div className="rotulo">publicado no site, no arquivo SHA256SUMS</div>
      <pre className="tela-mini">{OFICIAL}  Rocky-10-latest-x86_64-minimal.iso</pre>
      {!conferido ? (
        <button className="botao principal" onClick={() => setConferido(true)}>$ sha256sum Rocky-10-latest-x86_64-minimal.iso</button>
      ) : (
        <>
          <div className="rotulo">calculado no seu computador</div>
          <pre className={`tela-mini ${igual ? '' : 'alerta'}`}>
            {calc.split('').map((ch, i) => <span key={i} className={ch !== OFICIAL[i] ? 'hash-dif' : ''}>{ch}</span>)}  Rocky-10-latest-x86_64-minimal.iso
          </pre>
          <p className={`lab-evento ${igual ? '' : 'ruim'}`}>
            {igual
              ? 'Iguais, caractere por caractere: o arquivo é exatamente o que o projeto publicou. Pode gravar no pendrive ou usar na VM.'
              : 'Diferente no fim. Basta um bit errado para o hash mudar todo: o arquivo está corrompido (ou foi adulterado). Baixe de novo. Instalar com uma ISO assim dá erros estranhos no meio da instalação.'}
          </p>
        </>
      )}
      <p className="vis-nota">Para não comparar a olho: <code>sha256sum -c SHA256SUMS --ignore-missing</code> confere sozinho e responde OK ou FAILED. Projetos sérios também assinam o SHA256SUMS com GPG, para garantir que nem o arquivo de hashes foi trocado.</p>
    </div>
  )
}

// ---------- o instalador ----------

interface Opcao { texto: string; nota: string; boa?: boolean }
interface Tela { id: string; titulo: string; pergunta: string; opcoes: Opcao[] }

const TELAS: Tela[] = [
  {
    id: 'rede', titulo: 'Rede e nome', pergunta: 'Como o servidor pega o IP?',
    opcoes: [
      { texto: 'DHCP, como um notebook', nota: 'Funciona, mas o IP pode mudar e todo mundo que acessa o servidor perde o caminho. Em servidor, só com reserva de IP fixa no DHCP.' },
      { texto: 'IP fixo: 10.0.1.42, gateway 10.0.1.1, DNS 10.0.1.53', nota: 'O padrão para servidores: o endereço nunca muda. O nome da máquina (db-02) também é definido aqui.', boa: true },
    ],
  },
  {
    id: 'usuarios', titulo: 'Usuários', pergunta: 'E a conta de administrador?',
    opcoes: [
      { texto: 'Senha de root e um usuário comum', nota: 'Funciona, mas cria duas senhas poderosas para guardar, e o root acaba sendo usado no dia a dia. No Rocky, o instalador ainda pergunta se o root pode entrar por SSH com senha: deixe desmarcado.' },
      { texto: 'Sem senha de root; o usuário comum usa sudo', nota: 'Recomendado. No Debian, deixar a senha de root vazia faz o instalador colocar o seu usuário no grupo sudo. No Rocky, marque "tornar este usuário administrador" (grupo wheel). Tudo o que for feito como root fica registrado com o nome de quem fez.', boa: true },
    ],
  },
  {
    id: 'particoes', titulo: 'Particionamento', pergunta: 'Como dividir o disco de 40G?',
    opcoes: [
      { texto: 'Guiado: disco inteiro, tudo numa partição só', nota: 'Simples, mas sem LVM: crescer depois dá mais trabalho, e um log que enche derruba o sistema inteiro.' },
      { texto: 'Guiado: disco inteiro com LVM', nota: 'A escolha mais comum em servidor: EFI, /boot e um VG com a raiz e a swap. Crescer vira um lvextend.', boa: true },
      { texto: 'Guiado com LVM e /var e /home separados', nota: 'Ótimo para servidores que geram muitos dados ou logs: se o /var encher, a raiz continua com espaço e o sistema não trava.', boa: true },
      { texto: 'Manual, sem partição EFI', nota: 'Numa máquina UEFI, sem a partição EFI o servidor não dá boot. O particionamento manual é poderoso, mas exige saber todas as peças.' },
    ],
  },
  {
    id: 'software', titulo: 'Software', pergunta: 'O que instalar?',
    opcoes: [
      { texto: 'Ambiente gráfico (GNOME)', nota: 'Num servidor, só gasta memória, disco e atualizações, e aumenta o que pode ter falha de segurança. Servidor se administra por SSH.' },
      { texto: 'Servidor SSH e utilitários padrão', nota: 'O mínimo para administrar pela rede. O resto você instala quando precisar, sabendo por quê.', boa: true },
      { texto: 'Nada, nem o servidor SSH', nota: 'Aí a única forma de entrar é pelo console da VM. Dá para instalar depois, mas não há motivo para não vir de fábrica.' },
    ],
  },
]

const LSBLK: Record<number, string> = {
  0: 'sda      40G disk\n├─sda1  512M part /boot/efi\n├─sda2 38.5G part /\n└─sda3    1G part [SWAP]',
  1: 'sda              40G disk\n├─sda1           512M part /boot/efi\n├─sda2             1G part /boot\n└─sda3          38.5G part\n  ├─db02--vg-root  37.5G lvm  /\n  └─db02--vg-swap     1G lvm  [SWAP]',
  2: 'sda              40G disk\n├─sda1           512M part /boot/efi\n├─sda2             1G part /boot\n└─sda3          38.5G part\n  ├─db02--vg-root   12G lvm  /\n  ├─db02--vg-var    18G lvm  /var\n  ├─db02--vg-home  6.5G lvm  /home\n  └─db02--vg-swap     2G lvm  [SWAP]',
  3: 'sda      40G disk\n├─sda1    1G part /boot\n└─sda2   39G part /\n\n(sem partição EFI: o firmware UEFI não acha o que carregar)',
}

function Instalador() {
  const [passo, setPasso] = useState(0)
  const [escolhas, setEscolhas] = useState<Record<string, number>>({})
  const fim = passo >= TELAS.length
  const t = TELAS[passo]
  const escolhida = t ? escolhas[t.id] : undefined
  const boas = TELAS.filter((x) => escolhas[x.id] !== undefined && x.opcoes[escolhas[x.id]].boa).length

  return (
    <div className="vis instalador">
      <div className="inst-etapas">
        {TELAS.map((x, i) => <span key={x.id} className={`${i === passo ? 'ativa' : ''} ${escolhas[x.id] !== undefined ? 'feita' : ''}`}>{i + 1}. {x.titulo}</span>)}
        <span className={fim ? 'ativa' : ''}>Resultado</span>
      </div>
      {!fim ? (
        <div className="inst-tela">
          <div className="inst-janela-cab">instalação · {t.titulo}</div>
          <p className="inst-pergunta">{t.pergunta}</p>
          <div className="inst-opcoes">
            {t.opcoes.map((o, k) => (
              <button key={k} className={`inst-opcao ${escolhida === k ? (o.boa ? 'boa' : 'ruim') : ''}`} onClick={() => setEscolhas({ ...escolhas, [t.id]: k })}>
                <span className="inst-radio">{escolhida === k ? '●' : '○'}</span>{o.texto}
              </button>
            ))}
          </div>
          {escolhida !== undefined && <p className={`lab-evento ${t.opcoes[escolhida].boa ? '' : 'ruim'}`}>{t.opcoes[escolhida].nota}</p>}
          <div className="vis-acoes" style={{ justifyContent: 'space-between' }}>
            <button className="botao" disabled={passo === 0} onClick={() => setPasso(passo - 1)}>Voltar</button>
            <button className="botao principal" disabled={escolhida === undefined} onClick={() => setPasso(passo + 1)}>Continuar</button>
          </div>
        </div>
      ) : (
        <div className="inst-tela">
          <div className="inst-janela-cab">primeiro boot · db-02</div>
          <p className="inst-pergunta">{boas === TELAS.length ? 'Um servidor bem instalado.' : `${boas} de ${TELAS.length} escolhas de servidor.`} Veja como ficou o disco:</p>
          <pre className="tela-mini">{`$ lsblk\nNAME             SIZE TYPE MOUNTPOINTS\n${LSBLK[escolhas.particoes ?? 1]}`}</pre>
          <ul className="inst-resumo">
            {TELAS.map((x) => {
              const o = x.opcoes[escolhas[x.id]]
              return <li key={x.id} className={o.boa ? 'boa' : 'ruim'}><b>{x.titulo}:</b> {o.texto}</li>
            })}
          </ul>
          <div className="vis-acoes" style={{ justifyContent: 'flex-start' }}>
            <button className="botao" onClick={() => { setPasso(0); setEscolhas({}) }}>Instalar de novo</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------- primeiro login ----------

const PRIMEIROS = [
  { cmd: 'sudo apt update && sudo apt upgrade', texto: 'Atualizar tudo', explica: 'A ISO tem meses: há correções de segurança esperando. No Rocky: sudo dnf upgrade.' },
  { cmd: 'ip -br a', texto: 'Conferir a rede', explica: 'O IP é o que você configurou? Sem isso, ninguém acessa o servidor.' },
  { cmd: 'sudo timedatectl set-timezone America/Sao_Paulo', texto: 'Acertar o fuso horário', explica: 'Logs com hora errada confundem qualquer investigação. Confira com timedatectl.' },
  { cmd: 'ssh-copy-id marina@10.0.1.42', texto: 'Entrar por chave (do seu notebook)', explica: 'Depois disso, dá para desligar o login por senha (aula de SSH).' },
  { cmd: 'sudo reboot', texto: 'Reiniciar uma vez', explica: 'Se a atualização trouxe kernel novo, ele só entra em uso depois do reboot. E é melhor descobrir agora se o servidor volta sozinho.' },
]

function PrimeiroLogin() {
  const [feitos, setFeitos] = useState<number[]>([])
  return (
    <div className="vis primeiro-login">
      {PRIMEIROS.map((p, i) => {
        const feito = feitos.includes(i)
        return (
          <button key={p.cmd} className={`pl-item ${feito ? 'feito' : ''}`} onClick={() => setFeitos(feito ? feitos.filter((x) => x !== i) : [...feitos, i])}>
            <span className="tique">{feito ? '✓' : i + 1}</span>
            <span><b>{p.texto}</b><code>{p.cmd}</code>{feito && <em>{p.explica}</em>}</span>
          </button>
        )
      })}
      <p className="vis-nota">Clique em cada item quando entender o porquê. É o roteiro de todo servidor recém-instalado.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica: Aula['pratica'] = {
  abertura: 'Primeiro login no db-02, recém-instalado (Debian 13). Faça a checagem inicial.',
  prompt: 'marina@db-02:~$ ',
  tarefas: [
    { texto: 'Confirme o sistema instalado', comando: 'cat /etc/os-release', combina: /os-release/ },
    { texto: 'Confira a rede', comando: 'ip -br a', combina: /^ip\s+(-br\s+)?a/ },
    { texto: 'Veja a hora e o fuso', comando: 'timedatectl', combina: /^timedatectl$/ },
    { texto: 'Acerte o fuso', comando: 'sudo timedatectl set-timezone America/Sao_Paulo', combina: /set-timezone/ },
    { texto: 'Confira seus grupos (tem sudo?)', comando: 'groups', combina: /^(groups|id)\b/ },
    { texto: 'Atualize o sistema', comando: 'sudo apt update', combina: /apt\s+(update|upgrade)/ },
  ],
  executar(linha, estado) {
    const l = linha.replace(/^sudo\s+/, '')
    if (/os-release/.test(l)) return { saida: 'PRETTY_NAME="Debian GNU/Linux 13 (trixie)"\nVERSION_ID="13"\nVERSION_CODENAME=trixie\nID=debian' }
    if (/^ip\s+(-br\s+)?a/.test(l)) return { saida: 'lo               UNKNOWN        127.0.0.1/8 ::1/128\nens18            UP             10.0.1.42/24 fe80::be24:11ff:fe8a:2c41/64' }
    if (/^timedatectl$/.test(l)) return { saida: `               Local time: ${estado.fuso ? 'Thu 2026-12-11 10:14:02 -03' : 'Thu 2026-12-11 13:14:02 UTC'}\n           Universal time: Thu 2026-12-11 13:14:02 UTC\n                Time zone: ${estado.fuso ? 'America/Sao_Paulo (-03, -0300)' : 'Etc/UTC (UTC, +0000)'}\nSystem clock synchronized: yes\n              NTP service: active` }
    if (/set-timezone/.test(l)) { estado.fuso = true; return { saida: '' } }
    if (/^groups/.test(l)) return { saida: 'marina cdrom floppy sudo audio dip video plugdev users netdev' }
    if (/^id\b/.test(l)) return { saida: 'uid=1000(marina) gid=1000(marina) groups=1000(marina),24(cdrom),27(sudo),100(users)' }
    if (/apt\s+update/.test(l)) return { saida: 'Hit:1 http://deb.debian.org/debian trixie InRelease\nGet:2 http://security.debian.org/debian-security trixie-security InRelease [43.4 kB]\nFetched 1,224 kB in 1s (1,036 kB/s)\n23 packages can be upgraded. Run \'apt list --upgradable\' to see them.' }
    if (/apt\s+upgrade/.test(l)) return { saida: '(no terminal de prática não instalamos nada; num servidor de verdade, isto instalaria as 23 atualizações)' }
    if (/^hostnamectl/.test(l)) return { saida: ' Static hostname: db-02\nOperating System: Debian GNU/Linux 13 (trixie)\n          Kernel: Linux 6.12.48+deb13-amd64' }
    if (/^lsblk/.test(l)) return { saida: LSBLK[1] }
    return { saida: `${linha.split(' ')[0]}: este terminal de prática só conhece os comandos da aula. Tente uma das tarefas ao lado.` }
  },
}

export const aulaInstalacao: Aula = {
  id: 'instalacao',
  numero: 2,
  titulo: 'Instalação do Linux',
  resumo: 'Escolher a versão certa, conferir a imagem, passar pelo instalador sem cair em armadilhas e o que fazer no primeiro login.',
  aprende: ['LTS e ciclo de vida', 'conferir a ISO com sha256sum', 'rede, usuários e sudo na instalação', 'particionar com LVM', 'o checklist do primeiro login'],
  minutos: 11,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M12 3v11M7.5 9.5 12 14l4.5-4.5" /><path d="M4 16v3h16v-3" /></svg>
  ),
  antes: ['distros'],
  secoes: [
    { id: 'versao', titulo: 'Qual versão instalar', conteudo: (<><p>Servidor não é celular: ninguém quer reinstalar todo ano. Por isso, em produção, escolhe-se uma versão com <b>suporte longo</b> (LTS) e ainda no começo da vida. Clique nas linhas: a faixa vertical é hoje.</p><CicloDeVida /></>) },
    { id: 'iso', titulo: 'Baixar e conferir a ISO', conteudo: (<><p>A imagem de instalação (ISO) vem do site oficial, junto com um arquivo de <b>hashes</b>: uma "impressão digital" de cada ISO. Se a do seu arquivo for igual à publicada, ele chegou inteiro e sem adulteração.</p><ConferirIso /></>) },
    { id: 'instalador', titulo: 'O instalador, tela por tela', conteudo: (<><p>Debian e Rocky têm instaladores diferentes, mas perguntam as mesmas coisas. As escolhas que importam num servidor são estas quatro. Faça as suas e veja o resultado.</p><Instalador /></>) },
    { id: 'primeiro', titulo: 'O primeiro login', conteudo: (<><p>O servidor subiu. Antes de colocar qualquer coisa em produção, cinco passos:</p><PrimeiroLogin /></>) },
  ],
  pratica,
  diferencas: [
    ['Instalador', 'debian-installer (telas em sequência)', 'Anaconda (uma tela de resumo)'],
    ['Grupo dos administradores', 'sudo', 'wheel'],
    ['Root sem senha', 'deixar a senha vazia no instalador', 'deixar a conta root desativada'],
    ['Firewall depois de instalar', 'nenhum ativo', 'firewalld ativo, liberando o SSH e poucos outros serviços'],
    ['Controle de acesso obrigatório', 'AppArmor', 'SELinux, em modo enforcing'],
    ['Atualizar tudo', 'sudo apt update && sudo apt upgrade', 'sudo dnf upgrade'],
  ],
  investigacoes: [
    {
      titulo: 'O usuário novo não consegue usar sudo',
      sintoma: 'Instalei o servidor e criei a minha conta, mas qualquer sudo responde "marina is not in the sudoers file".',
      quem: 'Marina, primeiro dia',
      etapas: [
        {
          pergunta: 'O que a mensagem diz, na prática?',
          opcoes: [
            { cmd: 'groups', saida: 'marina', nota: 'A marina está só no grupo dela mesma: não está no grupo de administradores. Na instalação, foi definida uma senha de root, e o usuário comum ficou sem sudo.', certa: true },
            { cmd: 'sudo -i', saida: 'marina is not in the sudoers file.\nThis incident has been reported to the administrator.', nota: 'Mesmo erro. Insistir no sudo não muda nada.' },
            { cmd: 'passwd', saida: 'Changing password for marina.\nCurrent password:', nota: 'A senha está certa: o problema não é a senha, é a permissão.' },
          ],
        },
        {
          pergunta: 'Como dar sudo à marina, se ela mesma não tem?',
          opcoes: [
            { cmd: 'su - -c "usermod -aG sudo marina"', saida: 'Password:\n(senha do root)', nota: 'Usando a senha de root que foi definida na instalação. No Rocky, o grupo seria wheel.', certa: true },
            { cmd: 'sudo usermod -aG sudo marina', saida: 'marina is not in the sudoers file.', nota: 'Para usar o sudo, precisa já ter sudo.' },
          ],
        },
        {
          pergunta: 'Colocou no grupo. O sudo ainda falha. Por quê?',
          opcoes: [
            { cmd: 'sair e entrar de novo, e então: groups', saida: 'marina sudo', nota: 'Os grupos são lidos no login. A sessão antiga não sabia do grupo novo.', certa: true },
            { cmd: 'sudo reboot', saida: '', nota: 'Funcionaria, mas não precisa reiniciar o servidor: basta uma sessão nova.' },
          ],
        },
      ],
      causa: 'Na instalação foi definida uma senha de root. Nesse caso, o instalador do Debian não coloca o usuário comum no grupo sudo.',
      solucao: ['su - -c "usermod -aG sudo marina"   # no Rocky: wheel', 'sair e entrar de novo', 'groups   # confirmar', 'sudo -v   # testar'],
    },
  ],
  cola: [
    ['sha256sum arquivo.iso', 'calcular o hash da ISO'],
    ['sha256sum -c SHA256SUMS --ignore-missing', 'conferir contra o arquivo publicado'],
    ['cat /etc/os-release', 'o sistema instalado'],
    ['ip -br a', 'IPs das placas de rede'],
    ['timedatectl · sudo timedatectl set-timezone America/Sao_Paulo', 'hora e fuso'],
    ['groups', 'em que grupos você está'],
    ['sudo usermod -aG sudo marina', 'dar sudo no Debian (no Rocky: wheel)'],
    ['sudo apt update && sudo apt upgrade · sudo dnf upgrade', 'atualizar tudo'],
  ],
  quiz: [
    { texto: 'Vai instalar um servidor de produção hoje, da família Red Hat. Qual a melhor escolha?', opcoes: ['Fedora, a mais nova', 'Rocky 10', 'Rocky 9, porque é mais testada', 'Qualquer uma, tanto faz'], certa: 1, explica: 'O Rocky 10 tem suporte até 2035. O 9 ainda é seguro, mas termina antes, e o Fedora muda todo ano.' },
    { texto: 'O sha256sum da ISO baixada é diferente do publicado. O que fazer?', opcoes: ['Instalar assim mesmo', 'Baixar de novo', 'Renomear o arquivo', 'Usar outro programa de hash'], certa: 1, explica: 'O arquivo está corrompido ou foi alterado. Qualquer diferença, mesmo de um bit, muda o hash inteiro.' },
    { texto: 'Por que separar o /var numa instalação de servidor?', opcoes: ['Deixa o boot mais rápido', 'Se logs ou dados enchem o /var, a raiz continua com espaço', 'É obrigatório no LVM', 'Para o SSH funcionar'], certa: 1, explica: 'Logs e bancos crescem em /var. Separado, ele pode encher sem derrubar o sistema.' },
    { texto: 'O que instalar num servidor que será administrado pela rede?', opcoes: ['Ambiente gráfico', 'Servidor SSH e utilitários padrão', 'Nada', 'Todos os pacotes disponíveis'], certa: 1, explica: 'O mínimo necessário: menos coisas para atualizar e menos portas de entrada.' },
  ],
}
