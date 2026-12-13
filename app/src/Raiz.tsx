import { useEffect, useState } from 'react'
import App from './App'
import { BarraTopo } from './componentes/BarraTopo'
import { ProgressoModal } from './componentes/Modais'
import { Apostila, Revisao } from './fundamentos/Apostila'
import { AulaPagina } from './fundamentos/AulaPagina'
import { Trilha } from './fundamentos/Trilha'
import { Inicio } from './paginas/Inicio'
import { Servidor } from './paginas/Servidor'
import { carregar, concluirAula, salvar, type Progresso } from './progresso/progresso'
import { useRota } from './rotas'

/** Escolhe a página pelo endereço: início, trilha, aula ou o plantão. */
export function Raiz() {
  const rota = useRota()
  const [progresso, setProgresso] = useState<Progresso>(carregar)
  const [modal, setModal] = useState(false)

  // O plantão tem seu próprio estado: ao voltar dele, relê o progresso salvo.
  useEffect(() => {
    if (rota.pagina !== 'plantao') setProgresso(carregar())
    window.scrollTo({ top: 0 })
  }, [rota.pagina])

  useEffect(() => {
    document.body.classList.toggle('pagina-leitura', ['inicio', 'aprender', 'apostila', 'revisao'].includes(rota.pagina))
    if (rota.pagina === 'apostila') return
    document.title = rota.pagina === 'plantao' ? 'plantão.linux · chamados' : rota.pagina === 'servidor' ? 'plantão.linux · meu servidor' : rota.pagina === 'inicio' ? 'plantão.linux' : 'plantão.linux · aprender'
  }, [rota.pagina])

  if (rota.pagina === 'plantao') return <App />

  const trocar = (p: Progresso) => {
    setProgresso(p)
    salvar(p)
  }

  return (
    <div className={`casca casca-${rota.pagina}`}>
      <BarraTopo ativa={rota.pagina === 'inicio' ? 'inicio' : rota.pagina === 'servidor' ? 'servidor' : 'aprender'} aoAbrirProgresso={() => setModal(true)} progresso={progresso} />
      {rota.pagina === 'servidor' && <Servidor />}
      {rota.pagina === 'inicio' && <Inicio progresso={progresso} />}
      {rota.pagina === 'aprender' && <Trilha progresso={progresso} modulo={rota.modulo} />}
      {rota.pagina === 'apostila' && <Apostila key={rota.modulo} moduloId={rota.modulo} />}
      {rota.pagina === 'revisao' && <Revisao key={rota.modulo} moduloId={rota.modulo} />}
      {rota.pagina === 'aula' && (
        <AulaPagina key={rota.aula} id={rota.aula} concluida={progresso.aulas?.[rota.aula] !== undefined} aoConcluir={() => trocar(concluirAula(progresso, rota.aula))} />
      )}
      {modal && <ProgressoModal progresso={progresso} aoTrocar={trocar} aoFechar={() => setModal(false)} />}
    </div>
  )
}
