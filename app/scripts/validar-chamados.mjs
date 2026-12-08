// Confere se todos os chamados seguem o formato. Uso: npm run validar-chamados
import { carregarConteudo } from './conteudo.mjs'

const OBRIGATORIOS = ['id', 'titulo', 'nivel', 'prioridade', 'sla_minutos', 'xp', 'servidor', 'maquina', 'usuario', 'criterios']
const { capitulos, chamados } = carregarConteudo()
const erros = []
const ids = new Set()
for (const c of chamados) {
  for (const campo of OBRIGATORIOS) if (c[campo] === undefined) erros.push(`#${c.id ?? '?'} (${c.pasta}): falta "${campo}"`)
  if (ids.has(c.id)) erros.push(`#${c.id}: id repetido`)
  ids.add(c.id)
  if (Math.floor(c.id / 10) !== 100 + c.nivel) erros.push(`#${c.id}: o número não corresponde ao nível ${c.nivel}`)
  const cap = capitulos.find((k) => k.numero === c.capitulo)
  if (!cap) erros.push(`#${c.id}: capítulo ${c.capitulo} sem capitulo.yaml`)
  else if (!cap.servidores.some((s) => s.id === c.servidor)) erros.push(`#${c.id}: servidor "${c.servidor}" não está no mapa do capítulo`)
  for (const [i, passo] of (c.passos ?? []).entries()) {
    if (!passo.texto) erros.push(`#${c.id}: passo ${i + 1} sem texto`)
    if (passo.quando) {
      try { new RegExp(passo.quando) } catch { erros.push(`#${c.id}: passo ${i + 1} com expressão inválida`) }
    }
  }
  if (!c.objetivo) erros.push(`#${c.id}: falta "objetivo"`)
  if (!c.rascunho && (!c.scripts.quebrar || !c.scripts.verificar)) erros.push(`#${c.id}: falta quebrar.sh ou verificar.sh`)
}
if (erros.length) {
  console.error(erros.map((e) => '✗ ' + e).join('\n'))
  process.exit(1)
}
for (const cap of capitulos) if (!cap.guia) erros.push(`capítulo ${cap.numero}: falta guia.yaml`)
if (erros.length) {
  console.error(erros.map((e) => '✗ ' + e).join('\n'))
  process.exit(1)
}
console.log(`✓ ${chamados.length} chamados em ${capitulos.length} capítulos, todos no formato.`)
