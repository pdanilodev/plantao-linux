import { useState } from 'react'
import { Classificar } from './Interativos'
import { campoCronOk } from './automacao'
import { praticaAuto } from './praticaShell'
import type { Aula } from './tipos'

// ---------- explicador de cron ----------

const PRESETS = ['30 3 * * *', '*/15 * * * *', '0 8 * * 1-5', '0 0 1 * *', '0 9,18 * * *', '0 3 15 * 1']
const NOMES_CAMPO = ['minuto', 'hora', 'dia do mês', 'mês', 'dia da semana']
const LIMITES: [number, number][] = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]]
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
const DIAS_CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MESES = ['', 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

const valores = (campo: string, min: number, max: number) => {
  const s = new Set<number>()
  for (const parte of campo.split(',')) {
    const [base, passo] = parte.split('/')
    const [a, b] = base === '*' ? [min, max] : base.split('-').map(Number)
    for (let v = a; v <= (b ?? (passo ? max : a)); v += Number(passo ?? 1)) s.add(v)
  }
  return s
}

function descrever(f: string[]) {
  const [mi, h, dm, me, ds] = f
  const lista = (c: string, nome: (n: number) => string) => c.split(',').map((p) => (p.includes('-') ? `de ${nome(+p.split('-')[0])} a ${nome(+p.split('-')[1])}` : nome(+p))).join(' e ')
  let quando = ''
  if (mi.startsWith('*/')) quando = `a cada ${mi.slice(2)} minutos`
  else if (mi === '*') quando = 'a cada minuto'
  if (!quando) {
    if (h === '*') quando = `no minuto ${mi} de toda hora`
    else if (h.startsWith('*/')) quando = `no minuto ${mi}, a cada ${h.slice(2)} horas`
    else quando = `às ${h.split(',').map((x) => `${x.padStart(2, '0')}:${mi.padStart(2, '0')}`).join(' e às ')}`
  } else if (h !== '*') quando += ` entre ${h.replace('-', 'h e ')}h`
  const partes = [quando]
  if (dm !== '*') partes.push(`no dia ${lista(dm, String)} do mês`)
  if (me !== '*') partes.push(`em ${lista(me, (n) => MESES[n])}`)
  if (ds !== '*') partes.push(`${dm !== '*' ? 'ou ' : ''}${ds === '1-5' ? 'de segunda a sexta' : `toda ${lista(ds, (n) => DIAS[n])}`}`)
  if (dm === '*' && ds === '*' && me === '*') partes.push('todos os dias')
  return partes.join(', ')
}

function proximas(f: string[], n = 5) {
  const [mi, h, dm, me, ds] = f.map((c, i) => valores(c, LIMITES[i][0], LIMITES[i][1]))
  if (ds.has(7)) ds.add(0)
  const ambos = f[2] !== '*' && f[4] !== '*'
  const out: string[] = []
  for (let t = Date.UTC(2026, 11, 12, 9, 21); out.length < n && t < Date.UTC(2028, 0, 1); t += 60e3) {
    const d = new Date(t)
    const casaDia = ambos ? dm.has(d.getUTCDate()) || ds.has(d.getUTCDay()) : dm.has(d.getUTCDate()) && ds.has(d.getUTCDay())
    if (mi.has(d.getUTCMinutes()) && h.has(d.getUTCHours()) && casaDia && me.has(d.getUTCMonth() + 1)) out.push(`${DIAS_CURTO[d.getUTCDay()]} ${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`)
  }
  return out
}

function ExplicadorCron() {
  const [expr, setExpr] = useState('30 3 * * *')
  const f = expr.trim().split(/\s+/)
  const erro = f.length !== 5 ? 'são 5 campos, separados por espaço' : f.map((c, i) => (campoCronOk(c, LIMITES[i][0], LIMITES[i][1]) && /^[\d*,/-]+$/.test(c) ? '' : `${NOMES_CAMPO[i]} inválido: "${c}"`)).find(Boolean)
  return (
    <div className="vis explicador-cron">
      <div className="cam-exemplos">{PRESETS.map((p) => <button key={p} className={expr === p ? 'ativo' : ''} onClick={() => setExpr(p)}><code>{p}</code></button>)}</div>
      <input className={`ec-entrada ${erro ? 'erro' : ''}`} value={expr} onChange={(e) => setExpr(e.target.value)} spellCheck={false} aria-label="Expressão do cron" />
      <div className="ec-campos">
        {NOMES_CAMPO.map((n, i) => <div key={n} className={f[i] && !(erro ?? '').startsWith(n) ? '' : 'ruim'}><code>{f[i] ?? '?'}</code><small>{n}</small><small className="ec-lim">{LIMITES[i][0]}–{LIMITES[i][1]}</small></div>)}
      </div>
      {erro ? (
        <p className="lab-evento ruim">{erro}. O crontab recusaria essa linha.</p>
      ) : (
        <>
          <p className="lab-evento"><b>Roda {descrever(f)}.</b></p>
          <div className="ec-proximas"><small>próximas execuções, a partir de sáb 12/12 09:20</small>{proximas(f).map((x) => <code key={x}>{x}</code>)}</div>
          {f[2] !== '*' && f[4] !== '*' && <p className="vis-nota alerta">Pegadinha do cron: com dia do mês <b>e</b> dia da semana preenchidos, ele roda quando <b>qualquer um</b> dos dois casar, não os dois juntos.</p>}
        </>
      )}
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaAuto({
  abertura: 'Dois agendamentos para criar no app-01: o backup das 3h30 no crontab, e um relatório em dias úteis como timer do systemd, que já está escrito em /etc/systemd/system.',
  host: 'app-01',
  arquivos: {
    '/usr/local/bin/backup.sh': { c: '#!/bin/bash\nset -euo pipefail\nrsync -a /srv/app/ /mnt/backup/app/\necho "backup ok: $(date +%F)"\n', perm: '-rwxr-xr-x' },
    '/usr/local/bin/relatorio.sh': { c: '#!/bin/bash\nset -euo pipefail\necho "gerando relatório de $(date +%F)"\necho "pronto: /srv/relatorios/$(date +%F).csv"\n', perm: '-rwxr-xr-x' },
    '/etc/systemd/system/relatorio.service': '[Unit]\nDescription=Relatório de vendas\n\n[Service]\nType=oneshot\nExecStart=/usr/local/bin/relatorio.sh\n',
    '/etc/systemd/system/relatorio.timer': '[Unit]\nDescription=Relatório de vendas nos dias úteis\n\n[Timer]\nOnCalendar=Mon..Fri 07:00\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n',
  },
  tarefas: [
    { texto: 'Veja se você já tem agendamentos', comando: 'crontab -l', combina: /^crontab\s+-l/ },
    { texto: 'Tente agendar com a hora errada (25h)', comando: "echo '30 25 * * * /usr/local/bin/backup.sh' | crontab -", combina: /^echo\s+.*\|\s*crontab\s+-/ },
    { texto: 'Agende o backup para 3h30, guardando a saída num log', comando: "echo '30 3 * * * /usr/local/bin/backup.sh >> /tmp/backup.log 2>&1' | crontab -", combina: /^echo\s+['"]30\s+3\s+\*\s+\*\s+\*\s+.*backup\.sh.*\|\s*crontab\s+-/ },
    { texto: 'Confira o crontab', comando: 'crontab -l', combina: /^crontab\s+-l/ },
    { texto: 'Leia o timer do relatório', comando: 'cat /etc/systemd/system/relatorio.timer', combina: /^(cat|systemctl\s+cat)\s+.*relatorio\.timer/ },
    { texto: 'Pergunte ao systemd quando "Mon..Fri 07:00" roda', comando: "systemd-analyze calendar 'Mon..Fri 07:00'", combina: /^systemd-analyze\s+calendar\s+/ },
    { texto: 'Ligue o timer agora e no boot', comando: 'sudo systemctl enable --now relatorio.timer', combina: /^sudo\s+systemctl\s+enable\s+--now\s+relatorio\.timer/ },
    { texto: 'Veja a fila de timers', comando: 'systemctl list-timers', combina: /^systemctl\s+list-timers/ },
    { texto: 'Rode o serviço uma vez, agora, para testar', comando: 'sudo systemctl start relatorio.service', combina: /^sudo\s+systemctl\s+start\s+relatorio(\.service)?$/ },
    { texto: 'Veja o que ele escreveu', comando: 'journalctl -u relatorio', combina: /^(sudo\s+)?journalctl\s+.*-u\s+relatorio/ },
  ],
})

export const aulaAgendamento: Aula = {
  id: 'agendamento',
  numero: 2,
  titulo: 'Agendamento: cron e timers',
  resumo: 'Fazer o servidor trabalhar enquanto você dorme, e saber se ele trabalhou.',
  aprende: ['os cinco campos do cron', 'crontab do usuário e /etc/cron.d', 'timers do systemd', 'testar antes de confiar', 'onde ver se rodou'],
  minutos: 12,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4M12 13v3l2 1.5" /></svg>
  ),
  antes: ['shell-script', 'systemd'],
  secoes: [
    { id: 'cinco', titulo: 'Os cinco campos', conteudo: (<><p>Cada linha do crontab é <code>minuto hora dia-do-mês mês dia-da-semana comando</code>. Escreva uma expressão ou escolha um exemplo:</p><ExplicadorCron /></>) },
    {
      id: 'onde', titulo: 'Onde ficam os agendamentos',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>crontab -e</code> / <code>crontab -l</code></td><td>o crontab do seu usuário; roda como você</td></tr>
            <tr><td><code>/etc/cron.d/arquivo</code></td><td>agendamentos de sistema; têm um sexto campo: o usuário</td></tr>
            <tr><td><code>/etc/cron.daily/</code> e parecidos</td><td>scripts executáveis que rodam uma vez por dia, semana ou mês</td></tr>
            <tr><td><code>systemctl list-timers</code></td><td>os timers do systemd, com a próxima e a última execução</td></tr>
          </tbody>
        </table>
      ),
    },
    {
      id: 'ambiente', titulo: 'Funcionou na mão, falhou no cron',
      conteudo: (
        <>
          <p>O cron roda o comando com um ambiente mínimo, sem o seu terminal. As diferenças que mais derrubam scripts:</p>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td>PATH curto (<code>/usr/bin:/bin</code>)</td><td>comandos em /usr/local/bin ou /usr/sbin não são achados: use caminhos completos</td></tr>
              <tr><td>pasta inicial é o home</td><td>caminhos relativos apontam para o lugar errado: use caminhos absolutos</td></tr>
              <tr><td>sem as suas variáveis</td><td>nada do .bashrc: defina no próprio script</td></tr>
              <tr><td>a saída vai para "e-mail"</td><td>sem servidor de e-mail, ela some: redirecione com <code>&gt;&gt; arq.log 2&gt;&amp;1</code></td></tr>
              <tr><td><code>%</code> é especial no crontab</td><td><code>date +%F</code> na linha do cron quebra: escape como <code>\%</code> ou chame um script</td></tr>
            </tbody>
          </table>
        </>
      ),
    },
    {
      id: 'timer', titulo: 'cron ou timer do systemd?',
      conteudo: (
        <>
          <p>Um timer é um par de arquivos: o <code>.service</code> diz o que rodar, o <code>.timer</code> diz quando. Dá mais trabalho, mas ganha log no journal, <code>Persistent=true</code> (roda o que perdeu enquanto a máquina estava desligada) e dependências.</p>
          <Classificar
            instrucao="Para cada caso, qual você usaria?"
            grupos={[
              { id: 'cron', nome: 'uma linha no cron', cor: '#F2C14E' },
              { id: 'timer', nome: 'timer do systemd', cor: '#7DA3C8' },
            ]}
            itens={[
              { texto: 'Limpar a pasta de downloads de um usuário toda noite', grupo: 'cron', explica: 'Simples, do próprio usuário, sem dependências: o crontab resolve.' },
              { texto: 'Backup de um notebook que fica desligado de madrugada', grupo: 'timer', explica: 'Persistent=true roda o que foi perdido assim que a máquina liga.' },
              { texto: 'Rotina que só pode rodar depois que o banco subir', grupo: 'timer', explica: 'O .service pode declarar After= e Requires= do banco.' },
              { texto: 'Job crítico cuja saída você precisa ver no journalctl', grupo: 'timer', explica: 'Tudo que o serviço escreve vai para o journal, com código de saída.' },
              { texto: 'Um curl de "estou vivo" a cada 5 minutos', grupo: 'cron', explica: '*/5 * * * * curl -fsS https://… e pronto.' },
            ]}
          />
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Serviço do cron', 'cron', 'crond (pacote cronie)'],
    ['Onde ficam os crontabs', '/var/spool/cron/crontabs/usuario', '/var/spool/cron/usuario'],
    ['Log das execuções', 'journalctl -u cron ou /var/log/syslog', 'journalctl -u crond ou /var/log/cron'],
    ['Máquina desligada na hora', 'anacron cuida dos diários e semanais', 'cronie-anacron cuida dos diários e semanais'],
  ],
  investigacoes: [
    {
      titulo: 'O backup "roda", mas nunca gera arquivo',
      sintoma: 'O backup do banco está no crontab há um mês. Fui restaurar hoje e não existe nenhum arquivo. Rodando na mão, funciona.',
      quem: 'Patrícia, desenvolvimento',
      etapas: [
        {
          pergunta: 'O cron chegou a rodar?',
          opcoes: [
            { cmd: 'grep CRON /var/log/syslog | tail -2', saida: 'Dec 12 03:00:01 db-02 CRON[40112]: (root) CMD (pg_dump loja > /backup/loja-$(date +)\nDec 12 03:00:01 db-02 CRON[40111]: (CRON) info (No MTA installed, discarding output)', nota: 'Rodou todo dia. Mas o comando está cortado no "date +", e a saída com o erro foi descartada.', certa: true },
            { cmd: 'systemctl status cron', saida: '● cron.service - Regular background program processing daemon\n     Active: active (running) since Mon 2026-11-30', nota: 'O cron está de pé.' },
          ],
        },
        {
          pergunta: 'Como está a linha no crontab?',
          opcoes: [
            { cmd: 'sudo crontab -l', saida: '0 3 * * * pg_dump loja > /backup/loja-$(date +%F).sql', nota: 'No crontab, % vira quebra de linha. Tudo depois do primeiro % virou "entrada" do comando, e o comando ficou incompleto.', certa: true },
          ],
        },
      ],
      causa: 'O % tem significado especial no crontab (quebra de linha). O comando ficou cortado, falhou toda noite, e o erro foi descartado porque não havia para onde mandar a saída.',
      solucao: ['colocar o comando num script (/usr/local/bin/backup-banco.sh) e chamar o script no crontab', '0 3 * * * /usr/local/bin/backup-banco.sh >> /var/log/backup-banco.log 2>&1', 'e testar a restauração de verdade, uma vez por mês'],
    },
  ],
  cola: [
    ['crontab -l  ·  crontab -e', 'ver e editar o seu crontab'],
    ["echo '0 3 * * * cmd' | crontab -", 'instalar (substitui o crontab inteiro)'],
    ['… >> /var/log/x.log 2>&1', 'guardar a saída de um job'],
    ['systemctl list-timers', 'timers: próxima e última execução'],
    ["systemd-analyze calendar 'Mon..Fri 07:00'", 'conferir uma expressão OnCalendar'],
    ['sudo systemctl enable --now x.timer', 'ligar um timer'],
    ['sudo systemctl start x.service', 'rodar o job agora, para testar'],
    ['journalctl -u x.service  ·  grep CRON /var/log/syslog', 'ver se rodou'],
  ],
  quiz: [
    { texto: 'O que significa "*/10 2-4 * * *"?', opcoes: ['A cada 10 horas', 'A cada 10 minutos, das 2h às 4h59', 'Às 2h10, 3h10 e 4h10', 'Dia 10, às 2h e 4h'], certa: 1, explica: 'Minuto */10, hora 2 a 4.' },
    { texto: 'Um script roda na mão, mas no cron diz "command not found". Causa provável:', opcoes: ['O cron está parado', 'O PATH do cron é curto', 'Falta chmod +x', 'O crontab está corrompido'], certa: 1, explica: 'Use caminhos completos ou defina o PATH no script.' },
    { texto: 'Por que preferir um timer com Persistent=true num notebook?', opcoes: ['É mais rápido', 'Roda o que foi perdido enquanto ele estava desligado', 'Não precisa de root', 'Não usa o journal'], certa: 1, explica: 'O cron simplesmente pula o horário perdido.' },
    { texto: 'Onde ver a saída de um timer chamado backup.timer?', opcoes: ['crontab -l', 'journalctl -u backup.service', '/var/spool/cron', 'systemctl list-timers'], certa: 1, explica: 'O timer só dispara; quem roda e escreve no journal é o .service.' },
  ],
}
