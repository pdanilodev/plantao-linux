import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Classificar } from './Interativos'
import { praticaShell } from './praticaShell'
import type { Aula } from './tipos'

// ---------- tail -f ao vivo ----------

const EVENTOS = [
  'GET / 200', 'GET /api/pedidos 200', 'POST /api/login 200', 'GET /static/app.js 304', 'GET /api/pedidos/91 500',
  'GET /favicon.ico 404', 'GET /api/estoque 200', 'POST /api/pedidos 201', 'GET /api/pedidos/92 500', 'GET /admin 403',
]

function TailF() {
  const [rodando, setRodando] = useState(false)
  const [filtro, setFiltro] = useState(false)
  const [linhas, setLinhas] = useState<string[]>([])
  const n = useRef(0)
  const tela = useRef<HTMLPreElement>(null)

  useEffect(() => {
    if (!rodando) return
    const t = setInterval(() => {
      const e = EVENTOS[n.current % EVENTOS.length]
      const s = 2 + (n.current % 50)
      n.current++
      setLinhas((l) => [...l.slice(-40), `10.0.1.${20 + (n.current % 7)} - - [11/Dec/2026:09:${String(14 + Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')} -0300] "${e.split(' ').slice(0, 2).join(' ')} HTTP/1.1" ${e.split(' ')[2]} ${300 + (n.current * 37) % 900}`])
    }, 700)
    return () => clearInterval(t)
  }, [rodando])
  useEffect(() => { tela.current?.scrollTo({ top: tela.current.scrollHeight }) }, [linhas])

  const visiveis = filtro ? linhas.filter((l) => /" 500 /.test(l)) : linhas
  return (
    <div className="vis tail-f">
      <div className="tf-topo">
        <code>$ tail -f /var/log/nginx/access.log{filtro ? ' | grep " 500 "' : ''}</code>
        <label className="tf-filtro"><input type="checkbox" checked={filtro} onChange={(e) => setFiltro(e.target.checked)} /> só os erros 500</label>
        <button className={`botao pequeno ${rodando ? 'perigo' : 'principal'}`} onClick={() => setRodando(!rodando)}>{rodando ? 'Ctrl+C' : 'Rodar'}</button>
      </div>
      <pre className="tela-mini tf-tela" ref={tela}>{visiveis.length ? visiveis.join('\n') : rodando ? '(esperando linhas novas…)' : '(parado)'}{rodando && <span className="cursor">▌</span>}</pre>
      <p className="vis-nota">O <code>tail -f</code> fica esperando e mostra cada linha nova assim que ela é escrita: é como acompanhar um servidor ao vivo enquanto alguém testa o site. Com o <code>| grep</code>, só passa o que interessa. Para sair, Ctrl+C.</p>
    </div>
  )
}

// ---------- simulador de vim ----------

const ARQ = ['# /etc/ssh/sshd_config (trecho)', 'Port 22', 'PermitRootLogin yes', 'PasswordAuthentication yes', '#MaxAuthTries 6', 'X11Forwarding yes']
type Modo = 'normal' | 'insert' | 'comando' | 'busca'

function Vim() {
  const [buf, setBuf] = useState(ARQ)
  const [salvo, setSalvo] = useState(ARQ)
  const [cur, setCur] = useState({ l: 1, c: 0 })
  const [modo, setModo] = useState<Modo>('normal')
  const [cmd, setCmd] = useState('')
  const [msg, setMsg] = useState('"sshd_config" 6L, 135B')
  const [pendente, setPendente] = useState('')
  const [desfazer, setDesfazer] = useState<string[][]>([])
  const [fechado, setFechado] = useState<'' | 'salvo' | 'descartado'>('')
  const [busca, setBusca] = useState('')
  const caixa = useRef<HTMLDivElement>(null)
  const modificado = buf.join('\n') !== salvo.join('\n')

  const limite = (l: number, c: number, b = buf) => {
    const ll = Math.max(0, Math.min(b.length - 1, l))
    const max = Math.max(0, b[ll].length - (modo === 'insert' ? 0 : 1))
    return { l: ll, c: Math.max(0, Math.min(max, c)) }
  }
  const mudar = (novo: string[], c: { l: number; c: number }) => {
    setDesfazer((d) => [...d.slice(-20), buf])
    setBuf(novo)
    setCur(c)
  }
  const achar = (termo: string, de: { l: number; c: number }) => {
    for (let k = 1; k <= buf.length; k++) {
      const l = (de.l + k) % buf.length
      const c = buf[l].indexOf(termo)
      if (c >= 0) return { l, c }
    }
    const c = buf[de.l].indexOf(termo, de.c + 1)
    return c >= 0 ? { l: de.l, c } : undefined
  }

  const executar = (linha: string) => {
    const c = linha.trim()
    if (c === 'w' || c === 'w!') { setSalvo(buf); setMsg(`"sshd_config" ${buf.length}L, ${buf.join('\n').length + 1}B written`); return }
    if (c === 'q') { if (modificado) { setMsg('E37: No write since last change (add ! to override)'); return } setFechado('salvo'); return }
    if (c === 'q!') { setFechado('descartado'); return }
    if (c === 'wq' || c === 'x') { setSalvo(buf); setFechado('salvo'); return }
    if (c === 'set number' || c === 'set nu') { setMsg(''); return }
    if (/^\d+$/.test(c)) { setCur(limite(Number(c) - 1, 0)); setMsg(''); return }
    setMsg(`E492: Not an editor command: ${c}`)
  }

  const tecla = (e: KeyboardEvent) => {
    const k = e.key
    if (['Tab'].includes(k)) return
    e.preventDefault()
    if (modo === 'insert') {
      if (k === 'Escape') { setModo('normal'); setCur(limite(cur.l, cur.c - 1)); return }
      const linha = buf[cur.l]
      if (k === 'Backspace') {
        if (cur.c > 0) mudar(buf.map((x, i) => (i === cur.l ? x.slice(0, cur.c - 1) + x.slice(cur.c) : x)), { l: cur.l, c: cur.c - 1 })
        else if (cur.l > 0) { const ant = buf[cur.l - 1]; mudar([...buf.slice(0, cur.l - 1), ant + linha, ...buf.slice(cur.l + 1)], { l: cur.l - 1, c: ant.length }) }
        return
      }
      if (k === 'Enter') { mudar([...buf.slice(0, cur.l), linha.slice(0, cur.c), linha.slice(cur.c), ...buf.slice(cur.l + 1)], { l: cur.l + 1, c: 0 }); return }
      if (k === 'ArrowLeft') return setCur({ ...cur, c: Math.max(0, cur.c - 1) })
      if (k === 'ArrowRight') return setCur({ ...cur, c: Math.min(linha.length, cur.c + 1) })
      if (k === 'ArrowUp') return setCur({ l: Math.max(0, cur.l - 1), c: Math.min(cur.c, buf[Math.max(0, cur.l - 1)].length) })
      if (k === 'ArrowDown') return setCur({ l: Math.min(buf.length - 1, cur.l + 1), c: Math.min(cur.c, buf[Math.min(buf.length - 1, cur.l + 1)].length) })
      if (k.length === 1) mudar(buf.map((x, i) => (i === cur.l ? x.slice(0, cur.c) + k + x.slice(cur.c) : x)), { l: cur.l, c: cur.c + 1 })
      return
    }
    if (modo === 'comando' || modo === 'busca') {
      if (k === 'Escape') { setModo('normal'); setCmd(''); return }
      if (k === 'Backspace') { if (!cmd) setModo('normal'); setCmd(cmd.slice(0, -1)); return }
      if (k === 'Enter') {
        setModo('normal')
        if (modo === 'busca') { setBusca(cmd); const r = achar(cmd, cur); if (r) { setCur(r); setMsg(`/${cmd}`) } else setMsg(`E486: Pattern not found: ${cmd}`) } else executar(cmd)
        setCmd('')
        return
      }
      if (k.length === 1) setCmd(cmd + k)
      return
    }
    // normal
    setMsg('')
    if (pendente === 'd') { setPendente(''); if (k === 'd') { const novo = buf.length > 1 ? buf.filter((_, i) => i !== cur.l) : ['']; mudar(novo, limite(cur.l, 0, novo)) } return }
    if (pendente === 'g') { setPendente(''); if (k === 'g') setCur({ l: 0, c: 0 }); return }
    switch (k) {
      case 'i': setModo('insert'); break
      case 'a': setModo('insert'); setCur({ ...cur, c: Math.min(buf[cur.l].length, cur.c + 1) }); break
      case 'A': setModo('insert'); setCur({ ...cur, c: buf[cur.l].length }); break
      case 'o': mudar([...buf.slice(0, cur.l + 1), '', ...buf.slice(cur.l + 1)], { l: cur.l + 1, c: 0 }); setModo('insert'); break
      case 'x': if (buf[cur.l].length) { const novo = buf.map((x, i) => (i === cur.l ? x.slice(0, cur.c) + x.slice(cur.c + 1) : x)); mudar(novo, limite(cur.l, cur.c, novo)) } break
      case 'd': setPendente('d'); break
      case 'g': setPendente('g'); break
      case 'G': setCur({ l: buf.length - 1, c: 0 }); break
      case 'u': if (desfazer.length) { setBuf(desfazer[desfazer.length - 1]); setDesfazer(desfazer.slice(0, -1)); setMsg('1 change; before #1') } else setMsg('Already at oldest change'); break
      case '0': setCur({ ...cur, c: 0 }); break
      case '$': setCur(limite(cur.l, 999)); break
      case 'h': case 'ArrowLeft': setCur(limite(cur.l, cur.c - 1)); break
      case 'l': case 'ArrowRight': setCur(limite(cur.l, cur.c + 1)); break
      case 'k': case 'ArrowUp': setCur(limite(cur.l - 1, cur.c)); break
      case 'j': case 'ArrowDown': setCur(limite(cur.l + 1, cur.c)); break
      case 'w': { const r = buf[cur.l].slice(cur.c).search(/\s\S/); setCur(r >= 0 ? limite(cur.l, cur.c + r + 1) : limite(cur.l + 1, 0)); break }
      case 'n': if (busca) { const r = achar(busca, cur); if (r) setCur(r) } break
      case ':': setModo('comando'); setCmd(''); break
      case '/': setModo('busca'); setCmd(''); break
      case 'Escape': break
      default: if (k.length === 1) setMsg('')
    }
  }

  const portaOk = buf.some((l) => /^Port 2222\s*$/.test(l)) && salvo.some((l) => /^Port 2222\s*$/.test(l))
  const rootOk = salvo.some((l) => /^PermitRootLogin no\s*$/.test(l))

  if (fechado)
    return (
      <div className="vis vim-fechado">
        <pre className="tela-mini">{`marina@garagem-01:~$ vim sshd_config\n${fechado === 'descartado' ? '(saiu sem salvar: o arquivo ficou como estava)' : '(salvou e saiu)'}\nmarina@garagem-01:~$ grep -E "^(Port|PermitRootLogin)" sshd_config\n${salvo.filter((l) => /^(Port|PermitRootLogin)/.test(l)).join('\n')}`}</pre>
        <p className={`lab-evento ${portaOk && rootOk ? '' : 'ruim'}`}>{portaOk && rootOk ? 'Missão cumprida: porta 2222 e root bloqueado, e salvo no arquivo.' : 'O arquivo não ficou como a missão pedia. Abra de novo e tente.'}</p>
        <button className="botao" onClick={() => { setFechado(''); setBuf(salvo); setModo('normal'); setCur({ l: 1, c: 0 }); setMsg('"sshd_config" reopened') }}>$ vim sshd_config</button>
        <button className="botao fantasma" onClick={() => { setFechado(''); setBuf(ARQ); setSalvo(ARQ); setModo('normal'); setCur({ l: 1, c: 0 }); setDesfazer([]); setMsg('') }}>Recomeçar do original</button>
      </div>
    )

  return (
    <div className="vis vim-vis">
      <div className="vim-missao">
        <b>Missão:</b> trocar <code>Port 22</code> por <code>Port 2222</code> e <code>PermitRootLogin yes</code> por <code>no</code>, salvar e sair.
        <span className={portaOk ? 'ok' : ''}>{portaOk ? '✓' : '·'} porta</span>
        <span className={rootOk ? 'ok' : ''}>{rootOk ? '✓' : '·'} root</span>
      </div>
      <div className={`vim ${modo}`} tabIndex={0} ref={caixa} onKeyDown={tecla} onClick={() => caixa.current?.focus()}>
        {buf.map((l, i) => (
          <div key={i} className="vim-linha">
            <span className="vim-num">{i + 1}</span>
            <span>
              {i === cur.l ? (
                <>
                  {l.slice(0, cur.c)}
                  <i className={`vim-cursor ${modo === 'insert' ? 'fino' : ''}`}>{modo === 'insert' ? '' : l[cur.c] ?? ' '}</i>
                  {modo === 'insert' ? l.slice(cur.c) : l.slice(cur.c + 1)}
                </>
              ) : l || ' '}
            </span>
          </div>
        ))}
        {Array.from({ length: Math.max(0, 8 - buf.length) }, (_, i) => <div key={`t${i}`} className="vim-til">~</div>)}
        <div className="vim-status">
          <span>{modo === 'insert' ? '-- INSERT --' : modo === 'comando' ? `:${cmd}` : modo === 'busca' ? `/${cmd}` : msg}</span>
          <span>{modificado ? '[+] ' : ''}{cur.l + 1},{cur.c + 1}</span>
        </div>
      </div>
      <div className="vim-ajuda">
        <div><b>Modo normal</b> (o padrão): <kbd>h j k l</kbd> ou setas movem · <kbd>i</kbd> insere · <kbd>A</kbd> insere no fim da linha · <kbd>x</kbd> apaga um caractere · <kbd>dd</kbd> apaga a linha · <kbd>u</kbd> desfaz · <kbd>/texto</kbd> busca</div>
        <div><b>Modo inserção</b>: digite normalmente · <kbd>Esc</kbd> volta ao normal</div>
        <div><b>Comandos</b> (de <kbd>:</kbd>): <kbd>:w</kbd> salva · <kbd>:q</kbd> sai · <kbd>:wq</kbd> salva e sai · <kbd>:q!</kbd> sai descartando tudo</div>
      </div>
      <p className="vis-nota">Clique no editor para começar a digitar nele. Tente também sair com :q depois de mudar algo, para ver o erro mais famoso do vim.</p>
    </div>
  )
}

// ---------- terminal ----------

const LOG = Array.from({ length: 60 }, (_, i) => `2026-12-11 09:${String(10 + Math.floor(i / 4)).padStart(2, '0')}:${String((i * 13) % 60).padStart(2, '0')} ${i % 9 === 4 ? 'ERROR' : i % 5 === 2 ? 'WARN ' : 'INFO '} ${['pedido criado', 'estoque consultado', 'pagamento aprovado', 'timeout no banco de dados', 'login ok', 'cache renovado'][i % 6]} id=${1000 + i}`).join('\n') + '\n'

const pratica = praticaShell({
  abertura: 'O app.log tem 60 linhas. Leia do jeito certo cada pedaço.',
  arquivos: {
    '/var/log/app/app.log': { c: LOG, dias: 0 },
    '/etc/ssh/sshd_config': '# /etc/ssh/sshd_config\nPort 22\nPermitRootLogin no\nPasswordAuthentication no\n',
    '/home/marina/notas.txt': 'comprar café\nrenovar domínio\n',
  },
  tarefas: [
    { texto: 'Veja as 5 primeiras linhas', comando: 'head -n 5 /var/log/app/app.log', combina: /^head\b.*app\.log/ },
    { texto: 'Veja as 5 últimas', comando: 'tail -n 5 /var/log/app/app.log', combina: /^tail\s+-(n\s*)?\d+.*app\.log/ },
    { texto: 'Conte quantas linhas o log tem', comando: 'wc -l /var/log/app/app.log', combina: /^wc\s+-l/ },
    { texto: 'Leia um arquivo pequeno inteiro', comando: 'cat /etc/ssh/sshd_config', combina: /^cat\s+.*sshd_config/ },
    { texto: 'Veja só os erros', comando: 'grep ERROR /var/log/app/app.log', combina: /^grep\s+.*ERROR/ },
    { texto: 'Mostre o arquivo com número nas linhas', comando: 'cat -n /etc/ssh/sshd_config', combina: /^cat\s+-n/ },
  ],
})

export const aulaLerEditar: Aula = {
  id: 'ler-editar',
  numero: 3,
  titulo: 'Ler e editar texto',
  resumo: 'Abrir um log gigante sem travar o terminal, acompanhar ao vivo e editar uma configuração no servidor com o vim.',
  aprende: ['cat, less, head e tail', 'tail -f para acompanhar ao vivo', 'vim: modos, salvar e sair', 'nano para o básico'],
  minutos: 12,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M6 3h9l4 4v14H6z" /><path d="M9 11h7M9 15h7M9 19h4" /></svg>
  ),
  antes: ['arquivos'],
  secoes: [
    {
      id: 'ler', titulo: 'Qual comando para ler?',
      conteudo: (
        <>
          <p>Existem quatro jeitos de olhar um arquivo, e escolher o certo evita jogar um log de 2G na tela. Para cada situação:</p>
          <Classificar
            instrucao="Qual comando você usaria?"
            grupos={[
              { id: 'cat', nome: 'cat', cor: '#7DA3C8' },
              { id: 'less', nome: 'less', cor: '#5FC48A' },
              { id: 'head', nome: 'head', cor: '#F2C14E' },
              { id: 'tail', nome: 'tail', cor: '#FF6B1A' },
            ]}
            itens={[
              { texto: 'Ler o /etc/hostname, que tem uma linha', grupo: 'cat', explica: 'Arquivo pequeno: o cat despeja tudo de uma vez.' },
              { texto: 'Navegar por um log de 2G procurando um erro', grupo: 'less', explica: 'O less abre na hora, sem carregar tudo, e permite buscar com /texto. q sai.' },
              { texto: 'Ver o cabeçalho de um CSV', grupo: 'head', explica: 'head mostra as primeiras linhas (10, ou -n N).' },
              { texto: 'Ver o que aconteceu nos últimos minutos', grupo: 'tail', explica: 'Logs crescem para baixo: o mais recente está no fim.' },
              { texto: 'Acompanhar o log enquanto alguém testa o site', grupo: 'tail', explica: 'tail -f fica mostrando cada linha nova.' },
            ]}
          />
        </>
      ),
    },
    { id: 'tail', titulo: 'Acompanhar ao vivo', conteudo: (<><p>Rode e veja o log crescendo. Marque o filtro para ver o mesmo fluxo só com os erros:</p><TailF /></>) },
    { id: 'vim', titulo: 'vim sem pânico', conteudo: (<><p>O vim está em todo servidor, e mais cedo ou mais tarde você vai cair nele, até sem querer, num <code>crontab -e</code> ou <code>git commit</code>. O segredo é que ele tem <b>modos</b>: no normal, as teclas são comandos; no de inserção, elas digitam texto. Faça a missão:</p><Vim /></>) },
    {
      id: 'nano', titulo: 'E o nano?',
      conteudo: (
        <>
          <p>O <b>nano</b> funciona como um editor comum: você abre e digita. Os atalhos ficam no rodapé, onde <code>^</code> quer dizer Ctrl:</p>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><code>Ctrl+O</code>, depois Enter</td><td>salvar</td></tr>
              <tr><td><code>Ctrl+X</code></td><td>sair (pergunta se quer salvar)</td></tr>
              <tr><td><code>Ctrl+W</code></td><td>buscar</td></tr>
              <tr><td><code>Ctrl+K</code> / <code>Ctrl+U</code></td><td>recortar / colar a linha</td></tr>
            </tbody>
          </table>
          <p className="vis-nota">Para editar arquivos do sistema, use <code>sudoedit /etc/arquivo</code> (ou <code>sudo -e</code>): você edita uma cópia com o seu editor e o sudo grava no lugar.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['vi instalado de fábrica', 'vim-tiny (comando vi)', 'vim-minimal (comando vi)'],
    ['vim completo', 'sudo apt install vim', 'sudo dnf install vim-enhanced'],
    ['nano', 'já vem instalado', 'sudo dnf install nano'],
    ['Editor padrão de crontab -e e visudo', 'nano', 'vi'],
    ['Trocar o editor padrão', 'sudo update-alternatives --config editor', 'export EDITOR=nano no ~/.bashrc'],
  ],
  investigacoes: [
    {
      titulo: 'Preso no vim',
      sintoma: 'Abri o crontab para mudar um horário, apareceu uma tela estranha e não consigo sair. Já tentei Ctrl+C.',
      quem: 'Rafael, estagiário',
      etapas: [
        {
          pergunta: 'O terminal está no vim. Qual a primeira tecla?',
          opcoes: [
            { cmd: 'Esc', saida: '(nada parece mudar, mas agora o vim está no modo normal)', nota: 'Esc sempre volta para o modo normal, não importa onde você estava. É o ponto de partida seguro.', certa: true },
            { cmd: 'Ctrl+C', saida: 'Type  :qa!  and press <Enter> to abandon all changes and exit Vim', nota: 'No vim, Ctrl+C não fecha. O próprio vim até sugere o caminho.' },
            { cmd: 'fechar a janela do terminal', saida: '', nota: 'Funciona, mas deixa um arquivo de swap (.swp) para trás e perde o que foi feito.' },
          ],
        },
        {
          pergunta: 'Ele digitou :q e o vim respondeu E37. O que significa?',
          opcoes: [
            { cmd: ':q', saida: 'E37: No write since last change (add ! to override)', nota: 'Ele mudou algo e não salvou. O vim não deixa sair e perder isso sem você dizer explicitamente.', certa: true },
          ],
        },
        {
          pergunta: 'A mudança estava errada. Como sair sem salvar nada?',
          opcoes: [
            { cmd: ':q!', saida: 'marina@garagem-01:~$', nota: 'O ! força: sai e descarta tudo. Para salvar e sair seria :wq.', certa: true },
            { cmd: ':wq', saida: 'crontab: installing new crontab', nota: 'Salvaria a mudança errada no crontab de verdade.' },
          ],
        },
      ],
      causa: 'O crontab -e abriu o editor padrão, que era o vi. Ctrl+C não sai do vim: o caminho é Esc e um comando de saída.',
      solucao: ['Esc', ':q!   # sair descartando', ':wq   # ou salvar e sair', 'export EDITOR=nano   # se preferir o nano da próxima vez'],
    },
  ],
  cola: [
    ['cat arquivo', 'mostrar inteiro (arquivos pequenos)'],
    ['less arquivo', 'navegar: espaço, /busca, n, G, q'],
    ['head -n 20 arquivo', 'as primeiras 20 linhas'],
    ['tail -n 50 arquivo', 'as últimas 50 linhas'],
    ['tail -f arquivo', 'acompanhar ao vivo (Ctrl+C sai)'],
    ['vim: i · Esc · :wq · :q!', 'inserir · normal · salvar e sair · sair sem salvar'],
    ['vim: dd · u · /texto', 'apagar linha · desfazer · buscar'],
    ['sudoedit /etc/arquivo', 'editar arquivo do sistema com segurança'],
  ],
  quiz: [
    { texto: 'Qual comando para procurar um erro num log de 3G?', opcoes: ['cat', 'less', 'nano', 'head'], certa: 1, explica: 'O less abre na hora sem carregar o arquivo inteiro e busca com /.' },
    { texto: 'No vim, você digitou um texto e quer salvar e sair. Qual a sequência?', opcoes: ['Ctrl+S e Ctrl+Q', 'Esc e :wq', ':q!', 'Ctrl+X'], certa: 1, explica: 'Esc volta ao modo normal, :wq salva (w) e sai (q).' },
    { texto: 'O vim respondeu "E37: No write since last change". O que aconteceu?', opcoes: ['O disco encheu', 'Você tentou sair com mudanças não salvas', 'O arquivo é só leitura', 'O vim travou'], certa: 1, explica: 'Use :wq para salvar e sair, ou :q! para descartar.' },
    { texto: 'Para ver o log enquanto alguém testa o site, você usa:', opcoes: ['cat -f', 'tail -f', 'less -n', 'head -f'], certa: 1, explica: 'tail -f segue o arquivo e mostra cada linha nova.' },
  ],
}
