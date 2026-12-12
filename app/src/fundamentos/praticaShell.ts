import { manuais } from './manuais'
import { ShellContas, type OpcoesContas } from './contas'
import { ShellSistema, type OpcoesSistema } from './sistema'
import { ShellRede, type OpcoesRede } from './rede'
import { ShellAuto, type OpcoesAuto } from './automacao'
import { ShellServicos, type OpcoesServicos } from './servicos'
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

/** O mesmo terminal de prática, com usuários, grupos, sudo e permissões de verdade. */
export function praticaContas(cfg: Omit<OpcoesContas, 'man'> & { abertura: string; tarefas: Pratica['tarefas'] }): Pratica {
  const { abertura, tarefas, ...opcoes } = cfg
  const criar = () => new ShellContas({ ...opcoes, man: manuais })
  const shell = (estado: Record<string, unknown>) => (estado.shell as ShellContas | undefined) ?? (estado.shell = criar())
  return {
    abertura,
    prompt: criar().prompt(),
    tarefas,
    executar(linha, estado) {
      const s = shell(estado)
      const out = s.rodar(linha)
      return { saida: out.replace(/\n$/, ''), prompt: s.prompt() }
    },
    completar: (linha, estado) => shell(estado).completar(linha),
  }
}

/** Terminal de prática de um servidor rodando: processos, memória, pacotes, serviços e logs. */
export function praticaSistema(cfg: Omit<OpcoesSistema, 'man'> & { abertura: string; tarefas: Pratica['tarefas'] }): Pratica {
  const { abertura, tarefas, ...opcoes } = cfg
  const criar = () => new ShellSistema({ ...opcoes, man: manuais })
  const shell = (estado: Record<string, unknown>) => (estado.shell as ShellSistema | undefined) ?? (estado.shell = criar())
  return {
    abertura,
    prompt: criar().prompt(),
    tarefas,
    executar(linha, estado) {
      const s = shell(estado)
      const out = s.rodar(linha)
      return { saida: out.replace(/\n$/, ''), prompt: s.prompt() }
    },
    completar: (linha, estado) => shell(estado).completar(linha),
  }
}

/** Terminal de prática de um servidor numa rede: ip, rotas, ping, DNS, DHCP e NetworkManager. */
export function praticaRede(cfg: Omit<OpcoesRede, 'man'> & { abertura: string; tarefas: Pratica['tarefas'] }): Pratica {
  const { abertura, tarefas, ...opcoes } = cfg
  const criar = () => new ShellRede({ ...opcoes, man: manuais })
  const shell = (estado: Record<string, unknown>) => (estado.shell as ShellRede | undefined) ?? (estado.shell = criar())
  return {
    abertura,
    prompt: criar().prompt(),
    tarefas,
    executar(linha, estado) {
      const s = shell(estado)
      const out = s.rodar(linha)
      return { saida: out.replace(/\n$/, ''), prompt: s.prompt() }
    },
    completar: (linha, estado) => shell(estado).completar(linha),
  }
}

export function praticaAuto(cfg: Omit<OpcoesAuto, 'man'> & { abertura: string; tarefas: Pratica['tarefas'] }): Pratica {
  const { abertura, tarefas, ...opcoes } = cfg
  const criar = () => new ShellAuto({ ...opcoes, man: manuais })
  const shell = (estado: Record<string, unknown>) => (estado.shell as ShellAuto | undefined) ?? (estado.shell = criar())
  return {
    abertura,
    prompt: criar().prompt(),
    tarefas,
    executar(linha, estado) {
      const s = shell(estado)
      const out = s.rodar(linha)
      return { saida: out.replace(/\n$/, ''), prompt: s.prompt() }
    },
    completar: (linha, estado) => shell(estado).completar(linha),
  }
}

export function praticaServicos(cfg: Omit<OpcoesServicos, 'man'> & { abertura: string; tarefas: Pratica['tarefas'] }): Pratica {
  const { abertura, tarefas, ...opcoes } = cfg
  const criar = () => new ShellServicos({ ...opcoes, man: manuais })
  const shell = (estado: Record<string, unknown>) => (estado.shell as ShellServicos | undefined) ?? (estado.shell = criar())
  return {
    abertura,
    prompt: criar().prompt(),
    tarefas,
    executar(linha, estado) {
      const s = shell(estado)
      const out = s.rodar(linha)
      return { saida: out.replace(/\n$/, ''), prompt: s.prompt() }
    },
    completar: (linha, estado) => shell(estado).completar(linha),
  }
}
