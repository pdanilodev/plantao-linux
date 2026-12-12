import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaRede } from './praticaShell'
import type { Aula } from './tipos'

// ---------- resolução passo a passo ----------

const PASSOS = [
  { quem: 'navegador', pergunta: 'Qual o IP de loja.acme.cloud?', resposta: '', nota: 'Um programa precisa de um IP para conectar. Ele pede ao sistema, que segue a ordem do /etc/nsswitch.conf: primeiro arquivos, depois DNS.' },
  { quem: '/etc/hosts', pergunta: '', resposta: 'não tenho', nota: 'O /etc/hosts é consultado antes de qualquer DNS. Uma linha esquecida aqui vence a internet inteira.' },
  { quem: 'resolvedor (do resolv.conf)', pergunta: 'loja.acme.cloud?', resposta: 'não sei ainda, vou descobrir', nota: 'O servidor do /etc/resolv.conf (o resolvedor) faz o trabalho pesado. Se ele já tiver a resposta em cache, para aqui.', cache: true },
  { quem: 'servidor raiz (.)', pergunta: 'loja.acme.cloud?', resposta: 'não sei, mas quem cuida de .cloud é a.nic.cloud', nota: 'Os servidores raiz só sabem quem cuida de cada terminação (.com, .br, .cloud).' },
  { quem: 'servidor do .cloud', pergunta: 'loja.acme.cloud?', resposta: 'quem cuida de acme.cloud é ns1.acme.cloud', nota: 'O servidor da terminação aponta para o servidor autoritativo do domínio, o que tem a resposta de verdade.' },
  { quem: 'ns1.acme.cloud (autoritativo)', pergunta: 'loja.acme.cloud?', resposta: 'CNAME lb.acme.cloud, que é A 203.0.113.10, TTL 300', nota: 'A resposta oficial, com um TTL: por quantos segundos ela pode ficar em cache.' },
  { quem: 'navegador', pergunta: '', resposta: '203.0.113.10', nota: 'O resolvedor guarda a resposta por 300 segundos e devolve. Só agora o navegador abre a conexão.' },
]

function Resolucao() {
  const [i, setI] = useState(0)
  const [cache, setCache] = useState(false)
  const pulados = cache ? [3, 4, 5] : []
  const p = PASSOS[i]
  const avancar = () => { let k = i + 1; while (pulados.includes(k)) k++; setI(Math.min(k, PASSOS.length - 1)) }
  return (
    <div className="vis resolucao">
      <label className="rs-cache"><input type="checkbox" checked={cache} onChange={(e) => { setCache(e.target.checked); setI(0) }} /> segunda consulta (a resposta já está no cache)</label>
      <ol className="rs-cadeia">
        {PASSOS.map((x, k) => (
          <li key={k} className={`${k === i ? 'ativo' : ''} ${k < i && !pulados.includes(k) ? 'feito' : ''} ${pulados.includes(k) ? 'pulado' : ''}`}>
            <b>{x.quem}</b>
            {x.pergunta && k <= i && !pulados.includes(k) && <span className="rs-perg">→ {x.pergunta}</span>}
            {x.resposta && k <= i && !pulados.includes(k) && <span className="rs-resp">← {cache && k === 2 ? 'tenho no cache: 203.0.113.10 (faltam 212 s)' : x.resposta}</span>}
          </li>
        ))}
      </ol>
      <p className="lab-evento">{cache && i === 2 ? 'Com cache, o resolvedor responde na hora, sem falar com mais ninguém. É por isso que mudanças de DNS demoram a "pegar": cada resolvedor só pergunta de novo quando o TTL acaba.' : p.nota}</p>
      <div className="lab-eventos"><button className="botao pequeno" onClick={() => setI(0)}>Recomeçar</button><button className="botao pequeno principal" disabled={i === PASSOS.length - 1} onClick={avancar}>Próximo passo →</button></div>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaRede({
  abertura: '"O site não abre, mas por IP funciona." Hora de olhar o DNS do servidor de aplicação.',
  host: 'app-04',
  interfaces: [{ nome: 'enp0s3', ip: '10.0.2.15/24', mac: '08:00:27:3c:44:10' }],
  resolv: ['# configurado na mão em 2023', 'nameserver 10.0.2.9'],
  hosts: '127.0.0.1\tlocalhost\n127.0.1.1\tapp-04\n',
  mundo: { '203.0.113.10': { nome: 'lb.acme.cloud', ms: 18, portas: [80, 443] }, '10.0.2.3': { nome: 'dns-interno', ms: 0.5, dns: true, portas: [53] }, '10.0.2.80': { nome: 'homolog', ms: 0.7, portas: [80] } },
  zonas: { 'loja.acme.cloud': { CNAME: 'lb.acme.cloud', ttl: 300 }, 'lb.acme.cloud': { A: ['203.0.113.10'], ttl: 60 }, 'acme.cloud': { MX: ['10 mail.acme.cloud', '20 mail2.acme.cloud'], TXT: ['v=spf1 mx include:_spf.google.com -all'], NS: ['ns1.acme.cloud'] } },
  tarefas: [
    { texto: 'Teste o site por nome', comando: 'ping -c 1 loja.acme.cloud', combina: /^(ping|curl|dig|host)\s+.*loja\.acme\.cloud/ },
    { texto: 'Veja qual DNS o servidor usa', comando: 'cat /etc/resolv.conf', combina: /resolv\.conf|resolvectl/ },
    { texto: 'Pergunte direto a um DNS que funciona', comando: 'dig @10.0.2.3 loja.acme.cloud', combina: /^dig\s+.*@\S+.*loja|^dig\s+.*loja.*@\S+/ },
    { texto: 'Troque o resolv.conf para o DNS interno 10.0.2.3', comando: "echo 'nameserver 10.0.2.3' | sudo tee /etc/resolv.conf", combina: /nameserver\s+10\.0\.2\.3.*tee\s+(-a\s+)?\/etc\/resolv\.conf|sed\s+.*resolv\.conf/ },
    { texto: 'Veja os servidores de e-mail do domínio', comando: 'dig +short MX acme.cloud', combina: /^(dig|host)\s+.*(MX|mx)/ },
    { texto: 'Aponte homolog.acme.cloud para 10.0.2.80 só nesta máquina', comando: "echo '10.0.2.80 homolog.acme.cloud' | sudo tee -a /etc/hosts", combina: /10\.0\.2\.80\s+homolog.*tee\s+-a\s+\/etc\/hosts/ },
    { texto: 'Confira como o sistema resolve agora', comando: 'getent hosts homolog.acme.cloud', combina: /^(getent\s+hosts|ping)\s+.*homolog/ },
  ],
})

export const aulaDns: Aula = {
  id: 'dns',
  numero: 3,
  titulo: 'DNS',
  resumo: 'Como um nome vira IP, onde isso pode quebrar, e por que "é sempre o DNS".',
  aprende: ['a resolução passo a passo', '/etc/hosts e /etc/resolv.conf', 'dig e host', 'registros A, AAAA, CNAME, MX e TXT', 'TTL e cache'],
  minutos: 12,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></svg>
  ),
  antes: ['redes'],
  secoes: [
    { id: 'passo', titulo: 'Um nome virando IP', conteudo: (<><p>Toda vez que um programa usa um nome, acontece uma pequena corrida de perguntas. Siga uma consulta, e depois a mesma com cache:</p><Resolucao /></>) },
    {
      id: 'registros', titulo: 'Os tipos de registro',
      conteudo: (
        <Classificar
          instrucao="Que registro responde?"
          grupos={[
            { id: 'A', nome: 'A / AAAA', cor: '#FF6B1A' },
            { id: 'CNAME', nome: 'CNAME', cor: '#7DA3C8' },
            { id: 'MX', nome: 'MX', cor: '#5FC48A' },
            { id: 'TXT', nome: 'TXT', cor: '#F2C14E' },
          ]}
          itens={[
            { texto: 'Qual o IP de loja.acme.cloud?', grupo: 'A', explica: 'A para IPv4, AAAA para IPv6.' },
            { texto: 'www.acme.cloud é só outro nome para acme.cloud', grupo: 'CNAME', explica: 'Um apelido: aponta para outro nome, que tem o A.' },
            { texto: 'Para qual servidor entregar e-mails de @acme.cloud?', grupo: 'MX', explica: 'Com prioridade: o número menor é tentado primeiro.' },
            { texto: 'Provar ao Google que o domínio é seu, ou dizer quem pode mandar e-mail por ele (SPF)', grupo: 'TXT', explica: 'Texto livre, usado para verificações e políticas.' },
          ]}
        />
      ),
    },
    {
      id: 'ferramentas', titulo: 'Arquivos e ferramentas',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>/etc/hosts</code></td><td>nomes fixos desta máquina; vence o DNS</td></tr>
            <tr><td><code>/etc/resolv.conf</code></td><td>qual servidor DNS perguntar (nameserver)</td></tr>
            <tr><td><code>dig nome</code> · <code>dig +short nome</code></td><td>pergunta ao DNS e mostra a resposta completa, com TTL e servidor</td></tr>
            <tr><td><code>dig @1.1.1.1 nome</code></td><td>pergunta a um servidor específico: separa "o DNS está errado" de "o meu resolvedor está errado"</td></tr>
            <tr><td><code>getent hosts nome</code></td><td>resolve como os programas resolvem, passando pelo /etc/hosts</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Resolvedor local', 'systemd-resolved no Ubuntu (127.0.0.53); no Debian, resolv.conf direto', 'NetworkManager escreve o resolv.conf'],
    ['Onde mudar o DNS de forma permanente', 'netplan, interfaces ou resolved.conf', 'nmcli con mod … ipv4.dns'],
    ['dig e host', 'pacote bind9-dnsutils', 'pacote bind-utils'],
    ['Servidor DNS', 'bind9', 'bind (named)'],
  ],
  investigacoes: [
    {
      titulo: 'Por IP funciona, por nome não',
      sintoma: 'O servidor de aplicação não consegue mais chamar a API de pagamentos. Mas, se eu trocar o nome pelo IP no teste, funciona.',
      quem: 'Bruno, desenvolvimento',
      etapas: [
        {
          pergunta: 'O que acontece ao resolver o nome?',
          opcoes: [
            { cmd: 'dig api.pagamentos.com.br', saida: ';; communications error to 10.0.2.9#53: timed out\n;; no servers could be reached', nota: 'O servidor DNS configurado não responde. Não é o nome que está errado: é quem responde por ele.', certa: true },
            { cmd: 'ping -c 2 200.160.2.3', saida: '64 bytes from 200.160.2.3: icmp_seq=1 ttl=54 time=14.2 ms', nota: 'A rede está ok, como o Bruno disse.' },
          ],
        },
        {
          pergunta: 'Quem é o 10.0.2.9?',
          opcoes: [
            { cmd: 'cat /etc/resolv.conf', saida: '# configurado na mão em 2023\nnameserver 10.0.2.9', nota: 'Um DNS antigo, configurado na mão. Esse servidor foi desligado na migração de ontem.', certa: true },
          ],
        },
        {
          pergunta: 'Um DNS que funciona responde?',
          opcoes: [
            { cmd: 'dig @10.0.2.3 +short api.pagamentos.com.br', saida: '200.160.2.3', nota: 'O DNS interno novo responde certo. Falta só apontar o servidor para ele, do jeito permanente da distro.', certa: true },
          ],
        },
      ],
      causa: 'O /etc/resolv.conf apontava para um servidor DNS desligado na migração. Tudo que dependia de nome falhou; tudo por IP continuou funcionando.',
      solucao: ['nmcli con mod enp0s3 ipv4.dns 10.0.2.3 && nmcli con up enp0s3   # ou netplan/interfaces', 'dig api.pagamentos.com.br   # conferir'],
    },
  ],
  cola: [
    ['cat /etc/resolv.conf', 'qual DNS estou usando'],
    ['dig nome  ·  dig +short nome', 'resolver pelo DNS'],
    ['dig @8.8.8.8 nome', 'perguntar a um servidor específico'],
    ['dig MX dominio  ·  dig TXT dominio', 'outros tipos de registro'],
    ['getent hosts nome', 'resolver como os programas (com /etc/hosts)'],
    ['resolvectl status', 'DNS por interface (systemd-resolved)'],
    ['sudo resolvectl flush-caches', 'limpar o cache local'],
  ],
  quiz: [
    { texto: 'O /etc/hosts tem "10.0.2.80 loja.acme.cloud". O DNS diz 203.0.113.10. Para onde o navegador vai?', opcoes: ['203.0.113.10', '10.0.2.80', 'Dá erro', 'Depende do TTL'], certa: 1, explica: 'O /etc/hosts é consultado antes do DNS.' },
    { texto: 'Mudou o IP no DNS, mas alguns usuários ainda vão para o IP antigo. Por quê?', opcoes: ['O DNS está quebrado', 'Os resolvedores guardam a resposta antiga até o TTL acabar', 'Falta reiniciar o servidor', 'O MX está errado'], certa: 1, explica: 'Por isso se baixa o TTL antes de uma migração.' },
    { texto: 'Qual registro diz o servidor de e-mail de um domínio?', opcoes: ['A', 'CNAME', 'MX', 'TXT'], certa: 2, explica: 'MX: mail exchanger.' },
    { texto: 'Para separar "o DNS do domínio está errado" de "meu resolvedor está com problema":', opcoes: ['ping', 'dig @1.1.1.1 nome', 'cat /etc/hosts', 'ip route'], certa: 1, explica: 'Perguntando a outro servidor, você vê se a resposta muda.' },
  ],
}
