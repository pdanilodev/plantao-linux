import { useEffect, useState } from 'react'
import type { Progresso } from '../progresso/progresso'
import { Anel } from '../componentes/Anel'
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
        <div className="tl-ind-topo">
          <div className="tl-ind-anel">
            <Anel valor={nFeitas} total={AULAS_PRONTAS.length} tam={46} traco={5} />
            <span>{AULAS_PRONTAS.length ? Math.round((nFeitas / AULAS_PRONTAS.length) * 100) : 0}%</span>
          </div>
          <div>
            <b>{nFeitas} de {AULAS_PRONTAS.length}</b>
            <span>{AULAS_PRONTAS.length === ITENS.length ? 'aulas concluídas' : 'aulas prontas concluídas'}</span>
          </div>
        </div>
        <nav className="tl-ind-lista" aria-label="Módulos da trilha">
          {FASES.map((f, k) => (
            <div key={f.nome} className="tl-indice-fase">
              <div className="tl-ind-fase"><span>{k + 1}</span>{f.nome}</div>
              <ol>
                {MODULOS.slice(k * 3, k * 3 + 3).map((m) => {
                  const feitasM = m.itens.filter((i) => feitas[i.id] !== undefined).length
                  const prontas = m.itens.filter((i) => i.aula).length
                  const estado = feitasM === m.itens.length ? 'completo' : prontas === m.itens.length ? 'pronto' : prontas ? 'parcial' : 'breve'
                  const aberto = ativo === m.id
                  return (
                    <li key={m.id} className={aberto ? 'aberto' : ''}>
                      <a href={link.modulo(m.id)} className={`tl-ind-mod ${estado} ${aberto ? 'ativo' : ''}`} aria-current={aberto ? 'location' : undefined}>
                        <span className="tl-ind-num">{estado === 'completo' ? '✓' : m.numero}</span>
                        <span className="indice-nome">{m.titulo}</span>
                        <span className="indice-conta">{prontas ? `${feitasM}/${m.itens.length}` : 'breve'}</span>
                      </a>
                      {aberto && (
                        <ol className="tl-ind-aulas">
                          {m.itens.map((i) => {
                            const feita = feitas[i.id] !== undefined
                            return (
                              <li key={i.id} className={`${feita ? 'feita' : i.aula ? 'pronta' : 'breve'} ${i.id === proxima?.id ? 'proxima' : ''}`}>
                                {i.aula ? <a href={link.aula(i.id)}><i />{i.titulo}</a> : <span><i />{i.titulo}</span>}
                              </li>
                            )
                          })}
                        </ol>
                      )}
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
        </nav>
      </aside>

      <div className="trilha-conteudo">
        <header className="tl-cab">
          <div className="tl-cab-texto">
            <div className="rotulo">aprender · {MODULOS.length} módulos · {ITENS.length} aulas</div>
            <h1>Do primeiro comando ao <em>servidor em produção</em></h1>
            <p>Uma trilha em que cada aula prepara a próxima. As que ainda estão sendo escritas já mostram o que vão ensinar.</p>
            <div className="tl-fases-mapa">
              {FASES.map((f, k) => {
                const ms = MODULOS.slice(k * 3, k * 3 + 3)
                const itens = ms.flatMap((m) => m.itens)
                const prontas = itens.filter((i) => i.aula).length
                return (
                  <a key={f.nome} href={link.modulo(ms[0].id)}>
                    <span className="tl-fm-num">{k + 1}</span>
                    <span className="tl-fm-texto"><b>{f.nome}</b><em>módulos {ms[0].numero} a {ms[2].numero} · {prontas}/{itens.length} prontas</em></span>
                    <span className="tl-fm-barra"><i style={{ width: `${(prontas / itens.length) * 100}%` }} /></span>
                  </a>
                )
              })}
            </div>
          </div>
          <div className="tl-painel">
            <div className="tl-painel-topo">
              <div className="tl-painel-anel">
                <Anel valor={nFeitas} total={AULAS_PRONTAS.length} tam={84} traco={7} />
                <span><b>{nFeitas}</b>/{AULAS_PRONTAS.length}</span>
              </div>
              <div className="tl-painel-num">
                <b>{nFeitas ? `${Math.round((nFeitas / AULAS_PRONTAS.length) * 100)}% feito` : 'Tudo pela frente'}</b>
                <span>{nFeitas ? `${nFeitas} de ${AULAS_PRONTAS.length} aulas prontas concluídas` : `${AULAS_PRONTAS.length} aulas prontas esperando por você`}</span>
              </div>
            </div>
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
            <div className="legenda-pontos"><i className="feita" /> feita <i className="pronta" /> {AULAS_PRONTAS.length === ITENS.length ? 'por fazer' : <>pronta <i /> em breve</>}</div>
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
