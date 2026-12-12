import { manuais } from './manuais'
import { ShellAula, type ArquivoInicial } from './shell'
import type { Pratica } from './tipos'

/** Um terminal de prática de verdade: cada aula entrega os arquivos e as tarefas. */
export function praticaShell(cfg: {
  abertura: string
  arquivos: Record<string, ArquivoInicial | string>
  tarefas: Pratica['tarefas']
  host?: string
  cwd?: string
}): Pratica {
  const criar = () => new ShellAula({ host: cfg.host, cwd: cfg.cwd, arquivos: cfg.arquivos, man: manuais })
  const shell = (estado: Record<string, unknown>) => (estado.shell as ShellAula | undefined) ?? (estado.shell = criar())
  return {
    abertura: cfg.abertura,
    prompt: criar().prompt(),
    tarefas: cfg.tarefas,
    executar(linha, estado) {
      const s = shell(estado)
      const out = s.rodar(linha)
      return { saida: out.replace(/\n$/, ''), prompt: s.prompt() }
    },
    completar: (linha, estado) => shell(estado).completar(linha),
  }
}
