import { useEffect, useState } from 'react'
import type { Progresso } from '../progresso/progresso'
import { link } from '../rotas'
import { AULAS_PRONTAS, ITENS, MODULOS, proximaAula } from './curriculo'

/** A trilha inteira: os nove módulos, cada aula com o que vai ensinar. */
export function Trilha({ progresso, modulo }: { progresso: Progresso; modulo?: string }) {
  const feitas = progresso.aulas ?? {}
  const proxima = proximaAula(feitas)
  const nFeitas = AULAS_PRONTAS.filter((i) => feitas[i.id] !== undefined).length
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
    <main className="pagina-trilha">
      <aside className="trilha-indice">
        <div className="rotulo">módulos</div>
        <ol>
          {MODULOS.map((m) => {
            const feitasM = m.itens.filter((i) => feitas[i.id] !== undefined).length
            return (
              <li key={m.id}>
                <a href={link.modulo(m.id)} className={ativo === m.id ? 'ativo' : ''}>
                  <span className="mod-num">{m.numero}</span>
                  <span className="indice-nome">{m.titulo}</span>
                  <span className="indice-conta">{feitasM}/{m.itens.length}</span>
                </a>
              </li>
            )
          })}
        </ol>
        <div className="indice-total">
          <div className="barra-fina"><i style={{ width: `${(nFeitas / ITENS.length) * 100}%` }} /></div>
          <span>{nFeitas} de {ITENS.length} aulas concluídas</span>
        </div>
      </aside>

      <div className="trilha-conteudo">
        <header className="trilha-cab">
          <div className="rotulo">aprender</div>
          <h1>A trilha</h1>
          <p>Do primeiro contato com o Linux até os serviços que as empresas rodam em produção, numa ordem em que cada aula prepara a próxima. As aulas marcadas como "em breve" já mostram o que vão ensinar.</p>
          {proxima && (
            <a className="continuar" href={link.aula(proxima.id)}>
              <span className="continuar-seta">→</span>
              <div>
                <span className="rotulo">{nFeitas ? 'continuar de onde parei' : 'comece por aqui'}</span>
                <b>{proxima.titulo}</b>
                <span>Módulo {proxima.modulo.numero} · {proxima.modulo.titulo}</span>
              </div>
            </a>
          )}
        </header>

        {MODULOS.map((m) => {
          const feitasM = m.itens.filter((i) => feitas[i.id] !== undefined).length
          return (
            <section key={m.id} id={`modulo-${m.id}`} className="modulo">
              <div className="modulo-cab">
                <span className="modulo-num">{String(m.numero).padStart(2, '0')}</span>
                <div>
                  <h2>{m.titulo}</h2>
                  <p>{m.resumo}</p>
                </div>
                <span className="modulo-conta">{feitasM} de {m.itens.length}</span>
              </div>
              {m.itens.some((i) => i.aula) && (
                <div className="modulo-extras">
                  <a href={link.apostila(m.id)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6z" /><path d="M12 10v6M9 13l3 3 3-3" /></svg>
                    <span><b>Apostila em PDF</b><em>texto, cola e exercícios com gabarito</em></span>
                  </a>
                  {m.itens.filter((i) => i.aula).length >= 2 && (
                    <a href={link.revisao(m.id)}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12a8 8 0 1 0 3-6.2" /><path d="M4 4v4h4" /><path d="m9 12 2 2 4-4" /></svg>
                      <span><b>Revisão do módulo</b><em>perguntas de todas as aulas, misturadas</em></span>
                    </a>
                  )}
                </div>
              )}
              <ol className="aulas">
                {m.itens.map((item, k) => {
                  const feita = feitas[item.id] !== undefined
                  const conteudo = (
                    <>
                      <span className={`aula-estado ${feita ? 'feita' : item.aula ? 'pronta' : ''}`}>{feita ? '✓' : `${m.numero}.${k + 1}`}</span>
                      <div className="aula-linha-texto">
                        <div className="aula-linha-cab">
                          <b>{item.titulo}</b>
                          {!item.aula && <span className="selo-breve">em breve</span>}
                          {item.aula && <span className="aula-min">{item.aula.minutos} min</span>}
                        </div>
                        <p>{item.resumo}</p>
                        <ul className="topicos">{item.topicos.map((t) => <li key={t}>{t}</li>)}</ul>
                      </div>
                      {item.aula && <span className={`botao pequeno ${item.id === proxima?.id ? 'principal' : ''}`}>{feita ? 'Rever' : item.id === proxima?.id ? 'Começar' : 'Abrir'}</span>}
                    </>
                  )
                  return (
                    <li key={item.id} className={`aula-linha ${item.aula ? 'disponivel' : 'futura'} ${feita ? 'feita' : ''}`}>
                      {item.aula ? <a href={link.aula(item.id)}>{conteudo}</a> : <div>{conteudo}</div>}
                    </li>
                  )
                })}
              </ol>
            </section>
          )
        })}
        <section className="trilha-fim">
          <b>Terminou uma parte da trilha?</b>
          <p>Leve o que aprendeu para o plantão: chamados reais na Acme Cloud, com mapa, terminal e raio-X.</p>
          <a className="botao principal" href={link.plantao}>Ir para o plantão →</a>
        </section>
      </div>
    </main>
  )
}
