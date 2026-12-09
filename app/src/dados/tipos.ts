export type Prioridade = 'P0' | 'P1' | 'P2' | 'P3'

export interface Servidor {
  id: string
  nome: string
  funcao: string
  distro?: string
  tipo?: 'nuvem'
  /** Posição no mapa, de 0 a 100 nos dois eixos. */
  x: number
  y: number
  /** Uso de disco em %, para a barra do nó. */
  uso?: number
  /** Uso de CPU e de memória em %, e há quantos dias o servidor está no ar. */
  cpu?: number
  ram?: number
  ip?: string
  no_ar_dias?: number
}

export interface Rede {
  nome: string
  faixa: string
}

export interface GuiaComando {
  cmd: string
  faz: string
  exemplo?: string
}

export interface Guia {
  titulo: string
  resumo: string
  aprender: string[]
  conceitos: { nome: string; texto: string }[]
  comandos: { grupo: string; itens: GuiaComando[] }[]
  cuidados?: string[]
}

export interface Capitulo {
  numero: number
  guia?: Guia
  titulo: string
  descricao: string
  niveis: number[]
  rede?: Rede
  servidores: Servidor[]
  conexoes: [string, string][]
}

export interface Mensagem {
  texto: string
  depois_de_minutos?: number
}

export interface Passo {
  texto: string
  /** Comando sugerido: um clique o digita no terminal. */
  comando?: string
  explica?: string
  /** Expressão regular testada contra cada linha digitada; quando casa, o passo fica feito. */
  quando?: string
  /** Passo final: fica feito quando o chamado é resolvido. */
  verificar?: boolean
}

export interface Dica {
  custo: number
  texto: string
}

export interface Chamado {
  id: number
  titulo: string
  nivel: number
  capitulo: number
  prioridade: Prioridade
  sla_minutos: number
  xp: number
  prova?: boolean
  rascunho?: boolean
  habilidades: string[]
  servidor: string
  maquina: { distro: string; modo: 'navegador' | 'local'; discos?: { nome: string; tamanho: string }[] }
  usuario: { nome: string; setor: string; mensagens: Mensagem[] }
  contexto?: string
  objetivo?: string
  passos?: Passo[]
  criterios: string[]
  dicas: Dica[]
  piora?: { aos_minutos: number; prioridade: Prioridade; mensagem: string }[]
  aprendizado?: string[]
  pasta: string
  scripts: { quebrar?: string; verificar?: string }
  explicacao?: string
}

export interface Conteudo {
  capitulos: Capitulo[]
  chamados: Chamado[]
  glossario: { termo: string; texto: string }[]
}
