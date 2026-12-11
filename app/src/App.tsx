import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Fila, ProgressoCapitulo } from './componentes/Fila'
import { Guia, type AbaGuia } from './componentes/Guia'
import { Missao } from './componentes/Missao'
import { Tour, type EtapaTour } from './componentes/Tour'
import { TelaPequena } from './componentes/TelaPequena'
import { Gaveta } from './componentes/Gaveta'
import { Hud } from './componentes/Hud'
import { Mapa } from './componentes/Mapa'
import { BoasVindas, ProgressoModal, Resolvido } from './componentes/Modais'
import { PainelDireito } from './componentes/PainelDireito'
import { capitulo as achaCapitulo, chamadosDoCapitulo, conteudo, MINUTO_DE_JOGO_MS } from './dados/conteudo'
import { bloqueio, disponibilidade as dispEmpresa, estadoDoServidor, ordemDeJogo, resolvido } from './dados/jogo'
import type { Chamado } from './dados/tipos'
import { LeitorDeLinha, marcarPasso } from './dados/trilha'
import { criarMotor, disponibilidade, type Disponibilidade } from './motor'
import type { Criterio, Motor, RaioX } from './motor/tipos'
import { calcularXp, carregar, concluirAula, registrar, salvar, type Progresso } from './progresso/progresso'
import { Fundamentos } from './fundamentos/Fundamentos'
import type { Capitulo } from './dados/tipos'

const NOMES_DISTRO: Record<string, string> = { 'debian-12': 'Debian 12', 'rocky-9': 'Rocky 9', 'alpine-3.20': 'Alpine 3.20', 'ubuntu-24.04': 'Ubuntu 24.04' }
const CHAVE_BOAS_VINDAS = 'plantao.boasvindas'
const CHAVE_TOUR = 'plantao.tour'

/** O capítulo 0 não tem mapa nem chamados: são as aulas de fundamentos. */
const CAP_FUNDAMENTOS: Capitulo = { numero: 0, titulo: 'Fundamentos', descricao: 'Antes do plantão', niveis: [], servidores: [], conexoes: [] }

const lembrar = (chave: string) => {
  try { localStorage.setItem(chave, '1') } catch { /* sem armazenamento */ }
}
const jaViu = (chave: string) => {
  try { return Boolean(localStorage.getItem(chave)) } catch { return false }
}

const ETAPAS_TOUR: EtapaTour[] = [
  { alvo: '.painel-esq', titulo: 'A fila de chamados', texto: 'Aqui chegam os pedidos de ajuda do pessoal da Acme Cloud. Cada chamado é um problema real para resolver no terminal. Vermelho é urgente, amarelo pode esperar um pouco e azul é tranquilo.' },
  { alvo: '.no.incidente, .no.atencao', titulo: 'O servidor com problema pulsa', texto: 'O mapa mostra a infraestrutura da empresa. O servidor afetado acende e ganha um selo com o número do chamado. Clicar nele abre o terminal.' },
  { alvo: '.painel-dir', titulo: 'Raio-X, mentor e verificação', texto: 'O raio-X mostra por dentro do servidor o que cada comando mudou. Embaixo ficam as dicas do mentor e os critérios. Quando terminar, clique em Verificar.' },
  { alvo: '.hud-guia', titulo: 'O guia de cada capítulo', texto: 'Travou ou esqueceu um comando? O guia explica os conceitos e cada comando com um exemplo. Ele fica aberto até durante as provas.' },
]

function primeiroCapituloPendente(p: Progresso) {
  // Quem ainda não fez nada começa pelos fundamentos.
  if (!Object.keys(p.resolvidos).length && !Object.keys(p.aulas ?? {}).length) return 0
  for (const c of conteudo.capitulos) if (chamadosDoCapitulo(c.numero).some((h) => !h.rascunho && !resolvido(h, p))) return c.numero
  return conteudo.capitulos[0]?.numero ?? 1
}

export default function App() {
  const [progresso, setProgresso] = useState<Progresso>(carregar)
  const [capNum, setCapNum] = useState(() => primeiroCapituloPendente(carregar()))
  const [aberto, setAberto] = useState<Chamado>()
  const [gaveta, setGaveta] = useState(false)
  const [cheia, setCheia] = useState(false)
  const [motor, setMotor] = useState<Motor | null>(null)
  const [disp, setDisp] = useState<Disponibilidade>()
  const [raio, setRaio] = useState<RaioX>({})
  const [criterios, setCriterios] = useState<Criterio[]>([])
  const [verificando, setVerificando] = useState(false)
  const [agora, setAgora] = useState(Date.now())
  const [modalProgresso, setModalProgresso] = useState(false)
  const [boasVindas, setBoasVindas] = useState(() => {
    try { return !localStorage.getItem(CHAVE_BOAS_VINDAS) } catch { return true }
  })
  const [fim, setFim] = useState<{ chamado: Chamado; xp: number; segundos: number; dicas: number }>()
  const [recemResolvido, setRecemResolvido] = useState<string>()
  const [verFila, setVerFila] = useState(false)
  const [guia, setGuia] = useState<AbaGuia | null>(null)
  const [tour, setTour] = useState(false)
  const [feitos, setFeitos] = useState<Record<number, number[]>>({})
  const [pequena, setPequena] = useState(() => window.matchMedia('(max-width: 1199px)').matches)
  const [forcarMesa, setForcarMesa] = useState(false)

  const inicioDoPlantao = useRef(Date.now())
  const inicios = useRef(new Map<number, number>())
  const snapshot = useRef<unknown>()
  const motorRef = useRef<Motor | null>(null)
  const espera = useRef<number>()
  const abertoRef = useRef<Chamado>()

  const leitor = useRef(
    new LeitorDeLinha((linha) => {
      const c = abertoRef.current
      if (!c?.passos) return
      setFeitos((f) => {
        const atuais = new Set(f[c.id] ?? [])
        const i = marcarPasso(c.passos!, atuais, linha)
        if (i === null) return f
        return { ...f, [c.id]: [...atuais, i] }
      })
    }),
  )

  const cap = capNum === 0 ? CAP_FUNDAMENTOS : achaCapitulo(capNum)!
  const chamados = useMemo(() => chamadosDoCapitulo(capNum), [capNum])

  useEffect(() => salvar(progresso), [progresso])
  useEffect(() => {
    const m = window.matchMedia('(max-width: 1199px)')
    const t = () => setPequena(m.matches)
    m.addEventListener('change', t)
    return () => m.removeEventListener('change', t)
  }, [])
  useEffect(() => {
    document.body.classList.toggle('rolavel', pequena && forcarMesa)
  }, [pequena, forcarMesa])
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const abrir = useCallback(
    async (c: Chamado) => {
      if (bloqueio(c, chamadosDoCapitulo(c.capitulo), progresso) && !resolvido(c, progresso)) return
      motorRef.current?.encerrar()
      motorRef.current = null
      setMotor(null)
      setAberto(c)
      abertoRef.current = c
      setVerFila(false)
      setGaveta(true)
      setCriterios([])
      setRaio({})
      if (!inicios.current.has(c.id)) inicios.current.set(c.id, Date.now())
      const d = await disponibilidade(c)
      setDisp(d)
      const m = await criarMotor(c)
      if (!m) return
      await m.iniciar(c)
      motorRef.current = m
      snapshot.current = await m.salvarEstado()
      setMotor(m)
      setRaio(await m.raioX())
    },
    [progresso],
  )

  const abrirServidor = (id: string) => {
    const s = cap.servidores.find((v) => v.id === id)
    if (!s) return
    const { chamado } = estadoDoServidor(s, chamados, progresso)
    if (chamado) abrir(chamado)
    else if (aberto?.servidor === id) setGaveta(true)
  }

  const aposComando = () => {
    clearTimeout(espera.current)
    espera.current = window.setTimeout(async () => {
      if (motorRef.current) setRaio(await motorRef.current.raioX())
    }, 220)
  }

  const digitar = (comando: string) => {
    if (!motorRef.current) return
    setGaveta(true)
    motorRef.current.escrever(comando)
    leitor.current.receber(comando)
    window.dispatchEvent(new Event('plantao:focar-terminal'))
  }

  const comecarPrimeiro = () => {
    const c = [...chamados].sort(ordemDeJogo).find((h) => !resolvido(h, progresso) && !bloqueio(h, chamados, progresso))
    if (c) abrir(c)
  }

  const trocarCapitulo = (n: number) => {
    setCapNum(n)
    setGaveta(false)
    setAberto(undefined)
    abertoRef.current = undefined
    motorRef.current?.encerrar()
    motorRef.current = null
    setMotor(null)
    // O tour mostra o mapa: na primeira vez que a pessoa chega num capítulo com chamados.
    if (n > 0 && !jaViu(CHAVE_TOUR)) {
      lembrar(CHAVE_TOUR)
      setTour(true)
    }
  }

  const dicasAbertas = aberto ? (progresso.dicasAbertas[aberto.id] ?? 0) : 0
  const abrirDica = useCallback(() => {
    if (!aberto || aberto.prova || resolvido(aberto, progresso)) return
    const atual = progresso.dicasAbertas[aberto.id] ?? 0
    if (atual >= aberto.dicas.length) return
    setProgresso({ ...progresso, dicasAbertas: { ...progresso.dicasAbertas, [aberto.id]: atual + 1 } })
  }, [aberto, progresso])

  const verificar = useCallback(async () => {
    const m = motorRef.current
    if (!m || !aberto || verificando) return
    setVerificando(true)
    const r = await m.verificar()
    setCriterios(r)
    setVerificando(false)
    const tudo = aberto.criterios.every((t) => r.find((x) => x.texto === t)?.ok)
    if (!tudo || resolvido(aberto, progresso)) return
    const segundos = (Date.now() - (inicios.current.get(aberto.id) ?? Date.now())) / 1000
    const usadas = progresso.dicasAbertas[aberto.id] ?? 0
    const custo = aberto.dicas.slice(0, usadas).reduce((s, d) => s + d.custo, 0)
    const estourou = aberto.nivel >= 4 && segundos * 1000 > aberto.sla_minutos * MINUTO_DE_JOGO_MS
    const xp = calcularXp(aberto.xp, custo, estourou)
    setProgresso(registrar(progresso, aberto.id, { em: Date.now(), segundos: Math.round(segundos), dicas: usadas, xp }))
    setGaveta(false)
    setCheia(false)
    setRecemResolvido(aberto.servidor)
    setTimeout(() => setRecemResolvido(undefined), 2600)
    setTimeout(() => setFim({ chamado: aberto, xp, segundos, dicas: usadas }), 700)
  }, [aberto, progresso, verificando])

  const desfazer = async () => {
    if (!motorRef.current || snapshot.current === undefined) return
    await motorRef.current.restaurar(snapshot.current)
    setRaio(await motorRef.current.raioX())
    setCriterios([])
  }

  const proximo = fim
    ? [...chamadosDoCapitulo(fim.chamado.capitulo)]
        .sort(ordemDeJogo)
        .find((c) => c.id !== fim.chamado.id && !resolvido(c, progresso) && !bloqueio(c, chamadosDoCapitulo(c.capitulo), progresso))
    : undefined

  // Atalhos: Esc fecha, Ctrl+Enter verifica, ? pede dica.
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      const digitando = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if (e.key === 'Escape' && gaveta && !fim && !modalProgresso && guia === null && !tour) setGaveta(false)
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) verificar()
      else if (e.key === '?' && !digitando && !(e.target as HTMLElement)?.closest?.('.xterm')) abrirDica()
    }
    window.addEventListener('keydown', t)
    return () => window.removeEventListener('keydown', t)
  }, [gaveta, fim, modalProgresso, guia, tour, verificar, abrirDica])

  // Tempo do chamado aberto: decide as mensagens do usuário, o SLA e a piora.
  const decorrido = aberto ? agora - (inicios.current.get(aberto.id) ?? agora) : 0
  const minutosDeJogo = decorrido / MINUTO_DE_JOGO_MS
  const mensagens = aberto ? aberto.usuario.mensagens.filter((m) => minutosDeJogo >= (m.depois_de_minutos ?? 0)) : []
  const piora = aberto && aberto.nivel >= 4 && !resolvido(aberto, progresso) ? aberto.piora?.filter((p) => minutosDeJogo >= p.aos_minutos).at(-1) : undefined
  const slaRestante = aberto ? (aberto.sla_minutos * MINUTO_DE_JOGO_MS - decorrido) / 1000 : undefined

  const incidentes = cap.servidores.filter((s) => estadoDoServidor(s, chamados, progresso).estado === 'incidente').length
  const servidores = cap.servidores.filter((s) => s.tipo !== 'nuvem').length

  if (pequena && !forcarMesa)
    return (
      <>
        <TelaPequena aoAbrirGuia={() => setGuia('jogar')} aoContinuar={() => setForcarMesa(true)} />
        {guia !== null && <Guia capitulos={conteudo.capitulos} chamados={conteudo.chamados} glossario={conteudo.glossario} resolvidos={new Set(Object.keys(progresso.resolvidos).map(Number))} aoAbrirChamado={() => setForcarMesa(true)} inicial={guia} aoFechar={() => setGuia(null)} aoVerTour={() => { setGuia(null); setForcarMesa(true); setTour(true) }} />}
      </>
    )

  return (
    <main className="palco">
      <div className="pontos" />
      <Hud
        capitulo={cap}
        capitulos={conteudo.capitulos}
        capituloLiberado={() => true}
        aoTrocarCapitulo={trocarCapitulo}
        fundamentos={capNum === 0}
        servidores={servidores}
        incidentes={incidentes}
        disponibilidade={dispEmpresa(chamados, progresso)}
        segundosDePlantao={(agora - inicioDoPlantao.current) / 1000}
        xp={progresso.xp}
        aoAbrirProgresso={() => setModalProgresso(true)}
        aoAbrirGuia={() => setGuia(capNum === 0 ? 'jogar' : capNum)}
        aoVerTour={() => { if (capNum === 0) trocarCapitulo(1); setGaveta(false); setTour(true) }}
      />
      {capNum === 0 ? (
        <Fundamentos
          progresso={progresso}
          aoConcluir={(id, xp) => setProgresso((p) => concluirAula(p, id, xp))}
          aoIrParaCapitulo1={() => trocarCapitulo(1)}
        />
      ) : (<>
      {aberto && !verFila ? (
        <aside className="painel-esq vidro" aria-label="Chamado aberto">
          <Missao
            chamado={aberto}
            feitos={new Set(feitos[aberto.id] ?? [])}
            resolvido={resolvido(aberto, progresso)}
            slaRestante={slaRestante}
            mensagens={mensagens}
            alerta={piora ? `${piora.prioridade} · ${piora.mensagem}` : undefined}
            aoVerFila={() => setVerFila(true)}
            aoDigitar={digitar}
            aoAbrirGuia={() => setGuia(aberto.capitulo)}
          />
          <ProgressoCapitulo capitulo={cap} chamados={chamados} progresso={progresso} aberto={aberto} />
        </aside>
      ) : (
        <Fila capitulo={cap} chamados={chamados} progresso={progresso} aberto={aberto} slaRestante={slaRestante} aoAbrir={abrir} />
      )}
      <Mapa capitulo={cap} chamados={chamados} progresso={progresso} selecionado={gaveta ? aberto?.servidor : undefined} recuado={gaveta} recemResolvido={recemResolvido} aoAbrirServidor={abrirServidor} />
      <PainelDireito
        servidor={aberto?.servidor}
        chamado={aberto}
        raio={raio}
        criterios={criterios}
        verificando={verificando}
        dicasAbertas={dicasAbertas}
        podeVerificar={Boolean(motor)}
        aoVerificar={verificar}
        aoAbrirDica={abrirDica}
        aoComecar={comecarPrimeiro}
        aoComoJogar={() => setGuia('jogar')}
      />
      <Gaveta
        aberta={gaveta}
        cheia={cheia}
        chamado={aberto}
        distro={aberto ? NOMES_DISTRO[aberto.maquina.distro] ?? aberto.maquina.distro : undefined}
        motor={motor}
        disponibilidade={disp}
        aoComando={aposComando}
        aoDados={(d) => leitor.current.receber(d)}
        aoDesfazer={desfazer}
        aoAlternarCheia={() => setCheia(!cheia)}
        aoFechar={() => setGaveta(false)}
        aoAtalho={(t) => (t === 'verificar' ? verificar() : setGaveta(false))}
      />
      </>)}
      {boasVindas && (
        <BoasVindas
          fundamentos={capNum === 0}
          aoComecar={() => {
            lembrar(CHAVE_BOAS_VINDAS)
            setBoasVindas(false)
            if (capNum > 0) {
              lembrar(CHAVE_TOUR)
              setTour(true)
            }
          }}
        />
      )}
      {fim && <Resolvido {...fim} aoFechar={() => setFim(undefined)} aoProximo={proximo ? () => { setFim(undefined); abrir(proximo) } : undefined} />}
      {tour && <Tour etapas={ETAPAS_TOUR} textoFinal="Abrir o primeiro chamado" aoPular={() => setTour(false)} aoTerminar={() => { setTour(false); comecarPrimeiro() }} />}
      {guia !== null && <Guia capitulos={conteudo.capitulos} chamados={conteudo.chamados} glossario={conteudo.glossario} resolvidos={new Set(Object.keys(progresso.resolvidos).map(Number))} aoDigitar={motor && aberto ? (cmd) => { setGuia(null); digitar(cmd) } : undefined} aoAbrirChamado={(c) => { setGuia(null); setCapNum(c.capitulo); abrir(c) }} inicial={guia} aoFechar={() => setGuia(null)} aoVerTour={() => { setGuia(null); setGaveta(false); setTour(true) }} />}
      {modalProgresso && <ProgressoModal progresso={progresso} aoTrocar={setProgresso} aoFechar={() => setModalProgresso(false)} />}
    </main>
  )
}
