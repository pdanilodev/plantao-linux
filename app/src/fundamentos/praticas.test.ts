import { describe, expect, it } from 'vitest'
import { aulaNavegar } from './aulaNavegar'
import { aulaArquivos } from './aulaArquivos'
import { aulaLerEditar } from './aulaLerEditar'
import { aulaDocumentacao } from './aulaDocumentacao'
import { aulaPipes } from './aulaPipes'
import { aulaTexto } from './aulaTexto'
import { aulaEncontrar } from './aulaEncontrar'
import { aulaCompactacao } from './aulaCompactacao'
import { aulaUsuarios } from './aulaUsuarios'
import { aulaSudo } from './aulaSudo'
import { aulaPermissoes } from './aulaPermissoes'
import { aulaLinks } from './aulaLinks'
import { aulaProcessos } from './aulaProcessos'
import { aulaMemoria } from './aulaMemoria'
import { aulaPacotes } from './aulaPacotes'
import { aulaSystemd } from './aulaSystemd'
import { aulaLogs } from './aulaLogs'
import { aulaDesempenho } from './aulaDesempenho'
import { aulaHardware } from './aulaHardware'
import { aulaSysctl } from './aulaSysctl'
import { aulaRedes } from './aulaRedes'
import { aulaConfigurarRede } from './aulaConfigurarRede'
import { aulaDns } from './aulaDns'
import { aulaDhcp } from './aulaDhcp'
import { aulaNtp } from './aulaNtp'
import { aulaSshAvancado } from './aulaSshAvancado'
import { aulaFirewall } from './aulaFirewall'
import { aulaShellScript } from './aulaShellScript'
import { aulaAgendamento } from './aulaAgendamento'
import { aulaBackup } from './aulaBackup'
import { aulaSeguranca } from './aulaSeguranca'
import { aulaTmux } from './aulaTmux'
import { aulaWeb } from './aulaWeb'
import { aulaNfs } from './aulaNfs'
import { aulaSamba } from './aulaSamba'
import { aulaEmail } from './aulaEmail'
import { aulaLdap } from './aulaLdap'
import { aulaLogsCentral } from './aulaLogsCentral'
import { aulaSquid } from './aulaSquid'
import { aulaFtp } from './aulaFtp'
import { aulaContainers } from './aulaContainers'



const AULAS = [aulaNavegar, aulaArquivos, aulaLerEditar, aulaDocumentacao, aulaPipes, aulaTexto, aulaEncontrar, aulaCompactacao, aulaUsuarios, aulaSudo, aulaPermissoes, aulaLinks, aulaProcessos, aulaMemoria, aulaPacotes, aulaSystemd, aulaLogs, aulaDesempenho, aulaHardware, aulaSysctl, aulaRedes, aulaConfigurarRede, aulaDns, aulaDhcp, aulaNtp, aulaSshAvancado, aulaFirewall, aulaShellScript, aulaAgendamento, aulaBackup, aulaSeguranca, aulaTmux, aulaWeb, aulaNfs, aulaSamba, aulaEmail, aulaLdap, aulaLogsCentral, aulaSquid, aulaFtp, aulaContainers]
const ERRO = /command not found|No such file|invalid option|cannot (access|stat|open)|unrecognized|Permission denied|not permitted|no terminal de prática não/

describe('módulos 2 e 3: as tarefas do terminal funcionam no shell da aula', () => {
  for (const aula of AULAS) {
    it(aula.id, () => {
      const p = aula.pratica!
      const estado: Record<string, unknown> = {}
      for (const t of p.tarefas) {
        expect(t.combina.test(t.comando), `${aula.id}: a regex não aceita "${t.comando}"`).toBe(true)
        const r = p.executar(t.comando, estado)
        if (/2>\s*\/dev\/null/.test(t.comando) || /\btente\b/i.test(t.texto)) continue
        expect(r.saida, `${aula.id}: ${t.comando}`).not.toMatch(ERRO)
      }
    })
  }
})
