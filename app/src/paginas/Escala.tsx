import { useEffect, useState } from 'react'
import { AULAS_PRONTAS, ITENS, MODULOS } from '../fundamentos/curriculo'
import { link } from '../rotas'

/**
 * O mascote do projeto: um pinguim plantonista original (fone, crachá e café),
 * desenhado para o plantão.linux.
 */
export function Pinguim({ className = '' }: { className?: string }) {
  return (
    <svg className={`pinguim ${className}`} viewBox="0 0 160 190" role="img" aria-label="Pinguim plantonista, de fone e com um café">
      {/* sombra */}
      <ellipse cx="80" cy="182" rx="46" ry="6" fill="rgba(0,0,0,0.35)" />
      {/* pés */}
      <ellipse cx="62" cy="176" rx="14" ry="6" fill="#3B3F45" />
      <ellipse cx="98" cy="176" rx="14" ry="6" fill="#3B3F45" />
      {/* corpo */}
      <path d="M80 36c-30 0-44 26-46 62-2 40 10 76 46 76s48-36 46-76c-2-36-16-62-46-62z" fill="#25282C" />
      <path d="M80 70c-20 0-29 20-29 46 0 28 10 50 29 50s29-22 29-50c0-26-9-46-29-46z" fill="#F4F1EA" />
      {/* asa de trás */}
      <path d="M118 96c10 10 14 30 10 44-3-2-9-12-12-24z" fill="#1D2023" />
      {/* cabeça */}
      <circle cx="80" cy="56" r="34" fill="#25282C" />
      <path d="M57 58c0-12 9-20 23-20s23 8 23 20c0 11-9 19-23 19s-23-8-23-19z" fill="#F4F1EA" />
      {/* olhos */}
      <g className="pinguim-olhos">
        <ellipse cx="70" cy="55" rx="4.2" ry="5" fill="#1B1D20" />
        <ellipse cx="90" cy="55" rx="4.2" ry="5" fill="#1B1D20" />
        <circle cx="71.4" cy="53.2" r="1.4" fill="#fff" />
        <circle cx="91.4" cy="53.2" r="1.4" fill="#fff" />
      </g>
      {/* bico */}
      <path d="M74 64h12l-6 7z" fill="#8A847A" />
      {/* fone */}
      <path d="M48 54c0-22 14-36 32-36s32 14 32 36" fill="none" stroke="#FF6B1A" strokeWidth="5" strokeLinecap="round" />
      <rect x="40" y="48" width="12" height="18" rx="5" fill="#FF6B1A" />
      <rect x="108" y="48" width="12" height="18" rx="5" fill="#FF6B1A" />
      <path d="M46 66c0 10 8 14 20 12" fill="none" stroke="#FF6B1A" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="67" cy="78" r="3" fill="#FF6B1A" />
      {/* crachá */}
      <path d="M68 86l12 16 12-16" fill="none" stroke="#7DA3C8" strokeWidth="1.6" />
      <rect x="66" y="100" width="28" height="18" rx="3" fill="#fff" stroke="#D9D4C8" />
      <rect x="66" y="100" width="28" height="5" rx="2" fill="#FF6B1A" />
      <text x="80" y="114" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="5.2" fontWeight="700" fill="#25282C">PLANTÃO</text>
      {/* asa da frente com o café */}
      <path d="M40 96c-12 10-14 30-8 42 6-1 12-10 14-22z" fill="#1D2023" />
      <g className="pinguim-cafe">
        <path d="M24 128h22l-2 18a4 4 0 0 1-4 3.6H30a4 4 0 0 1-4-3.6z" fill="#F4F1EA" stroke="#D9D4C8" />
        <path d="M46 132c6 0 6 9 0 9" fill="none" stroke="#D9D4C8" strokeWidth="2.4" />
        <rect x="27" y="134" width="16" height="4" rx="1" fill="#FF6B1A" opacity="0.85" />
        <path className="vapor v1" d="M31 122c-3-4 3-6 0-10" fill="none" stroke="#C9C2B2" strokeWidth="1.6" strokeLinecap="round" />
        <path className="vapor v2" d="M38 122c-3-4 3-6 0-10" fill="none" stroke="#C9C2B2" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </svg>
  )
}

// Os chamados da escala são os casos de "como quebra" das próprias aulas.
const CHAMADOS = [
  { hora: '08:47', titulo: 'Site da loja dando erro 500', fecho: "awk '$9 == 500'", aula: 'texto' },
  { hora: '10:12', titulo: 'O Bruno perdeu o sudo', fecho: 'usermod -aG sudo', aula: 'usuarios' },
  { hora: '13:30', titulo: 'Disco do servidor a 100%', fecho: 'du -xh / | sort -h', aula: 'disco-cheio' },
  { hora: '15:05', titulo: 'Imagem nova dá 403', fecho: 'chmod 644', aula: 'permissoes' },
  { hora: '17:40', titulo: 'Deploy não entrou no ar', fecho: 'ln -sfn', aula: 'links' },
]

/** A escala de plantão: uma folha de papel onde os chamados vão sendo fechados, com o pinguim de olho. */
export function EscalaPlantao() {
  const [feitos, setFeitos] = useState(0)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setFeitos(3); return }
    const t = setInterval(() => setFeitos((f) => (f >= CHAMADOS.length + 2 ? 0 : f + 1)), 1700)
    return () => clearInterval(t)
  }, [])
  const resolvidos = Math.min(feitos, CHAMADOS.length)
  const hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }).replace('.', '')

  return (
    <div className="escala">
      <div className="esc-folha">
        <div className="esc-cab">
          <div>
            <span className="esc-rotulo">Escala de plantão</span>
            <b>Acme Cloud · {hoje}</b>
          </div>
          <div className="esc-quem"><span>plantonista</span><b>você</b></div>
        </div>
        <ol className="esc-lista">
          {CHAMADOS.map((c, i) => {
            const ok = i < resolvidos
            return (
              <li key={c.titulo} className={`${ok ? 'ok' : ''} ${i === resolvidos ? 'agora' : ''}`}>
                <a href={link.aula(c.aula)}>
                  <span className="esc-hora">{c.hora}</span>
                  <span className="esc-caixa" aria-hidden>{ok ? '✓' : ''}</span>
                  <span className="esc-titulo">{c.titulo}</span>
                  <code className="esc-fecho">{c.fecho}</code>
                </a>
              </li>
            )
          })}
        </ol>
        <div className="esc-pe">
          <span>{resolvidos} de {CHAMADOS.length} fechados</span>
          <span className="esc-carimbo" data-mostra={resolvidos === CHAMADOS.length}>plantão tranquilo</span>
        </div>
      </div>
      <Pinguim />
    </div>
  )
}

/** "O Diário do Plantão": manchetes tiradas dos casos reais das aulas, no lugar de números soltos. */
export function Diario() {
  const casos = AULAS_PRONTAS.flatMap((i) => (i.aula?.investigacoes ?? []).map((c) => ({ ...c, aula: i })))
  const escolha = ['pipes', 'usuarios', 'permissoes', 'disco-cheio', 'sudo', 'links']
  const manchetes = escolha.map((id) => casos.find((c) => c.aula.id === id)).filter(Boolean).slice(0, 3) as typeof casos
  const modulosProntos = MODULOS.filter((m) => m.itens.every((i) => i.aula)).length
  return (
    <section className="diario" aria-label="Casos que você vai resolver">
      <header className="dia-cab">
        <span>Edição nº {AULAS_PRONTAS.length}</span>
        <h2>O Diário do Plantão</h2>
        <span>{AULAS_PRONTAS.length} de {ITENS.length} aulas · {modulosProntos} módulos completos</span>
      </header>
      <div className="dia-colunas">
        {manchetes.map((c, k) => (
          <a key={c.titulo} className={`dia-materia ${k === 0 ? 'principal' : ''}`} href={link.aula(c.aula.id)}>
            <span className="dia-editoria">{c.aula.modulo.titulo}</span>
            <h3>{c.titulo}</h3>
            <p className="dia-lide">“{c.sintoma}”{c.quem && <em> {c.quem}</em>}</p>
            <p className="dia-causa"><b>O que era:</b> {c.causa}</p>
            <span className="dia-leia">Resolva na aula “{c.aula.titulo}” →</span>
          </a>
        ))}
      </div>
      <p className="dia-pe">Cada aula termina com um caso assim, tirado do dia a dia de quem cuida de servidor. Você escolhe o próximo comando, vê a saída e chega à causa.</p>
    </section>
  )
}
