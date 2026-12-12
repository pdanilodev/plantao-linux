import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaSistema } from './praticaShell'
import type { Aula } from './tipos'

// ---------- o caminho de um pacote ----------

const ETAPAS = [
  { id: 'repo', nome: 'Repositórios', cmd: 'cat /etc/apt/sources.list.d/debian.sources', saida: 'Types: deb\nURIs: http://deb.debian.org/debian\nSuites: bookworm bookworm-updates\nComponents: main\nSigned-By: /usr/share/keyrings/debian-archive-keyring.gpg', nota: 'Os pacotes vêm de servidores da distribuição, os repositórios. A lista deles fica em /etc/apt. A chave (Signed-By) garante que o pacote veio mesmo de lá, sem alteração.' },
  { id: 'indice', nome: 'Índice', cmd: 'sudo apt update', saida: 'Hit:1 http://deb.debian.org/debian bookworm InRelease\nGet:2 http://security.debian.org bookworm-security InRelease [48.0 kB]\nFetched 289 kB in 1s\nReading package lists... Done\n3 packages can be upgraded.', nota: 'O update não atualiza nada instalado: só baixa a lista do que existe nos repositórios e em que versão. Sem isso, o apt pede versões que já não existem e dá 404.' },
  { id: 'deps', nome: 'Dependências', cmd: 'sudo apt install nginx', saida: 'The following additional packages will be installed:\n  nginx-common libnginx-mod-http-geoip2 libnginx-mod-stream\nThe following NEW packages will be installed:\n  libnginx-mod-http-geoip2 libnginx-mod-stream nginx nginx-common', nota: 'Um pacote quase nunca vem sozinho: o apt calcula tudo de que ele depende e instala junto. É por isso que não se instala software baixando .deb solto da internet.' },
  { id: 'arquivos', nome: 'Arquivos', cmd: 'dpkg -L nginx-common | head -6', saida: '/etc/nginx/nginx.conf\n/etc/nginx/sites-available/default\n/lib/systemd/system/nginx.service\n/usr/share/doc/nginx-common\n/var/www/html/index.nginx-debian.html\n/var/log/nginx', nota: 'Os arquivos do pacote vão para os lugares certos da hierarquia: programa em /usr, configuração em /etc, unit do systemd em /lib/systemd. O gerenciador guarda a lista, para poder remover tudo depois.' },
  { id: 'servico', nome: 'Serviço', cmd: 'systemctl is-active nginx', saida: 'active', nota: 'No Debian, pacotes de serviço já sobem e ficam habilitados no boot. No Rocky, não: depois do dnf install, é preciso systemctl enable --now.' },
]

function Caminho() {
  const [i, setI] = useState(0)
  const e = ETAPAS[i]
  return (
    <div className="vis caminho-pacote">
      <ol className="cp-trilho">
        {ETAPAS.map((x, k) => (
          <li key={x.id}>
            <button className={`${k === i ? 'ativo' : ''} ${k < i ? 'feito' : ''}`} onClick={() => setI(k)}><span>{k + 1}</span>{x.nome}</button>
          </li>
        ))}
      </ol>
      <pre className="tela-mini">{`$ ${e.cmd}\n${e.saida}`}</pre>
      <p className="lab-evento">{e.nota}</p>
      <div className="lab-eventos"><button className="botao pequeno" disabled={i === 0} onClick={() => setI(i - 1)}>← Voltar</button><button className="botao pequeno principal" disabled={i === ETAPAS.length - 1} onClick={() => setI(i + 1)}>Próxima etapa →</button></div>
    </div>
  )
}

// ---------- tradutor apt ↔ dnf ----------

const ACOES = [
  { o: 'atualizar a lista de pacotes', d: 'sudo apt update', r: 'sudo dnf makecache', n: 'O dnf atualiza a lista sozinho quando ela fica velha; raramente você roda isso na mão.' },
  { o: 'instalar', d: 'sudo apt install nginx', r: 'sudo dnf install nginx', n: 'No Rocky o serviço não sobe sozinho: sudo systemctl enable --now nginx.' },
  { o: 'procurar', d: 'apt search editor', r: 'dnf search editor', n: '' },
  { o: 'detalhes de um pacote', d: 'apt show nginx', r: 'dnf info nginx', n: '' },
  { o: 'atualizar tudo', d: 'sudo apt update && sudo apt upgrade', r: 'sudo dnf upgrade', n: 'Em produção, atualize primeiro num servidor de teste.' },
  { o: 'remover', d: 'sudo apt remove nginx', r: 'sudo dnf remove nginx', n: 'No Debian, apt purge remove também os arquivos de configuração.' },
  { o: 'listar o que está instalado', d: 'dpkg -l', r: 'rpm -qa', n: '' },
  { o: 'de que pacote veio este arquivo?', d: 'dpkg -S /usr/bin/htop', r: 'rpm -qf /usr/bin/htop', n: 'Útil para descobrir quem instalou um programa ou uma configuração.' },
  { o: 'histórico do que foi instalado', d: 'less /var/log/apt/history.log', r: 'dnf history', n: 'O dnf history permite até desfazer uma transação: dnf history undo 12.' },
]

function Tradutor() {
  const [i, setI] = useState(1)
  const a = ACOES[i]
  return (
    <div className="vis tradutor">
      <div className="cam-exemplos">{ACOES.map((x, k) => <button key={x.o} className={i === k ? 'ativo' : ''} onClick={() => setI(k)}>{x.o}</button>)}</div>
      <div className="tr-lado">
        <div><span className="rotulo">Debian / Ubuntu</span><code>{a.d}</code></div>
        <div><span className="rotulo">Rocky / RHEL</span><code>{a.r}</code></div>
      </div>
      {a.n && <p className="vis-nota">{a.n}</p>}
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaSistema({
  abertura: 'Precisam do htop no servidor de aplicação. Instale do jeito certo e descubra de onde vêm as coisas.',
  host: 'app-02',
  indiceAtualizado: false,
  repositorio: {
    htop: { versao: '3.2.2-2', resumo: 'interactive processes viewer', deps: ['libnl-3-200'], arquivos: ['/usr/bin/htop'] },
    'libnl-3-200': { versao: '3.7.0-0.2+b1', resumo: 'library for dealing with netlink sockets' },
    nginx: { versao: '1.22.1-9', resumo: 'small, powerful, scalable web/proxy server', deps: ['nginx-common'] },
    'nginx-common': { versao: '1.22.1-9', resumo: 'small, powerful, scalable web/proxy server - common files', arquivos: ['/etc/nginx/nginx.conf'] },
    btop: { versao: '1.2.13-1', resumo: 'modern and colorful command line resource monitor' },
    openssh: { versao: '1:9.2p1-2', resumo: 'secure shell (SSH) client and server', arquivos: ['/usr/sbin/sshd'] },
  },
  instalados: { 'openssh-server': '1:9.2p1-2+deb12u3', nginx: '1.22.1-9', 'nginx-common': '1.22.1-9', bash: '5.2.15-2+b7' },
  tarefas: [
    { texto: 'Procure pacotes de monitor de processos', comando: 'apt search processes', combina: /^apt(-cache)?\s+search\s+/ },
    { texto: 'Tente instalar o htop', comando: 'sudo apt install htop', combina: /^sudo\s+apt(-get)?\s+install\s+.*htop/ },
    { texto: 'Atualize a lista de pacotes', comando: 'sudo apt update', combina: /^sudo\s+apt(-get)?\s+update/ },
    { texto: 'Instale de novo', comando: 'sudo apt install htop', combina: /^sudo\s+apt(-get)?\s+install\s+.*htop/ },
    { texto: 'Confira que está instalado', comando: 'dpkg -l | grep htop', combina: /^(dpkg\s+-l|apt\s+list\s+--installed)/ },
    { texto: 'Descubra de que pacote veio o /etc/nginx/nginx.conf', comando: 'dpkg -S /etc/nginx/nginx.conf', combina: /^dpkg\s+-S\s+\/etc\/nginx\/nginx\.conf/ },
  ],
})

export const aulaPacotes: Aula = {
  id: 'pacotes',
  numero: 3,
  titulo: 'Pacotes',
  resumo: 'Instalar, atualizar e remover programas sem quebrar o sistema, no Debian e no Rocky.',
  aprende: ['repositórios e chaves', 'apt update x apt upgrade', 'dependências', 'dpkg e rpm', 'apt e dnf lado a lado'],
  minutos: 10,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M12 3 4 7v10l8 4 8-4V7z" /><path d="m4 7 8 4 8-4M12 11v10M8 5l8 4" /></svg>
  ),
  antes: ['sudo'],
  secoes: [
    { id: 'caminho', titulo: 'Do repositório até rodar', conteudo: (<><p>Num servidor Linux, programas não se baixam de sites: vêm de <b>pacotes</b>, por um gerenciador. Siga o caminho do nginx:</p><Caminho /></>) },
    { id: 'tradutor', titulo: 'apt e dnf, lado a lado', conteudo: (<><p>As duas famílias fazem as mesmas coisas com comandos diferentes. Escolha o que quer fazer:</p><Tradutor /></>) },
    {
      id: 'cuidados', titulo: 'O que pode dar errado',
      conteudo: (
        <Classificar
          instrucao="Qual comando resolve?"
          grupos={[
            { id: 'update', nome: 'apt update', cor: '#7DA3C8' },
            { id: 'configure', nome: 'dpkg --configure -a', cor: '#F2C14E' },
            { id: 'espere', nome: 'esperar o outro terminar', cor: '#5FC48A' },
            { id: 'repo', nome: 'adicionar o repositório', cor: '#FF6B1A' },
          ]}
          itens={[
            { texto: 'apt install dá "404 Not Found" ao baixar', grupo: 'update', explica: 'A lista está velha e aponta para uma versão que o repositório já trocou.' },
            { texto: '"E: dpkg was interrupted, you must manually run dpkg --configure -a"', grupo: 'configure', explica: 'Uma instalação foi interrompida no meio (conexão caiu, Ctrl+C). O dpkg termina o que ficou pela metade.' },
            { texto: '"Could not get lock /var/lib/dpkg/lock-frontend… held by process 1823 (unattended-upgr)"', grupo: 'espere', explica: 'As atualizações automáticas estão rodando. Espere: matar o processo pode deixar pacotes quebrados.' },
            { texto: 'No Rocky, "No match for argument: htop"', grupo: 'repo', explica: 'O htop está no EPEL, um repositório extra: sudo dnf install epel-release, depois o htop.' },
          ]}
        />
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Gerenciador', 'apt (por cima do dpkg)', 'dnf (por cima do rpm)'],
    ['Formato do pacote', '.deb', '.rpm'],
    ['Lista de repositórios', '/etc/apt/sources.list.d/', '/etc/yum.repos.d/'],
    ['Repositório extra comum', 'backports', 'EPEL (sudo dnf install epel-release)'],
    ['Serviço sobe ao instalar?', 'sim, e fica habilitado', 'não: systemctl enable --now'],
    ['Atualizações automáticas de segurança', 'unattended-upgrades', 'dnf-automatic'],
  ],
  investigacoes: [
    {
      titulo: 'O apt dá 404',
      sintoma: 'Fui instalar o htop no servidor novo e deu erro 404. Será que o repositório do Debian caiu?',
      quem: 'Rafael, estagiário',
      etapas: [
        {
          pergunta: 'O que a mensagem diz?',
          opcoes: [
            { cmd: 'sudo apt install htop', saida: 'E: Failed to fetch http://deb.debian.org/debian/pool/main/h/htop/htop_3.2.1-1_amd64.deb  404  Not Found\nE: Unable to fetch some archives, maybe run apt-get update or try with --fix-missing?', nota: 'Ele pediu a versão 3.2.1-1, que o repositório já trocou pela 3.2.2-2. A própria mensagem sugere o apt-get update.', certa: true },
          ],
        },
        {
          pergunta: 'Qual o próximo passo?',
          opcoes: [
            { cmd: 'sudo apt update && sudo apt install htop', saida: 'Get:1 http://deb.debian.org/debian bookworm InRelease\nReading package lists... Done\nSetting up htop (3.2.2-2) ...', nota: 'Com a lista atualizada, ele pede a versão que existe. Num servidor recém-criado, o primeiro comando é sempre apt update.', certa: true },
            { cmd: 'wget http://…/htop_3.2.2-2_amd64.deb && sudo dpkg -i htop_*.deb', saida: 'dpkg: dependency problems prevent configuration of htop:\n htop depends on libnl-3-200; however:\n  Package libnl-3-200 is not installed.', nota: 'Baixar o .deb na mão pula a resolução de dependências. Evite.' },
          ],
        },
      ],
      causa: 'A lista de pacotes do servidor estava velha (a imagem foi criada semanas antes) e apontava para uma versão que não existe mais no repositório.',
      solucao: ['sudo apt update', 'sudo apt install htop'],
    },
  ],
  cola: [
    ['sudo apt update', 'atualizar a lista (Debian)'],
    ['sudo apt install pacote', 'instalar com as dependências'],
    ['sudo apt upgrade', 'atualizar o que está instalado'],
    ['apt search termo  ·  apt show pacote', 'procurar · detalhes'],
    ['dpkg -l | grep nome  ·  dpkg -S arquivo', 'está instalado? · de que pacote é'],
    ['sudo dnf install pacote  ·  dnf upgrade', 'o mesmo no Rocky'],
    ['rpm -qa | grep nome  ·  rpm -qf arquivo', 'consultas no Rocky'],
    ['sudo dpkg --configure -a', 'terminar instalação interrompida'],
  ],
  quiz: [
    { texto: 'O que faz "apt update"?', opcoes: ['Atualiza todos os programas', 'Baixa a lista de pacotes disponíveis', 'Atualiza o kernel', 'Remove pacotes velhos'], certa: 1, explica: 'Quem atualiza os programas instalados é o apt upgrade.' },
    { texto: 'Por que não instalar programas baixando .deb ou .rpm soltos da internet?', opcoes: ['São mais lentos', 'Pulam as dependências, a assinatura e as atualizações automáticas', 'Não funcionam', 'Ocupam mais espaço'], certa: 1, explica: 'Pelo repositório, o gerenciador confere a origem, resolve dependências e mantém o programa atualizado.' },
    { texto: 'Qual o equivalente de "dpkg -S /usr/bin/htop" no Rocky?', opcoes: ['rpm -qa htop', 'rpm -qf /usr/bin/htop', 'dnf search htop', 'dnf info /usr/bin/htop'], certa: 1, explica: '-qf: query file, a qual pacote pertence este arquivo.' },
    { texto: 'Instalou o nginx no Rocky com dnf. O site não responde. O mais provável:', opcoes: ['A instalação falhou', 'O serviço não foi iniciado nem habilitado', 'Falta reiniciar a máquina', 'O nginx não existe no Rocky'], certa: 1, explica: 'No Rocky: sudo systemctl enable --now nginx.' },
  ],
}
