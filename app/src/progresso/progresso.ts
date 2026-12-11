/** Progresso da pessoa: guardado só no navegador, exportável em arquivo ou em código. */

export interface Resolucao {
  /** Quando foi resolvido (ms desde 1970). */
  em: number
  /** Duração em segundos. */
  segundos: number
  dicas: number
  xp: number
}

export interface Progresso {
  versao: 1
  xp: number
  resolvidos: Record<number, Resolucao>
  dicasAbertas: Record<number, number>
  /** Aulas da trilha concluídas: id da aula e quando (segundos desde 1970). */
  aulas?: Record<string, number>
}

export const VAZIO: Progresso = { versao: 1, xp: 0, resolvidos: {}, dicasAbertas: {}, aulas: {} }

/** XP necessário para chegar a cada nível. O nível 1 começa em 0. */
export const XP_POR_NIVEL = 300

export function nivelDe(xp: number) {
  const nivel = Math.min(12, Math.floor(xp / XP_POR_NIVEL) + 1)
  const base = (nivel - 1) * XP_POR_NIVEL
  return { nivel, noNivel: xp - base, total: XP_POR_NIVEL }
}

/** XP de um chamado: o valor cheio, menos o custo das dicas e metade se o SLA estourou. */
export function calcularXp(xpBase: number, custoDicas: number, slaEstourado: boolean) {
  const bruto = Math.max(0, xpBase - custoDicas)
  return slaEstourado ? Math.round(bruto / 2) : bruto
}

export function registrar(p: Progresso, id: number, r: Resolucao): Progresso {
  if (p.resolvidos[id]) return p
  return { ...p, xp: p.xp + r.xp, resolvidos: { ...p.resolvidos, [id]: r } }
}

/** Marca uma aula da trilha como concluída. Refazer não muda nada. */
export function concluirAula(p: Progresso, id: string, em = Date.now()): Progresso {
  if (p.aulas?.[id] !== undefined) return p
  return { ...p, aulas: { ...(p.aulas ?? {}), [id]: Math.round(em / 1000) } }
}

// ---------- código de progresso ----------
// Formato: PL1-<dados em base64url>-<verificação>. Curto o bastante para copiar e colar.

const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const deb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))

function soma(s: string) {
  let h = 7
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1296
  return h.toString(36).padStart(2, '0').toUpperCase()
}

export function codificar(p: Progresso): string {
  const compacto = {
    x: p.xp,
    r: Object.entries(p.resolvidos).map(([id, r]) => [Number(id), r.segundos, r.dicas, r.xp, Math.round(r.em / 1000)]),
    ...(p.aulas && Object.keys(p.aulas).length ? { a: p.aulas } : {}),
  }
  const dados = b64(JSON.stringify(compacto))
  return `PL1-${dados}-${soma(dados)}`
}

export function decodificar(codigo: string): Progresso {
  const m = codigo.trim().match(/^PL1-([A-Za-z0-9_-]+)-([0-9A-Z]{2})$/)
  if (!m) throw new Error('Esse código não parece um código de progresso do plantão.')
  if (soma(m[1]) !== m[2]) throw new Error('O código está incompleto ou foi digitado errado.')
  const c = JSON.parse(deb64(m[1])) as { x: number; r: [number, number, number, number, number][]; a?: Record<string, number> }
  const resolvidos: Record<number, Resolucao> = {}
  for (const [id, segundos, dicas, xp, em] of c.r) resolvidos[id] = { segundos, dicas, xp, em: em * 1000 }
  return { versao: 1, xp: c.x, resolvidos, dicasAbertas: {}, aulas: c.a ?? {} }
}

// ---------- arquivo e armazenamento ----------

export function paraArquivo(p: Progresso) {
  return JSON.stringify({ app: 'plantao.linux', exportadoEm: new Date().toISOString(), progresso: p }, null, 2)
}

export function deArquivo(texto: string): Progresso {
  const d = JSON.parse(texto)
  const p = d?.progresso
  if (d?.app !== 'plantao.linux' || p?.versao !== 1) throw new Error('Esse arquivo não é um progresso do plantão.')
  return p as Progresso
}

const CHAVE = 'plantao.progresso.v1'

export function carregar(): Progresso {
  try {
    const t = localStorage.getItem(CHAVE)
    return t ? { ...VAZIO, ...(JSON.parse(t) as Progresso) } : VAZIO
  } catch {
    return VAZIO
  }
}

export function salvar(p: Progresso) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(p))
  } catch {
    /* navegador sem armazenamento: o jogo continua, só não lembra depois */
  }
}
