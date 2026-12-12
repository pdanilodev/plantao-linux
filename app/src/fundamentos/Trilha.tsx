import { useEffect, useState } from 'react'
import type { Progresso } from '../progresso/progresso'
import { link } from '../rotas'
import { AULAS_PRONTAS, ITENS, MODULOS, proximaAula } from './curriculo'

const FASES = [
  { nome: 'A base', texto: 'Entrar, andar e mandar no sistema.' },
  { nome: 'O sistema por dentro', texto: 'O que roda, como liga e onde os dados ficam.' },
  { nome: 'Em produção', texto: 'Rede, automação, segurança e serviços.' },
]

const duracao = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}min` : ''}` : `${min} min`)

/** A trilha inteira: três fases, nove módulos, cada aula com o que vai ensinar. */
export function Trilha({ progresso, modulo }: { progresso: Progresso; modulo?: string }) {
  const feitas = progresso.aulas ?? {}
  const proxima = proximaAula(feitas)
  const nFeitas = AULAS_PRONTAS.filter((i) => feitas[i.id] !== undefined).length
  const minutosProntos = AULAS_PRONTAS.reduce((s, i) => s + (i.aula?.minutos ?? 0), 0)
  const completos = MODULOS.filter((m) => m.itens.every((i) => i.aula)).length
  const [ativo, setAtivo] = useState(modulo ?? MODULOS[0].id)

  // Rola até o módulo pedido no endereço.
  useEffect(() => {
    if (!modulo) return
    // Espera a página montar (e o "voltar ao topo" da troca de página) antes de rolar.
    const t = setTimeout(() => document.getElementById(`modulo-${modulo}`)?.scrollIntoView({ block: 'start' }), 30)
    return () => clearTimeout(t)
  }, [modulo])

  // Acende no índice o módulo que está na tela.
  useEffect(() => {
    const obs = new IntersectionObserver(
      (es) => {
        const visivel = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (visivel) setAtivo(visivel.target.id.replace('modulo-', ''))
      },
      { rootMargin: '-80px 0px -60% 0px' },
    )
    MODULOS.forEach((m) => {
      const el = document.getElementById(`modulo-${m.id}`)
      if (el) obs.observe(el)
    })
    return () => obs.disconnect()
  }, [])

  return (
    <main className="pagina-trilha tl">
      <aside className="trilha-indice tl-indice">
        {FASES.map((f, k) => (
          <div key={f.nome} className="tl-indice-fase">
            <div className="rotulo">{k + 1} · {f.nome}</div>
            <ol>
              {MODULOS.slice(k * 3, k * 3 + 3).map((m) => {
                const feitasM = m.itens.filter((i) => feitas[i.id] !== undefined).length
                const prontas = m.itens.filter((i) => i.aula).length
                return (
                  <li key={m.id}>
                    <a href={link.modulo(m.id)} className={`${ativo === m.id ? 'ativo' : ''} ${prontas ? '' : 'breve'}`}>
                      <span className="mod-num">{m.numero}</span>
                      <span className="indice-nome">{m.titulo}</span>
                      <span className="indice-conta">{feitasM}/{m.itens.length}</span>
                      <span className="tl-mini-barra">
                        <i className="pronta" style={{ width: `${(prontas / m.itens.length) * 100}%` }} />
                        <i className="feita" style={{ width: `${(feitasM / m.itens.length) * 100}%` }} />
                      </span>
                    </a>
                  </li>
                )
              })}
            </ol>
          </div>
        ))}
      </aside>

      <div className="trilha-conteudo">
        <header className="tl-cab">
          <div className="tl-cab-texto">
            <div className="rotulo">aprender</div>
            <h1>A trilha</h1>
            <p>Do primeiro contato com o Linux até os serviços que as empresas rodam em produção, numa ordem em que cada aula prepara a próxima. As aulas que ainda estão sendo escritas já mostram o que vão ensinar.</p>
          </div>
          <div className="tl-painel">
            <div className="tl-painel-num"><b>{nFeitas}</b><span>de {AULAS_PRONTAS.length} aulas prontas concluídas</span></div>
            <div className="tl-segmentos" aria-hidden>
              {MODULOS.map((m) => (
                <span key={m.id} style={{ flex: m.itens.length }} title={`Módulo ${m.numero}: ${m.titulo}`}>
                  {m.itens.map((i) => <i key={i.id} className={feitas[i.id] !== undefined ? 'feita' : i.aula ? 'pronta' : ''} />)}
                </span>
              ))}
            </div>
            <div className="tl-painel-meta">
              <span><b>{AULAS_PRONTAS.length}</b>/{ITENS.length} aulas prontas</span>
              <span><b>{completos}</b> módulos completos</span>
              <span><b>{duracao(minutosProntos)}</b> de aulas</span>
            </div>
          </div>
        </header>

        {proxima?.aula && (
          <a className="tl-continuar" href={link.aula(proxima.id)}>
            <span className="tl-continuar-icone">{proxima.aula.icone}</span>
            <div>
              <span className="rotulo">{nFeitas ? 'continuar de onde parei' : 'comece por aqui'}</span>
              <b>{proxima.titulo}</b>
              <span>Módulo {proxima.modulo.numero} · {proxima.modulo.titulo} · {proxima.aula.minutos} min</span>
            </div>
            <span className="botao principal">{nFeitas ? 'Continuar' : 'Começar'} →</span>
          </a>
        )}

        {FASES.map((f, k) => (
          <div key={f.nome} className="tl-fase">
            <div className="tl-fase-cab">
              <span className="tl-fase-num">{k + 1}</span>
              <div><b>{f.nome}</b><span>{f.texto}</span></div>
            </div>
            {MODULOS.slice(k * 3, k * 3 + 3).map((m) => {
              const feitasM = m.itens.filter((i) => feitas[i.id] !== undefined).length
              const prontas = m.itens.filter((i) => i.aula)
              const minutos = prontas.reduce((s, i) => s + (i.aula?.minutos ?? 0), 0)
              const estado = feitasM === m.itens.length ? 'completo' : prontas.length === m.itens.length ? 'pronto' : prontas.length ? 'parcial' : 'breve'
              return (
                <section key={m.id} id={`modulo-${m.id}`} className={`tl-modulo ${estado}`}>
                  <div className="tl-mod-cab">
                    <span className="tl-mod-num">{String(m.numero).padStart(2, '0')}</span>
                    <div className="tl-mod-texto">
                      <div className="tl-mod-titulo">
                        <h2>{m.titulo}</h2>
                        <span className={`mod-selo ${estado}`}>{estado === 'completo' ? 'concluído' : estado === 'pronto' ? 'pronto' : estado === 'parcial' ? `${prontas.length} de ${m.itens.length} prontas` : 'em breve'}</span>
                      </div>
                      <p>{m.resumo}</p>
                      <div className="tl-mod-meta">
                        <span>{m.itens.length} aulas</span>
                        {minutos > 0 && <span>{duracao(minutos)}</span>}
                        {prontas.length > 0 && <span>{feitasM} {feitasM === 1 ? 'feita' : 'feitas'}</span>}
                      </div>
                      {prontas.length > 0 && <div className="tl-mod-barra"><i style={{ width: `${(feitasM / m.itens.length) * 100}%` }} /></div>}
                    </div>
                    {prontas.length > 0 && (
                      <div className="tl-mod-acoes">
                        <a href={link.apostila(m.id)} title="Texto, cola e exercícios com gabarito">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6z" /><path d="M12 10v6M9 13l3 3 3-3" /></svg>
                          Apostila PDF
                        </a>
                        {prontas.length >= 2 && (
                          <a href={link.revisao(m.id)} title="Perguntas de todas as aulas, misturadas">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12a8 8 0 1 0 3-6.2" /><path d="M4 4v4h4" /><path d="m9 12 2 2 4-4" /></svg>
                            Revisão
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  <ol className="tl-aulas">
                    {m.itens.map((item, j) => {
                      const feita = feitas[item.id] !== undefined
                      const eProxima = item.id === proxima?.id
                      const num = `${m.numero}.${j + 1}`
                      if (!item.aula)
                        return (
                          <li key={item.id} className="tl-aula breve">
                            <span className="tl-no">{num}</span>
                            <div className="tl-aula-breve">
                              <div className="tl-aula-cab"><b>{item.titulo}</b><span className="selo-breve">em breve</span></div>
                              <p>{item.topicos.join(' · ')}</p>
                            </div>
                          </li>
                        )
                      return (
                        <li key={item.id} className={`tl-aula ${feita ? 'feita' : 'pronta'} ${eProxima ? 'proxima' : ''}`}>
                          <span className="tl-no">{feita ? '✓' : num}</span>
                          <a className="tl-aula-cartao" href={link.aula(item.id)}>
                            <span className="tl-aula-icone">{item.aula.icone}</span>
                            <div className="tl-aula-texto">
                              <div className="tl-aula-cab">
                                <b>{item.titulo}</b>
                                <span className="aula-min">{item.aula.minutos} min</span>
                                {eProxima && <span className="tl-tag">{nFeitas ? 'próxima' : 'comece aqui'}</span>}
                                {feita && <span className="tl-tag ok">concluída</span>}
                              </div>
                              <p>{item.resumo}</p>
                              <ul className="topicos">{item.topicos.map((t) => <li key={t}>{t}</li>)}</ul>
                            </div>
                            <span className="tl-aula-seta" aria-hidden>{feita ? 'Rever' : eProxima ? 'Começar' : 'Abrir'} →</span>
                          </a>
                        </li>
                      )
                    })}
                  </ol>
                </section>
              )
            })}
          </div>
        ))}

        <section className="trilha-fim">
          <b>Terminou uma parte da trilha?</b>
          <p>Leve o que aprendeu para o plantão: chamados reais na Acme Cloud, com mapa, terminal e raio-X.</p>
          <a className="botao principal" href={link.plantao}>Ir para o plantão →</a>
        </section>
      </div>
    </main>
  )
}
