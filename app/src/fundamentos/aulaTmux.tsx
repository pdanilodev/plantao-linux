import { useEffect, useRef, useState } from 'react'
import { praticaAuto } from './praticaShell'
import type { Aula } from './tipos'

// ---------- simulador de tmux ----------

type Arvore = { t: 'p'; id: number } | { t: 's'; dir: 'h' | 'v'; a: Arvore; b: Arvore }
interface Janela { nome: string; raiz: Arvore; ativo: number }

const paineis = (x: Arvore): number[] => (x.t === 'p' ? [x.id] : [...paineis(x.a), ...paineis(x.b)])
const dividir = (x: Arvore, alvo: number, dir: 'h' | 'v', novo: number): Arvore => (x.t === 'p' ? (x.id === alvo ? { t: 's', dir, a: x, b: { t: 'p', id: novo } } : x) : { ...x, a: dividir(x.a, alvo, dir, novo), b: dividir(x.b, alvo, dir, novo) })
const fechar = (x: Arvore, alvo: number): Arvore | null => {
  if (x.t === 'p') return x.id === alvo ? null : x
  const a = fechar(x.a, alvo), b = fechar(x.b, alvo)
  return a && b ? { ...x, a, b } : a ?? b
}
const CONTEUDO = ['tail -f /var/log/nginx/access.log', 'htop', 'journalctl -fu app', 'vim deploy.sh', 'watch df -h', 'psql loja']

const TECLAS: { k: string; o: string }[] = [
  { k: '%', o: 'dividir lado a lado' },
  { k: '"', o: 'dividir em cima e embaixo' },
  { k: 'o', o: 'ir para o próximo painel' },
  { k: 'x', o: 'fechar o painel' },
  { k: 'c', o: 'nova janela' },
  { k: 'n', o: 'próxima janela' },
  { k: 'd', o: 'desanexar (sair sem fechar)' },
]

function TmuxSim() {
  const [janelas, setJanelas] = useState<Janela[]>([{ nome: 'bash', raiz: { t: 'p', id: 0 }, ativo: 0 }])
  const [j, setJ] = useState(0)
  const [prefixo, setPrefixo] = useState(false)
  const [solto, setSolto] = useState(false)
  const [msg, setMsg] = useState('Clique no terminal e aperte Ctrl+b, depois uma tecla. Ou use os botões.')
  const prox = useRef(1)
  const caixa = useRef<HTMLDivElement>(null)
  const jan = janelas[j]

  const tecla = (k: string) => {
    if (solto) return
    const muda = (f: (x: Janela) => Janela) => setJanelas(janelas.map((x, i) => (i === j ? f(x) : x)))
    if (k === '%' || k === '"') {
      if (paineis(jan.raiz).length >= 6) { setMsg('Chega de painéis por hoje.'); return }
      const id = prox.current++
      muda((x) => ({ ...x, raiz: dividir(x.raiz, x.ativo, k === '%' ? 'h' : 'v', id), ativo: id }))
      setMsg(k === '%' ? 'Ctrl+b %: o painel foi dividido lado a lado.' : 'Ctrl+b ": o painel foi dividido em cima e embaixo.')
    } else if (k === 'o') {
      const ps = paineis(jan.raiz)
      muda((x) => ({ ...x, ativo: ps[(ps.indexOf(x.ativo) + 1) % ps.length] }))
      setMsg('Ctrl+b o: o foco passou para o próximo painel.')
    } else if (k === 'x') {
      const r = fechar(jan.raiz, jan.ativo)
      if (!r) {
        if (janelas.length === 1) { setSolto(true); setMsg('Último painel fechado: a sessão terminou ([exited]). O que rodava nela parou.'); return }
        setJanelas(janelas.filter((_, i) => i !== j)); setJ(Math.max(0, j - 1)); setMsg('Ctrl+b x: o último painel fechou a janela.'); return
      }
      muda((x) => ({ ...x, raiz: r, ativo: paineis(r)[0] }))
      setMsg('Ctrl+b x: painel fechado (o tmux pergunta "kill-pane? (y/n)").')
    } else if (k === 'c') {
      const id = prox.current++
      setJanelas([...janelas, { nome: 'bash', raiz: { t: 'p', id }, ativo: id }]); setJ(janelas.length)
      setMsg(`Ctrl+b c: janela ${janelas.length} criada. A barra de baixo mostra todas.`)
    } else if (k === 'n') { setJ((j + 1) % janelas.length); setMsg('Ctrl+b n: próxima janela.') }
    else if (k === 'd') { setSolto(true); setMsg('Ctrl+b d: você saiu do tmux, mas a sessão continua rodando no servidor. Pode fechar o SSH, ir almoçar, voltar.') }
    else return
    setPrefixo(false)
  }

  useEffect(() => {
    const el = caixa.current
    if (!el) return
    const ouvir = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'b') { e.preventDefault(); setPrefixo(true); setMsg('Prefixo! Agora aperte a tecla do comando.'); return }
      if (prefixo && e.key.length === 1) { e.preventDefault(); tecla(e.key) }
    }
    el.addEventListener('keydown', ouvir)
    return () => el.removeEventListener('keydown', ouvir)
  })

  const desenhar = (x: Arvore): JSX.Element => x.t === 'p'
    ? <div key={x.id} className={`tx-painel ${x.id === jan.ativo ? 'ativo' : ''}`} onClick={() => setJanelas(janelas.map((w, i) => (i === j ? { ...w, ativo: x.id } : w)))}><span className="tx-prompt">marina@app-01:~$</span> {CONTEUDO[x.id % CONTEUDO.length]}<i className="tx-cursor" /></div>
    : <div className={`tx-split ${x.dir}`}>{desenhar(x.a)}{desenhar(x.b)}</div>

  return (
    <div className="vis tmux-sim">
      <div className="tx-tela" tabIndex={0} ref={caixa} aria-label="Terminal com tmux. Use Ctrl+b e uma tecla.">
        {solto ? (
          <div className="tx-solto">
            <pre>{`marina@app-01:~$ tmux ls\ndeploy: ${janelas.length} windows (created Sat Dec 12 09:20:41 2026)`}</pre>
            <button className="botao pequeno principal" onClick={() => { setSolto(false); setMsg('tmux attach -t deploy: tudo exatamente como você deixou.') }}>tmux attach -t deploy</button>
          </div>
        ) : (
          <>
            <div className="tx-area">{desenhar(jan.raiz)}</div>
            <div className="tx-barra">
              <span>[deploy]</span>
              {janelas.map((w, i) => <span key={i} className={i === j ? 'atual' : ''}>{i}:{w.nome}{i === j ? '*' : ''}</span>)}
              <span className="tx-hora">{prefixo ? '^B' : ''} "app-01" 09:20 12-Dec-26</span>
            </div>
          </>
        )}
      </div>
      <div className="tx-teclas">{TECLAS.map((t) => <button key={t.k} className="botao pequeno" disabled={solto} onClick={() => tecla(t.k)}><kbd>Ctrl+b</kbd> <kbd>{t.k}</kbd> {t.o}</button>)}</div>
      <p className="lab-evento">{msg}</p>
    </div>
  )
}

// ---------- queda de conexão ----------

function Queda() {
  const [com, setCom] = useState(true)
  const [caiu, setCaiu] = useState(false)
  return (
    <div className="vis queda">
      <div className="cam-exemplos">
        <button className={com ? 'ativo' : ''} onClick={() => { setCom(true); setCaiu(false) }}>migração dentro do tmux</button>
        <button className={!com ? 'ativo' : ''} onClick={() => { setCom(false); setCaiu(false) }}>migração direto no SSH</button>
      </div>
      <div className="qd-cadeia">
        <span className={`ro-no ${caiu ? 'off' : ''}`}>seu notebook</span>
        <span className={`qd-fio ${caiu ? 'cortado' : ''}`}>SSH</span>
        <span className="ro-no">sshd</span>
        <span className="qd-fio" />
        {com && <><span className="ro-no gw">tmux<small>servidor</small></span><span className="qd-fio" /></>}
        <span className={`ro-no ${caiu && !com ? 'morto' : 'destino'}`}>./migracao.sh<small>{caiu && !com ? 'morto (SIGHUP)' : 'lote 23 de 40'}</small></span>
      </div>
      <div className="lab-eventos"><button className="botao pequeno principal" disabled={caiu} onClick={() => setCaiu(true)}>O Wi-Fi caiu</button><button className="botao pequeno" onClick={() => setCaiu(false)}>Recomeçar</button></div>
      <p className={`lab-evento ${caiu && !com ? 'ruim' : ''}`}>
        {!caiu ? 'A migração vai levar 40 minutos.' : com ? 'O SSH caiu, mas o processo é filho do tmux, que continua rodando no servidor. Entre de novo e rode tmux attach.' : 'Quando o SSH cai, o terminal fecha e manda SIGHUP para tudo que rodava nele. A migração parou no meio, com o banco pela metade.'}
      </p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaAuto({
  abertura: 'Hoje à noite tem a migração do banco no db-01: 40 minutos de script. Você está conectado pelo SSH do hotel, que cai de vez em quando.',
  host: 'db-01',
  demorados: {
    './migracao.sh': {
      inicio: ['[09:20:44] conectando em loja@localhost', '[09:20:45] migrando lote 1 de 40 (pedidos 2019)...', '[09:21:47] migrando lote 2 de 40 (pedidos 2019)...'],
      fim: ['[09:59:02] migrando lote 39 de 40 (pedidos 2026)...', '[10:00:11] migrando lote 40 de 40 (pedidos 2026)...', '[10:01:30] migração concluída: 4.812.330 linhas em 40min 46s'],
    },
  },
  arquivos: { '/home/marina/migracao.sh': { c: '#!/bin/bash\n# migra os pedidos antigos para o esquema novo\n', perm: '-rwxr-xr-x' } },
  tarefas: [
    { texto: 'Veja se já existe alguma sessão', comando: 'tmux ls', combina: /^tmux\s+(ls|list-sessions)/ },
    { texto: 'Abra uma sessão com nome', comando: 'tmux new -s migracao', combina: /^tmux\s+(new|new-session)\s+.*-s\s+\S+/ },
    { texto: 'Comece a migração dentro dela', comando: './migracao.sh', combina: /^\.\/migracao\.sh/ },
    { texto: 'Saia sem parar nada (no tmux de verdade: Ctrl+b d)', comando: 'tmux detach', combina: /^tmux\s+detach/ },
    { texto: 'A conexão caiu e você entrou de novo. A sessão continua lá?', comando: 'tmux ls', combina: /^tmux\s+(ls|list-sessions)/ },
    { texto: 'Volte para a sessão', comando: 'tmux attach -t migracao', combina: /^tmux\s+(a|at|attach|attach-session)\b/ },
    { texto: 'Divida a tela para acompanhar outra coisa ao lado (Ctrl+b %)', comando: 'tmux split-window -h', combina: /^tmux\s+(split-window|splitw)/ },
    { texto: 'Terminado o trabalho, feche a sessão', comando: 'tmux kill-session -t migracao', combina: /^(tmux\s+kill-session|exit$)/ },
  ],
})

export const aulaTmux: Aula = {
  id: 'tmux',
  numero: 5,
  titulo: 'tmux',
  resumo: 'Várias telas num terminal só, e trabalho que sobrevive à queda da conexão.',
  aprende: ['sessões, janelas e painéis', 'o prefixo Ctrl+b', 'desanexar e voltar', 'compartilhar a tela com alguém'],
  minutos: 9,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="4" width="18" height="16" rx="1.5" /><path d="M12 4v13M12 10.5h9M3 17h18" /></svg>
  ),
  antes: ['ssh-avancado'],
  secoes: [
    { id: 'queda', titulo: 'Por que tmux', conteudo: (<><p>Tudo que você roda pelo SSH depende da conexão. Compare:</p><Queda /></>) },
    { id: 'teclas', titulo: 'Na mão', conteudo: (<><p>No tmux, todo atalho começa com o <b>prefixo</b> <kbd>Ctrl+b</kbd>: aperte, solte, e então a tecla do comando. Experimente:</p><TmuxSim /></>) },
    {
      id: 'conceitos', titulo: 'Sessão, janela, painel',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><b>sessão</b></td><td>o conjunto que sobrevive no servidor: <code>tmux new -s nome</code>, <code>tmux ls</code>, <code>tmux attach -t nome</code></td></tr>
            <tr><td><b>janela</b></td><td>como abas: <kbd>Ctrl+b c</kbd> cria, <kbd>Ctrl+b n</kbd> e <kbd>p</kbd> navegam, <kbd>Ctrl+b ,</kbd> renomeia</td></tr>
            <tr><td><b>painel</b></td><td>divisões da janela: <kbd>%</kbd> e <kbd>"</kbd> dividem, <kbd>o</kbd> ou as setas trocam, <kbd>z</kbd> amplia</td></tr>
            <tr><td><b>rolar</b></td><td><kbd>Ctrl+b [</kbd> entra no modo de rolagem; <kbd>q</kbd> sai</td></tr>
            <tr><td><b>a dois</b></td><td>duas pessoas no mesmo usuário rodando <code>tmux attach -t suporte</code> veem e digitam na mesma tela</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Instalar', 'apt install tmux', 'dnf install tmux'],
    ['Alternativa antiga', 'screen (Ctrl+a no lugar de Ctrl+b)', 'screen (EPEL)'],
    ['Configuração', '~/.tmux.conf', '~/.tmux.conf'],
  ],
  investigacoes: [
    {
      titulo: 'O upgrade parou no meio',
      sintoma: 'Comecei o apt full-upgrade do servidor pelo SSH, a VPN caiu, e agora o apt diz que está travado. Não sei se o upgrade terminou.',
      quem: 'Lucas, plantão',
      etapas: [
        {
          pergunta: 'O apt ainda está rodando?',
          opcoes: [
            { cmd: 'ps aux | grep -c "[a]pt"', saida: '0', nota: 'Nenhum apt rodando: ele morreu junto com a sessão SSH (SIGHUP).', certa: true },
          ],
        },
        {
          pergunta: 'Em que estado ficaram os pacotes?',
          opcoes: [
            { cmd: 'sudo apt install -f', saida: 'E: dpkg was interrupted, you must manually run \'sudo dpkg --configure -a\' to correct the problem.', nota: 'O dpkg foi interrompido no meio da configuração de algum pacote.', certa: true },
          ],
        },
      ],
      causa: 'O upgrade rodava direto na sessão SSH. A queda da VPN fechou o terminal e o SIGHUP matou o apt no meio.',
      solucao: ['tmux new -s upgrade', 'sudo dpkg --configure -a', 'sudo apt full-upgrade   # dentro do tmux, desta vez'],
    },
  ],
  cola: [
    ['tmux new -s nome', 'nova sessão com nome'],
    ['Ctrl+b d', 'desanexar (a sessão continua)'],
    ['tmux ls  ·  tmux attach -t nome', 'listar e voltar'],
    ['Ctrl+b %  ·  Ctrl+b "', 'dividir o painel'],
    ['Ctrl+b c  ·  Ctrl+b n', 'nova janela, próxima janela'],
    ['Ctrl+b [', 'rolar para cima (q sai)'],
    ['tmux kill-session -t nome', 'encerrar a sessão'],
  ],
  quiz: [
    { texto: 'A conexão SSH caiu enquanto um script rodava dentro do tmux. O script:', opcoes: ['Morreu', 'Continua rodando no servidor', 'Pausou', 'Reiniciou'], certa: 1, explica: 'O processo é do tmux, não da sua sessão SSH.' },
    { texto: 'Ctrl+b d faz o quê?', opcoes: ['Apaga o painel', 'Desanexa: sai e deixa a sessão rodando', 'Fecha a sessão', 'Duplica a janela'], certa: 1, explica: 'Depois, tmux attach volta para ela.' },
    { texto: 'Para ver as sessões que existem no servidor:', opcoes: ['tmux ps', 'tmux ls', 'ps tmux', 'tmux show'], certa: 1, explica: 'tmux ls (list-sessions).' },
    { texto: 'Ctrl+b % divide o painel:', opcoes: ['Em cima e embaixo', 'Lado a lado', 'Em quatro', 'Numa janela nova'], certa: 1, explica: '% lado a lado; " em cima e embaixo.' },
  ],
}
