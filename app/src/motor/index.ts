import type { Chamado } from '../dados/tipos'
import { MotorDemonstracao, temDemonstracao } from './demonstracao'
import type { Motor } from './tipos'
import { MotorV86, carregarManifesto } from './v86'

export type Disponibilidade = 'v86' | 'demonstracao' | 'local' | 'indisponivel'

/** Decide como a máquina de um chamado vai rodar neste navegador. */
export async function disponibilidade(chamado: Chamado): Promise<Disponibilidade> {
  const m = await carregarManifesto()
  if (m && chamado.maquina.modo === 'navegador' && m.imagens[chamado.maquina.distro]) return 'v86'
  if (temDemonstracao(chamado.id)) return 'demonstracao'
  if (chamado.maquina.modo === 'local') return 'local'
  return 'indisponivel'
}

export async function criarMotor(chamado: Chamado): Promise<Motor | null> {
  const d = await disponibilidade(chamado)
  if (d === 'v86') return new MotorV86((await carregarManifesto())!)
  if (d === 'demonstracao') return new MotorDemonstracao()
  return null
}
