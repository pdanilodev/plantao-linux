import { useState } from 'react'
import { ShellContas } from './contas'
import { Classificar } from './Interativos'
import { praticaContas } from './praticaShell'
import type { Aula } from './tipos'

const CLASSES = [
  { id: 'u', nome: 'dono', desl: 6 },
  { id: 'g', nome: 'grupo', desl: 3 },
  { id: 'o', nome: 'outros', desl: 0 },
] as const
const BITS = [
  { l: 'r', v: 4, nome: 'ler' },
  { l: 'w', v: 2, nome: 'escrever' },
  { l: 'x', v: 1, nome: 'executar' },
] as const

const texto = (m: number, dir = false) => {
  const tri = (v: number, esp: boolean, letra: string) => `${v & 4 ? 'r' : '-'}${v & 2 ? 'w' : '-'}${esp ? (v & 1 ? letra : letra.toUpperCase()) : v & 1 ? 'x' : '-'}`
  return (dir ? 'd' : '-') + tri((m >> 6) & 7, !!(m & 0o4000), 's') + tri((m >> 3) & 7, !!(m & 0o2000), 's') + tri(m & 7, !!(m & 0o1000), 't')
}
const simbolico = (m: number) => CLASSES.map((c) => `${c.id}=${BITS.filter((b) => (m >> c.desl) & b.v).map((b) => b.l).join('')}`).join(',')

// ---------- calculadora ----------

function Calculadora() {
  const [m, setM] = useState(0o640)
  const [txt, setTxt] = useState('640')
  const trocar = (novo: number) => { setM(novo); setTxt(novo.toString(8).padStart(novo > 0o777 ? 4 : 3, '0')) }
  const octal = m.toString(8).padStart(m > 0o777 ? 4 : 3, '0')
  return (
    <div className="vis calc-perm">
      <div className="cp-grade">
        <div className="cp-tabela">
          <div className="cp-cab"><span /> {BITS.map((b) => <span key={b.l}>{b.l} <small>{b.nome} · {b.v}</small></span>)}<span>soma</span></div>
          {CLASSES.map((c) => {
            const v = (m >> c.desl) & 7
            return (
              <div key={c.id} className="cp-linha">
                <span className="cp-classe">{c.nome} <small>{c.id}</small></span>
                {BITS.map((b) => (
                  <button key={b.l} className={`cp-bit ${v & b.v ? 'on' : ''}`} onClick={() => trocar(m ^ (b.v << c.desl))} aria-pressed={!!(v & b.v)} aria-label={`${c.nome} ${b.nome}`}>{v & b.v ? b.l : '-'}</button>
                ))}
                <span className="cp-soma">{v}</span>
              </div>
            )
          })}
          <div className="cp-especiais">
            {[{ v: 0o4000, n: 'SUID' }, { v: 0o2000, n: 'SGID' }, { v: 0o1000, n: 'sticky' }].map((e) => (
              <label key={e.n}><input type="checkbox" checked={!!(m & e.v)} onChange={() => trocar(m ^ e.v)} /> {e.n}</label>
            ))}
          </div>
        </div>
        <div className="cp-lado">
          <div className="rotulo">número</div>
          <input className="cp-octal" value={txt} maxLength={4} onChange={(e) => { setTxt(e.target.value); if (/^[0-7]{3,4}$/.test(e.target.value)) setM(parseInt(e.target.value, 8)) }} aria-label="Permissão em número" spellCheck={false} />
          <div className="rotulo">no ls -l</div>
          <code className="cp-ls">{texto(m)}</code>
          <div className="rotulo">comandos equivalentes</div>
          <code className="cp-cmd">chmod {octal} arquivo</code>
          <code className="cp-cmd">chmod {simbolico(m)} arquivo</code>
        </div>
      </div>
      <div className="cam-exemplos">
        {[['644', 'arquivo comum'], ['600', 'só o dono'], ['755', 'programa ou pasta'], ['640', 'dono e grupo'], ['775', 'pasta de equipe'], ['2775', 'equipe com SGID'], ['1777', 'como o /tmp']].map(([v, d]) => (
          <button key={v} className={octal === v ? 'ativo' : ''} onClick={() => trocar(parseInt(v, 8))} title={d}>{v} · {d}</button>
        ))}
      </div>
      <p className="vis-nota">Cada classe é um número de 0 a 7: some 4 para ler, 2 para escrever e 1 para executar. 6 é rw-, 5 é r-x, 7 é rwx.</p>
    </div>
  )
}

// ---------- qual classe vale ----------

const PESSOAS = [
  { id: 'ana', nome: 'ana', sobre: 'dona do arquivo' },
  { id: 'bruno', nome: 'bruno', sobre: 'do grupo financeiro' },
  { id: 'rafael', nome: 'rafael', sobre: 'nenhum dos dois' },
  { id: 'root', nome: 'root', sobre: 'administração' },
]

function QualClasse() {
  const [modo, setModo] = useState('640')
  const [quem, setQuem] = useState('bruno')
  const m = parseInt(modo, 8)
  const classe = quem === 'root' ? 'root' : quem === 'ana' ? 'u' : quem === 'bruno' ? 'g' : 'o'
  const sh = new ShellContas({ usuarios: { ana: {}, bruno: { grupos: ['financeiro'] }, rafael: {} }, grupos: { financeiro: 1060 }, arquivos: { '/srv/relatorio.txt': { c: 'faturamento: 1,2 mi\n', dono: 'ana', grupo: 'financeiro', perm: texto(m) } }, usuario: quem === 'root' ? 'marina' : quem })
  if (quem === 'root') sh.rodar('sudo -i')
  const ler = sh.rodar('cat /srv/relatorio.txt').trim()
  const escrever = sh.rodar('echo nota >> /srv/relatorio.txt').trim()
  return (
    <div className="vis qual-classe">
      <div className="qcl-topo">
        <code className="qcl-ls">{texto(m).split('').map((ch, i) => <span key={i} className={i === 0 ? '' : classe === 'u' && i <= 3 ? 'vale' : classe === 'g' && i >= 4 && i <= 6 ? 'vale' : classe === 'o' && i >= 7 ? 'vale' : 'apaga'}>{ch}</span>)} ana financeiro relatorio.txt</code>
        <div className="cam-exemplos">{['640', '600', '664', '604', '000'].map((v) => <button key={v} className={modo === v ? 'ativo' : ''} onClick={() => setModo(v)}>{v}</button>)}</div>
      </div>
      <div className="qc-pessoas linha">
        {PESSOAS.map((p) => <button key={p.id} className={quem === p.id ? 'ativo' : ''} onClick={() => setQuem(p.id)}><b>{p.nome}</b><span>{p.sobre}</span></button>)}
      </div>
      <div className="qcl-res">
        <div className={ler.includes('denied') ? 'nao' : 'sim'}><span>cat relatorio.txt</span><b>{ler.includes('denied') ? 'Permission denied' : 'lê'}</b></div>
        <div className={escrever.includes('denied') ? 'nao' : 'sim'}><span>echo nota &gt;&gt; relatorio.txt</span><b>{escrever.includes('denied') ? 'Permission denied' : 'escreve'}</b></div>
      </div>
      <p className="lab-evento">
        {classe === 'root' ? 'O root ignora rwx de leitura e escrita: lê e escreve qualquer arquivo. É por isso que poder de root é perigoso.'
          : classe === 'u' ? 'A ana é a dona: vale só o primeiro trio, mesmo que o grupo ou os outros tenham mais.'
          : classe === 'g' ? `O bruno não é o dono, mas está no grupo: vale só o trio do meio.${modo === '604' ? ' Com 604 ele não lê, mesmo que "outros" leiam: só uma classe vale, a primeira que se aplica.' : ''}`
          : 'O rafael não é dono nem do grupo: vale o último trio.'}
      </p>
      <p className="vis-nota">O sistema testa na ordem: é o dono? usa o 1º trio. Está no grupo? usa o 2º. Senão, o 3º. Só um trio vale por vez.</p>
    </div>
  )
}

// ---------- rwx numa pasta ----------

const ACOES = [
  { cmd: 'ls /srv/equipe', o: 'listar os nomes' },
  { cmd: 'cd /srv/equipe', o: 'entrar' },
  { cmd: 'cat /srv/equipe/plano.txt', o: 'ler um arquivo que já conhece' },
  { cmd: 'touch /srv/equipe/novo.txt', o: 'criar um arquivo' },
  { cmd: 'rm /srv/equipe/plano.txt', o: 'apagar um arquivo' },
]

function PastaRwx() {
  const [m, setM] = useState(0o5)
  const res = ACOES.map((a) => {
    const sh = new ShellContas({ usuarios: { rafael: {} }, usuario: 'rafael', arquivos: { '/srv/equipe/': { dono: 'root', perm: `rwxr-x${m & 4 ? 'r' : '-'}${m & 2 ? 'w' : '-'}${m & 1 ? 'x' : '-'}` }, '/srv/equipe/plano.txt': { c: 'reunião às 10h\n', dono: 'root', perm: '-rw-r--rw-' } } })
    const out = sh.rodar(a.cmd).trim()
    return { ...a, ok: !/denied|not permitted/.test(out), out }
  })
  return (
    <div className="vis pasta-rwx">
      <div className="pr-topo">
        <span>Pasta <code>/srv/equipe</code>, e você é o rafael (classe <b>outros</b>):</span>
        <div className="pr-bits">
          {BITS.map((b) => <button key={b.l} className={`cp-bit ${m & b.v ? 'on' : ''}`} onClick={() => setM(m ^ b.v)} aria-pressed={!!(m & b.v)}>{m & b.v ? b.l : '-'}</button>)}
          <code>drwxr-x{texto(m).slice(7)}</code>
        </div>
      </div>
      <div className="pr-lista">
        {res.map((r) => (
          <div key={r.cmd} className={`pr-item ${r.ok ? 'sim' : 'nao'}`}>
            <span className="pr-marca">{r.ok ? '✓' : '✕'}</span>
            <div><b>{r.o}</b><code>{r.cmd}</code>{!r.ok && <small>{r.out}</small>}</div>
          </div>
        ))}
      </div>
      <p className="lab-evento">
        {m === 0o4 ? 'Só r: você vê os nomes, mas não entra nem abre nada. É uma lista na vitrine.'
          : m === 0o1 ? 'Só x: você entra e abre o que já sabe o nome, mas não consegue listar.'
          : m & 2 && !(m & 1) ? 'w sem x não serve para nada: para criar ou apagar, é preciso também poder entrar.'
          : m & 2 ? 'Com w e x, você cria e apaga arquivos na pasta, até os que não são seus. O w da pasta manda mais que a permissão do arquivo.'
          : 'Numa pasta: r lista os nomes, x deixa entrar e usar o que está dentro, w cria, apaga e renomeia.'}
      </p>
    </div>
  )
}

// ---------- umask ----------

function Umask() {
  const [u, setU] = useState(0o022)
  return (
    <div className="vis umask-vis">
      <div className="cam-exemplos">{[0o022, 0o002, 0o027, 0o077].map((v) => <button key={v} className={u === v ? 'ativo' : ''} onClick={() => setU(v)}>umask {v.toString(8).padStart(4, '0')}</button>)}</div>
      <div className="um-contas">
        {[{ n: 'arquivo novo', base: 0o666, dir: false }, { n: 'pasta nova', base: 0o777, dir: true }].map((x) => (
          <div key={x.n} className="um-conta">
            <span className="rotulo">{x.n}</span>
            <div><code>{x.base.toString(8)}</code><i>menos</i><code>{u.toString(8).padStart(3, '0')}</code><i>=</i><code className="res">{(x.base & ~u).toString(8)}</code></div>
            <code className="cp-ls">{texto(x.base & ~u, x.dir)}</code>
          </div>
        ))}
      </div>
      <p className="vis-nota">A umask é o que se <b>tira</b> das permissões de todo arquivo e pasta que você cria. Arquivo nunca nasce executável: parte de 666. 022 é o padrão; 002 é comum em equipes que dividem pastas; 077 deixa tudo só seu.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaContas({
  abertura: 'O time de dados precisa de uma pasta comum, e há um script e um arquivo de senhas para acertar.',
  host: 'dados-01',
  grupos: { dados: 1070 },
  usuarios: { ana: { grupos: ['dados'] }, bruno: { grupos: ['dados'] } },
  arquivos: {
    '/home/marina/backup.sh': { c: '#!/bin/bash\necho "backup feito"\n' },
    '/home/marina/senhas.txt': { c: 'banco: s3nh4\n', perm: '-rw-r--r--' },
  },
  tarefas: [
    { texto: 'Veja as permissões dos seus arquivos', comando: 'ls -l', combina: /^ls\s+-\w*l/ },
    { texto: 'Deixe o senhas.txt só para você', comando: 'chmod 600 senhas.txt', combina: /^chmod\s+(0?600|go-rwx|go=|g-r,o-r|go-r)\s+.*senhas/ },
    { texto: 'Torne o backup.sh executável e rode', comando: 'chmod u+x backup.sh && ./backup.sh', combina: /^chmod\s+(u\+x|\+x|a\+x|7[0-7][0-7])\s+.*backup\.sh/ },
    { texto: 'Crie a pasta /srv/dados', comando: 'sudo mkdir /srv/dados', combina: /^sudo\s+mkdir\s+(-p\s+)?\/srv\/dados/ },
    { texto: 'Dê a pasta ao grupo dados', comando: 'sudo chgrp dados /srv/dados', combina: /^sudo\s+(chgrp\s+dados|chown\s+\w*:dados)\s+\/srv\/dados/ },
    { texto: 'Grupo escreve, outros nada, e arquivos herdam o grupo', comando: 'sudo chmod 2770 /srv/dados', combina: /^sudo\s+chmod\s+(2770|2775|g\+ws|g\+s)\b/ },
    { texto: 'Confira a pasta', comando: 'ls -ld /srv/dados', combina: /^ls\s+-\w*d\w*\s+\/srv\/dados|^stat\s+\/srv\/dados/ },
  ],
})

export const aulaPermissoes: Aula = {
  id: 'permissoes',
  numero: 3,
  titulo: 'Permissões',
  resumo: 'Quem pode ler, escrever e executar cada arquivo e pasta, e por que aparece "Permission denied".',
  aprende: ['dono, grupo e outros', 'rwx em arquivos e em pastas', 'chmod em número e em letras', 'chown, chgrp e umask', 'SUID, SGID e sticky', 'ACLs com setfacl'],
  minutos: 15,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /><path d="M12 15v2" /></svg>
  ),
  antes: ['usuarios'],
  secoes: [
    { id: 'numeros', titulo: 'rwx e os números', conteudo: (<><p>Todo arquivo tem um dono, um grupo e três trios de permissão: o que o dono pode, o que o grupo pode e o que os outros podem. Ligue e desligue os bits e veja o número e o <code>ls -l</code> mudarem:</p><Calculadora /></>) },
    { id: 'classe', titulo: 'Qual trio vale para você', conteudo: (<><p>O relatório é da ana e do grupo financeiro. Troque quem está tentando abrir e as permissões:</p><QualClasse /></>) },
    { id: 'pastas', titulo: 'rwx numa pasta', conteudo: (<><p>Em pastas, as letras significam outra coisa, e é aí que mora a maioria dos "Permission denied". Mexa nas permissões que os outros têm na pasta:</p><PastaRwx /></>) },
    {
      id: 'dono', titulo: 'Dono, grupo e a umask',
      conteudo: (
        <>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><code>sudo chown ana relatorio.txt</code></td><td>muda o dono (só o root pode dar um arquivo para outra pessoa)</td></tr>
              <tr><td><code>sudo chown ana:dados pasta/</code></td><td>dono e grupo de uma vez</td></tr>
              <tr><td><code>chgrp dados arquivo</code></td><td>muda só o grupo (o dono pode, se estiver no grupo)</td></tr>
              <tr><td><code>sudo chown -R www-data: /var/www/site</code></td><td>-R: a pasta e tudo dentro. Com ":" no fim, o grupo vira o primário do usuário</td></tr>
            </tbody>
          </table>
          <p>E com que permissão nasce um arquivo novo? Quem decide é a <b>umask</b>:</p>
          <Umask />
        </>
      ),
    },
    {
      id: 'especiais', titulo: 'Os bits especiais',
      conteudo: (
        <>
          <p>Além do rwx, há três bits que aparecem no lugar do x no <code>ls -l</code>. Cada um resolve um problema específico:</p>
          <Classificar
            instrucao="Qual bit resolve?"
            grupos={[
              { id: 'suid', nome: 'SUID (s no dono)', cor: '#F0453A' },
              { id: 'sgid', nome: 'SGID (s no grupo)', cor: '#7DA3C8' },
              { id: 'sticky', nome: 'sticky (t)', cor: '#F2C14E' },
            ]}
            itens={[
              { texto: 'O passwd precisa gravar no /etc/shadow, que só o root escreve, quando qualquer pessoa troca a senha', grupo: 'suid', explica: 'Com SUID, o programa roda com o poder do dono (root), não de quem chamou: -rwsr-xr-x /usr/bin/passwd. Por isso um programa SUID root com falha é tão perigoso.' },
              { texto: 'Numa pasta de equipe, os arquivos novos devem ficar com o grupo da equipe, não com o grupo de quem criou', grupo: 'sgid', explica: 'SGID numa pasta: tudo que nasce dentro herda o grupo dela. chmod 2775 pasta.' },
              { texto: 'No /tmp todo mundo escreve, mas ninguém pode apagar o arquivo dos outros', grupo: 'sticky', explica: 'drwxrwxrwt: com o sticky, numa pasta com w para todos, só o dono do arquivo apaga.' },
              { texto: 'Uma pasta de uploads compartilhada, onde um usuário não pode apagar o que o outro enviou', grupo: 'sticky', explica: 'O mesmo caso do /tmp: chmod +t pasta.' },
            ]}
          />
          <p className="vis-nota">Para achar programas com SUID num servidor (uma checagem de segurança comum): <code>sudo find / -perm -4000 -type f 2&gt;/dev/null</code>.</p>
        </>
      ),
    },
    {
      id: 'acl', titulo: 'Quando três trios não bastam: ACL',
      conteudo: (
        <>
          <p>Às vezes você precisa dar acesso a <b>uma pessoa a mais</b>, sem mudar o grupo nem abrir para todos. As ACLs acrescentam regras por pessoa ou grupo:</p>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><code>setfacl -m u:auditor:r relatorio.txt</code></td><td>o usuário auditor também pode ler</td></tr>
              <tr><td><code>setfacl -m g:suporte:rx /srv/app</code></td><td>o grupo suporte entra e lê a pasta</td></tr>
              <tr><td><code>getfacl relatorio.txt</code></td><td>mostra todas as regras</td></tr>
              <tr><td><code>setfacl -x u:auditor relatorio.txt</code> · <code>-b</code></td><td>tira uma regra, ou todas</td></tr>
            </tbody>
          </table>
          <p className="vis-nota">Um arquivo com ACL aparece com um <code>+</code> no fim das permissões: <code>-rw-r-----+</code>. Se você vê o +, o <code>ls -l</code> não conta a história toda.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['umask padrão de usuário comum', '022', '022 (em versões antigas, 002)'],
    ['Pasta pessoal nova', '755 (em versões novas, 750)', '700'],
    ['Comandos setfacl e getfacl', 'pacote acl (já vem instalado)', 'já vêm instalados'],
    ['Camada extra de controle de acesso', 'AppArmor', 'SELinux: pode negar mesmo com rwx certo (ls -Z mostra o contexto)'],
  ],
  investigacoes: [
    {
      titulo: 'A imagem nova dá 403',
      sintoma: 'Subi o banner novo do site e o navegador mostra "403 Forbidden" só nele. As outras imagens funcionam.',
      quem: 'Lúcia, marketing',
      etapas: [
        {
          pergunta: 'O que o nginx registrou?',
          opcoes: [
            { cmd: 'sudo tail -1 /var/log/nginx/error.log', saida: '2026/12/12 09:20:11 [error] 811#811: *42 open() "/var/www/site/img/banner.jpg" failed (13: Permission denied)', nota: 'O código 13 é "Permission denied": o nginx (usuário www-data) não consegue abrir o arquivo.', certa: true },
            { cmd: 'sudo systemctl restart nginx', saida: '', nota: 'Reiniciar não muda permissão de arquivo. O 403 continua.' },
          ],
        },
        {
          pergunta: 'Compare o arquivo novo com um que funciona.',
          opcoes: [
            { cmd: 'ls -l /var/www/site/img/', saida: '-rw-r--r-- 1 www-data www-data  81234 Nov  3 10:02 logo.png\n-rw------- 1 lucia    lucia    412872 Dec 12 09:18 banner.jpg', nota: 'O banner é da lúcia e tem 600: só ela lê. O www-data cai em "outros", que não têm nada.', certa: true },
          ],
        },
        {
          pergunta: 'Qual a correção?',
          opcoes: [
            { cmd: 'sudo chmod 644 /var/www/site/img/banner.jpg', saida: '', nota: 'Outros passam a ler. É o suficiente para o nginx servir a imagem.', certa: true },
            { cmd: 'sudo chown www-data: /var/www/site/img/banner.jpg && sudo chmod 644 /var/www/site/img/banner.jpg', saida: '', nota: 'Também resolve, e deixa igual aos outros arquivos do site.', certa: true },
            { cmd: 'sudo chmod 777 /var/www/site/img/banner.jpg', saida: '', nota: 'Funciona, mas deixa qualquer usuário do servidor alterar a imagem do site. 777 quase nunca é a resposta.' },
          ],
        },
      ],
      causa: 'O arquivo foi enviado com permissão 600 (a umask ou o programa de upload da lúcia) e o nginx, que roda como www-data, caiu na classe "outros" sem leitura.',
      solucao: ['sudo chmod 644 /var/www/site/img/banner.jpg', 'ou, para padronizar: sudo chown -R www-data: /var/www/site && sudo find /var/www/site -type f -exec chmod 644 {} \\;'],
    },
  ],
  cola: [
    ['ls -l  ·  ls -ld pasta', 'ver permissões (de um arquivo ou da própria pasta)'],
    ['chmod 640 arq', 'rw dono, r grupo, nada outros'],
    ['chmod u+x,go-w arq', 'o mesmo jeito, em letras'],
    ['chmod -R g+w pasta', 'recursivo'],
    ['sudo chown ana:dev arq', 'mudar dono e grupo'],
    ['umask  ·  umask 027', 'ver e mudar a umask da sessão'],
    ['chmod 2775 pasta  ·  chmod +t pasta', 'SGID (herda grupo) · sticky (só o dono apaga)'],
    ['setfacl -m u:ana:rw arq  ·  getfacl arq', 'ACL para uma pessoa'],
    ['stat arq', 'permissão em número, dono, grupo e inode'],
  ],
  quiz: [
    { texto: 'O que significa chmod 750 numa pasta?', opcoes: ['Dono tudo, grupo lê e entra, outros nada', 'Dono tudo, grupo tudo, outros lê', 'Só o dono entra', 'Todos leem'], certa: 0, explica: '7 = rwx, 5 = r-x, 0 = ---.' },
    { texto: 'Um arquivo tem 604. O bruno está no grupo do arquivo. Ele consegue ler?', opcoes: ['Sim, porque outros leem', 'Não: para ele vale só o trio do grupo, que é 0', 'Sim, se for root', 'Depende da umask'], certa: 1, explica: 'Só uma classe vale, a primeira que se aplica. Como ele é do grupo, valem as permissões do grupo.' },
    { texto: 'Numa pasta, o que o x permite?', opcoes: ['Executar a pasta', 'Entrar e acessar o que está dentro', 'Listar os nomes', 'Apagar a pasta'], certa: 1, explica: 'r lista os nomes; x deixa entrar (cd) e abrir os arquivos dentro.' },
    { texto: 'Com umask 027, com que permissão nasce um arquivo novo?', opcoes: ['750', '640', '644', '600'], certa: 1, explica: '666 menos 027 dá 640: rw-r-----.' },
    { texto: 'Por que o /tmp é drwxrwxrwt?', opcoes: ['Para ficar mais rápido', 'Todos escrevem, mas só o dono apaga o próprio arquivo', 'Para os arquivos serem apagados ao reiniciar', 'Para ser executável'], certa: 1, explica: 'O t é o sticky bit.' },
  ],
}
