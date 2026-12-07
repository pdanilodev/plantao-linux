import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Fila } from './componentes/Fila'
import { Gaveta } from './componentes/Gaveta'
import { Hud } from './componentes/Hud'
import { Mapa } from './componentes/Mapa'
import { BoasVindas, ProgressoModal, Resolvido } from './componentes/Modais'
import { PainelDireito } from './componentes/PainelDireito'
import { capitulo as achaCapitulo, chamadosDoCapitulo, conteudo, MINUTO_DE_JOGO_MS } from './dados/conteudo'
import { bloqueio, disponibilidade as dispEmpresa, estadoDoServidor, porPrioridade, resolvido } from './dados/jogo'
import type { Chamado } from './dados/tipos'
import { criarMotor, disponibilidade, type Disponibilidade } from './motor'
import type { Criterio, Motor, RaioX } from './motor/tipos'
import { calcularXp, carregar, registrar, salvar, type Progresso } from './progresso/progresso'

const NOMES_DISTRO: Record<string, string> = { 'debian-12': 'Debian 12', 'rocky-9': 'Rocky 9', 'alpine-3.20': 'Alpine 3.20', 'ubuntu-24.04': 'Ubuntu 24.04' }
const CHAVE_BOAS_VINDAS = 'plantao.boasvindas'

function primeiroCapituloPendente(p: Progresso) {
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

  const inicioDoPlantao = useRef(Date.now())
  const inicios = useRef(new Map<number, number>())
  const snapshot = useRef<unknown>()
  const motorRef = useRef<Motor | null>(null)
  const espera = useRef<number>()

  const cap = achaCapitulo(capNum)!
  const chamados = useMemo(() => chamadosDoCapitulo(capNum), [capNum])

  useEffect(() => salvar(progresso), [progresso])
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
        .sort(porPrioridade)
        .find((c) => c.id !== fim.chamado.id && !resolvido(c, progresso) && !bloqueio(c, chamadosDoCapitulo(c.capitulo), progresso))
    : undefined

  // Atalhos: Esc fecha, Ctrl+Enter verifica, ? pede dica.
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      const digitando = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if (e.key === 'Escape' && gaveta && !fim && !modalProgresso) setGaveta(false)
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) verificar()
      else if (e.key === '?' && !digitando && !(e.target as HTMLElement)?.closest?.('.xterm')) abrirDica()
    }
    window.addEventListener('keydown', t)
    return () => window.removeEventListener('keydown', t)
  }, [gaveta, fim, modalProgresso, verificar, abrirDica])

  // Tempo do chamado aberto: decide as mensagens do usuário, o SLA e a piora.
  const decorrido = aberto ? agora - (inicios.current.get(aberto.id) ?? agora) : 0
  const minutosDeJogo = decorrido / MINUTO_DE_JOGO_MS
  const mensagens = aberto ? aberto.usuario.mensagens.filter((m) => minutosDeJogo >= (m.depois_de_minutos ?? 0)) : []
  const piora = aberto && aberto.nivel >= 4 && !resolvido(aberto, progresso) ? aberto.piora?.filter((p) => minutosDeJogo >= p.aos_minutos).at(-1) : undefined
  const slaRestante = aberto ? (aberto.sla_minutos * MINUTO_DE_JOGO_MS - decorrido) / 1000 : undefined

  const incidentes = cap.servidores.filter((s) => estadoDoServidor(s, chamados, progresso).estado === 'incidente').length
  const servidores = cap.servidores.filter((s) => s.tipo !== 'nuvem').length

  return (
    <main className="palco">
      <div className="pontos" />
      <Hud
        capitulo={cap}
        capitulos={conteudo.capitulos}
        capituloLiberado={() => true}
        aoTrocarCapitulo={(n) => {
          setCapNum(n)
          setGaveta(false)
          setAberto(undefined)
          motorRef.current?.encerrar()
          motorRef.current = null
          setMotor(null)
        }}
        servidores={servidores}
        incidentes={incidentes}
        disponibilidade={dispEmpresa(chamados, progresso)}
        segundosDePlantao={(agora - inicioDoPlantao.current) / 1000}
        xp={progresso.xp}
        aoAbrirProgresso={() => setModalProgresso(true)}
      />
      <Fila
        capitulo={cap}
        chamados={chamados}
        progresso={progresso}
        aberto={aberto}
        slaRestante={slaRestante}
        mensagens={mensagens}
        alerta={piora ? `${piora.prioridade} · ${piora.mensagem}` : undefined}
        aoAbrir={abrir}
      />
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
      />
      <Gaveta
        aberta={gaveta}
        cheia={cheia}
        chamado={aberto}
        distro={aberto ? NOMES_DISTRO[aberto.maquina.distro] ?? aberto.maquina.distro : undefined}
        motor={motor}
        disponibilidade={disp}
        aoComando={aposComando}
        aoDesfazer={desfazer}
        aoAlternarCheia={() => setCheia(!cheia)}
        aoFechar={() => setGaveta(false)}
        aoAtalho={(t) => (t === 'verificar' ? verificar() : setGaveta(false))}
      />
      {boasVindas && (
        <BoasVindas
          aoComecar={() => {
            try { localStorage.setItem(CHAVE_BOAS_VINDAS, '1') } catch { /* sem armazenamento */ }
            setBoasVindas(false)
          }}
        />
      )}
      {fim && <Resolvido {...fim} aoFechar={() => setFim(undefined)} aoProximo={proximo ? () => { setFim(undefined); abrir(proximo) } : undefined} />}
      {modalProgresso && <ProgressoModal progresso={progresso} aoTrocar={setProgresso} aoFechar={() => setModalProgresso(false)} />}
    </main>
  )
}
