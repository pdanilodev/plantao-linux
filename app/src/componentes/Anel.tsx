/** Um anel de progresso. */
export function Anel({ valor, total, tam = 64, traco = 6 }: { valor: number; total: number; tam?: number; traco?: number }) {
  const r = (tam - traco) / 2
  const c = 2 * Math.PI * r
  const f = total ? Math.min(1, valor / total) : 0
  return (
    <svg className="anel" width={tam} height={tam} viewBox={`0 0 ${tam} ${tam}`} aria-hidden>
      <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={traco} />
      {f > 0 && <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="var(--verde)" strokeWidth={traco} strokeLinecap="round" strokeDasharray={`${c * f} ${c}`} transform={`rotate(-90 ${tam / 2} ${tam / 2})`} style={{ transition: "stroke-dasharray 0.6s" }} />}
    </svg>
  )
}
