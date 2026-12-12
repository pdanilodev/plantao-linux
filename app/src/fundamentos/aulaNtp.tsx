import { useState } from 'react'
import { praticaRede } from './praticaShell'
import type { Aula } from './tipos'

// ---------- o que quebra com o relógio errado ----------

const MARCAS = [0, 2, 45, 90, 400, 3600, 7200, 86400 * 2]
const rotulo = (s: number) => (s === 0 ? 'certo' : s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : s < 86400 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} dias`)

const EFEITOS = [
  { a: 1, nome: 'Logs de servidores diferentes', o: 'ficam fora de ordem: o efeito aparece antes da causa' },
  { a: 60, nome: 'Código de 2FA (TOTP)', o: 'o código muda a cada 30 s; com mais de uma janela de diferença, "código inválido"' },
  { a: 300, nome: 'Kerberos e Active Directory', o: 'acima de 5 minutos: "Clock skew too great", ninguém entra no domínio' },
  { a: 3600, nome: 'Agendamentos e backups', o: 'o cron roda na hora errada; a janela de backup invade o horário comercial' },
  { a: 86400, nome: 'Certificados TLS', o: 'um certificado recém-renovado parece "do futuro": certificate is not yet valid' },
]

function Relogio() {
  const [i, setI] = useState(2)
  const s = MARCAS[i]
  return (
    <div className="vis relogio-vis">
      <div className="rl-topo">
        <span>Relógio do servidor atrasado em</span>
        <b>{rotulo(s)}</b>
      </div>
      <input type="range" min={0} max={MARCAS.length - 1} value={i} onChange={(e) => setI(Number(e.target.value))} aria-label="Atraso do relógio" />
      <ul className="rl-efeitos">
        {EFEITOS.map((e) => (
          <li key={e.nome} className={s >= e.a ? 'quebra' : ''}>
            <i />
            <b>{e.nome}</b>
            <span>{s >= e.a ? e.o : 'ok'}</span>
          </li>
        ))}
      </ul>
      <p className="vis-nota">O NTP mantém todos os relógios a poucos milissegundos da hora certa. Sem ele, um relógio comum de servidor anda alguns segundos por dia, e depois de um snapshot restaurado pode voltar horas.</p>
    </div>
  )
}

// ---------- logs com relógio errado ----------

const EVENTOS = [
  { t: 2, host: 'db-01', msg: 'checkpoint demorou 12 s, disco saturado' },
  { t: 5, host: 'db-01', msg: 'FATAL: sorry, too many clients already' },
  { t: 6, host: 'app-01', msg: 'erro 500: timeout esperando o banco' },
  { t: 20, host: 'app-01', msg: 'alerta: taxa de erro em 30%' },
]

function LogsMisturados() {
  const [certo, setCerto] = useState(false)
  const ajuste = (h: string) => (h === 'db-01' && !certo ? 180 : 0)
  const lista = EVENTOS.map((e) => ({ ...e, seg: e.t + ajuste(e.host) })).sort((x, y) => x.seg - y.seg)
  const hh = (seg: number) => `09:${String(14 + Math.floor(seg / 60)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`
  return (
    <div className="vis logs-mix">
      <div className="cam-exemplos">
        <button className={!certo ? 'ativo' : ''} onClick={() => setCerto(false)}>db-01 com o relógio 3 min adiantado</button>
        <button className={certo ? 'ativo' : ''} onClick={() => setCerto(true)}>os dois sincronizados por NTP</button>
      </div>
      <ol className="lg-linhas">
        {lista.map((e) => (
          <li key={e.msg} className={e.host === 'db-01' ? 'db' : 'app'}>
            <code>{hh(e.seg)}</code><span className="lg-host">{e.host}</span><span>{e.msg}</span>
          </li>
        ))}
      </ol>
      <p className={`lab-evento ${certo ? '' : 'ruim'}`}>
        {certo
          ? 'Agora a história faz sentido: o disco do banco travou, as conexões acabaram, e só então a aplicação começou a dar erro.'
          : 'Juntando os logs pela hora, parece que a aplicação quebrou primeiro e derrubou o banco. Alguém vai passar a tarde investigando o lugar errado.'}
      </p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaRede({
  abertura: 'Desde ontem, o 2FA do sistema interno diz "código inválido" para todo mundo. O servidor de autenticação é o auth-01 (Debian). Na rede da empresa, só o ntp.acme.cloud responde NTP.',
  host: 'auth-01',
  relogio: { atraso: 412.3, fuso: 'Etc/UTC', ntp: true },
  resolv: ['nameserver 10.0.2.3'],
  mundo: { '10.0.2.3': { nome: 'dns-interno', dns: true, ms: 0.5, portas: [53] }, '10.0.2.4': { nome: 'ntp.acme.cloud', ntp: true, ms: 0.4 } },
  zonas: { 'ntp.acme.cloud': { A: ['10.0.2.4'] }, '2.debian.pool.ntp.org': { A: ['162.159.200.1'] } },
  tarefas: [
    { texto: 'Veja o estado do relógio', comando: 'timedatectl', combina: /^timedatectl(\s+status)?$/ },
    { texto: 'Veja de quem o chrony está tentando pegar a hora', comando: 'chronyc sources', combina: /^chronyc\s+sources/ },
    { texto: 'Leia a configuração do chrony', comando: 'cat /etc/chrony/chrony.conf', combina: /^(cat|less|grep.*)\s+.*\/etc\/chrony\/chrony\.conf/ },
    { texto: 'Troque o pool da internet pelo servidor interno', comando: "sudo sed -i 's/^pool .*/server ntp.acme.cloud iburst/' /etc/chrony/chrony.conf", combina: /ntp\.acme\.cloud.*chrony\.conf/ },
    { texto: 'Reinicie o chrony para ler a configuração', comando: 'sudo systemctl restart chrony', combina: /^sudo\s+systemctl\s+restart\s+chronyd?/ },
    { texto: 'Confira a sincronização', comando: 'chronyc tracking', combina: /^chronyc\s+(tracking|sources)/ },
    { texto: 'Acerte o fuso para o horário de Brasília', comando: 'sudo timedatectl set-timezone America/Sao_Paulo', combina: /^sudo\s+timedatectl\s+set-timezone\s+America\/Sao_Paulo/ },
    { texto: 'Veja a hora final', comando: 'timedatectl', combina: /^(timedatectl|date)/ },
  ],
})

export const aulaNtp: Aula = {
  id: 'ntp',
  numero: 5,
  titulo: 'NTP e hora',
  resumo: 'Por que um relógio errado derruba login, certificado e log.',
  aprende: ['o que quebra com a hora errada', 'timedatectl e fuso horário', 'chrony: fontes e sincronização', 'UTC no servidor, fuso na tela'],
  minutos: 9,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9 2.5h6M12 2.5V5" /></svg>
  ),
  antes: ['dns'],
  secoes: [
    { id: 'importa', titulo: 'Quanto custa um relógio errado', conteudo: (<><p>A hora parece detalhe até o dia em que ela está errada. Arraste e veja o que vai quebrando:</p><Relogio /></>) },
    { id: 'logs', titulo: 'Os logs mentem', conteudo: (<><p>No plantão, você junta logs de várias máquinas para entender o que aconteceu primeiro. Se um relógio estiver errado, a ordem fica errada:</p><LogsMisturados /></>) },
    {
      id: 'ferramentas', titulo: 'Quem cuida da hora',
      conteudo: (
        <>
          <p>O <b>chrony</b> é o cliente NTP padrão no Debian e no Rocky. Ele conversa com um ou mais servidores e corrige o relógio aos poucos (ou de uma vez, quando a diferença é grande, por causa do <code>makestep</code>). O <code>timedatectl</code> mostra e muda o fuso.</p>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><code>timedatectl</code></td><td>hora local, UTC, fuso e se o relógio está sincronizado</td></tr>
              <tr><td><code>chronyc sources</code></td><td>as fontes: <code>^*</code> é a escolhida, <code>^?</code> é uma que não responde</td></tr>
              <tr><td><code>chronyc tracking</code></td><td>a diferença atual para a hora certa (<i>System time</i>)</td></tr>
              <tr><td><code>server</code> / <code>pool</code> no chrony.conf</td><td>de quem pegar a hora; <code>iburst</code> acelera a primeira sincronização</td></tr>
              <tr><td><code>timedatectl set-timezone</code></td><td>muda só a forma de mostrar; a hora interna continua em UTC</td></tr>
            </tbody>
          </table>
          <p className="vis-nota">Muita empresa deixa os servidores em UTC e converte só na tela. Assim, logs de máquinas em regiões diferentes já ficam comparáveis.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Serviço', 'chrony', 'chronyd'],
    ['Configuração', '/etc/chrony/chrony.conf', '/etc/chrony.conf'],
    ['Pool padrão', '2.debian.pool.ntp.org', '2.rocky.pool.ntp.org'],
    ['Instalação mínima', 'pode vir com systemd-timesyncd no lugar', 'chrony já vem instalado'],
    ['Liberar NTP no firewall (servidor)', 'ufw allow 123/udp', 'firewall-cmd --add-service=ntp --permanent'],
  ],
  investigacoes: [
    {
      titulo: 'Só um servidor não entra no domínio',
      sintoma: 'O app-07 foi restaurado de um snapshot ontem. Desde então, ninguém consegue logar nele com o usuário do Active Directory. Nos outros servidores funciona.',
      quem: 'Juliana, infraestrutura',
      etapas: [
        {
          pergunta: 'O que o Kerberos reclama?',
          opcoes: [
            { cmd: 'kinit juliana@ACME.CLOUD', saida: 'kinit: Clock skew too great while getting initial credentials', nota: 'O Kerberos não aceita mais de 5 minutos de diferença entre a máquina e o controlador de domínio.', certa: true },
            { cmd: 'getent passwd juliana', saida: '', nota: 'Sem resposta: o usuário do AD não aparece, mas isso é consequência. A mensagem do kinit é mais direta.' },
          ],
        },
        {
          pergunta: 'Quanto o relógio está errado, e por quê?',
          opcoes: [
            { cmd: 'timedatectl', saida: '               Local time: Fri 2026-12-11 22:47:10 -03\n           Universal time: Sat 2026-12-12 01:47:10 UTC\n                Time zone: America/Sao_Paulo (-03, -0300)\nSystem clock synchronized: no\n              NTP service: inactive', nota: 'O relógio está quase 11 horas atrasado (o horário do snapshot) e o NTP está desligado.', certa: true },
          ],
        },
        {
          pergunta: 'Por que o NTP não corrigiu?',
          opcoes: [
            { cmd: 'systemctl status chronyd', saida: '○ chronyd.service - NTP client/server\n     Loaded: loaded (/usr/lib/systemd/system/chronyd.service; disabled; preset: enabled)\n     Active: inactive (dead)', nota: 'Alguém desabilitou o chronyd na imagem de origem. Restaurado, o servidor ficou com a hora do snapshot.', certa: true },
          ],
        },
      ],
      causa: 'O servidor voltou de um snapshot com a hora antiga e o chronyd desabilitado. Com mais de 5 minutos de diferença, o Kerberos recusa qualquer login do domínio.',
      solucao: ['sudo timedatectl set-ntp true   # liga e habilita o chronyd', 'chronyc tracking   # conferir', 'kinit juliana@ACME.CLOUD'],
    },
  ],
  cola: [
    ['timedatectl', 'hora, fuso e sincronização'],
    ['sudo timedatectl set-timezone America/Sao_Paulo', 'mudar o fuso'],
    ['sudo timedatectl set-ntp true', 'ligar o NTP'],
    ['chronyc sources', 'fontes (^* = em uso, ^? = sem resposta)'],
    ['chronyc tracking', 'quanto o relógio está fora'],
    ['sudo chronyc makestep', 'corrigir de uma vez, sem esperar'],
    ['date -u', 'a hora em UTC'],
  ],
  quiz: [
    { texto: 'Em "chronyc sources", o que significa ^? na frente de um servidor?', opcoes: ['É a fonte em uso', 'A fonte não está respondendo', 'É um servidor IPv6', 'A hora dele está adiantada'], certa: 1, explica: '^* é a escolhida; ^? é uma fonte sem resposta (rede, firewall, DNS).' },
    { texto: 'Mudar o fuso com timedatectl set-timezone altera a hora interna (UTC) do sistema?', opcoes: ['Sim', 'Não, só a forma de mostrar'], certa: 1, explica: 'O relógio continua em UTC; o fuso só converte na exibição.' },
    { texto: 'Login no Active Directory falha com "Clock skew too great". Primeiro passo:', opcoes: ['Resetar a senha', 'timedatectl', 'Reiniciar o sssd', 'Reinstalar o Kerberos'], certa: 1, explica: 'A mensagem já diz: o relógio está fora mais que o permitido (5 min).' },
    { texto: 'Por que comparar logs de servidores diferentes exige NTP?', opcoes: ['Para os logs ocuparem menos espaço', 'Para a ordem dos eventos ser a real', 'Porque o journal exige', 'Não exige'], certa: 1, explica: 'Com relógios diferentes, o efeito pode aparecer antes da causa.' },
  ],
}
