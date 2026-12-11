import { useEffect, useRef, useState, type ReactNode } from 'react'
import { relogio } from '../dados/jogo'
import type { Chamado } from '../dados/tipos'
import { codificar, decodificar, deArquivo, paraArquivo, type Progresso } from '../progresso/progresso'

function Veu({ children, aoFechar }: { children: ReactNode; aoFechar?: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const t = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar?.()
    window.addEventListener('keydown', t)
    ref.current?.querySelector<HTMLElement>('button, textarea, input')?.focus()
    return () => window.removeEventListener('keydown', t)
  }, [aoFechar])
  return (
    <div className="veu" ref={ref} onMouseDown={(e) => e.target === e.currentTarget && aoFechar?.()} role="dialog" aria-modal>
      {children}
    </div>
  )
}

export function BoasVindas({ aoComecar, fundamentos }: { aoComecar: () => void; fundamentos?: boolean }) {
  return (
    <Veu>
      <div className="modal vidro boas-vindas">
        <img src="./favicon.svg" width="72" height="72" alt="" />
        <h1>plantão<span>.linux</span></h1>
        <p style={{ fontSize: 15, lineHeight: '23px', maxWidth: 460 }}>
          Você acaba de entrar como a primeira pessoa de TI da <b style={{ color: 'var(--t1)' }}>Acme Cloud</b>.{' '}
          {fundamentos
            ? 'Antes do primeiro chamado, quatro aulas curtas e interativas: distros, SSH, boot e partições. Depois, os chamados aparecem no mapa.'
            : 'Os chamados vão aparecer no mapa. Clique no servidor, resolva no terminal e verifique.'}
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="pilula p-ciano">sem conta</span><span className="pilula p-violeta">sem instalar nada</span><span className="pilula p-verde">progresso salvo no navegador</span>
        </div>
        <button className="botao principal" style={{ padding: '11px 22px', fontSize: 14 }} onClick={aoComecar}>{fundamentos ? 'Começar pelos fundamentos' : 'Começar plantão'}</button>
      </div>
    </Veu>
  )
}

export function Resolvido(p: { chamado: Chamado; xp: number; segundos: number; dicas: number; aoProximo?: () => void; aoFechar: () => void }) {
  return (
    <Veu aoFechar={p.aoFechar}>
      <div className="modal vidro" style={{ textAlign: 'center' }}>
        <div className="selo-ok"><svg width="28" height="28" viewBox="0 0 24 24" fill="none"><path d="m6 12.5 4 4L18 8" stroke="#5FC48A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
        <h2>#{p.chamado.id} resolvido em {relogio(p.segundos)}</h2>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
          <span className="pilula p-ciano">+{p.xp} XP</span>
          <span className="pilula p-verde">{p.chamado.criterios.length} de {p.chamado.criterios.length} critérios</span>
          <span className="pilula p-violeta">{p.dicas ? `${p.dicas} ${p.dicas === 1 ? 'dica' : 'dicas'}` : 'sem dicas'}</span>
        </div>
        {p.chamado.aprendizado && (
          <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="rotulo">O que este chamado ensinou</span>
            <ul className="aprendizado">{p.chamado.aprendizado.map((a) => <li key={a}>{a}</li>)}</ul>
          </div>
        )}
        <div className="acoes" style={{ justifyContent: 'center' }}>
          <button className="botao" onClick={p.aoFechar}>Voltar ao mapa</button>
          {p.aoProximo && <button className="botao principal" onClick={p.aoProximo}>Próximo chamado</button>}
        </div>
      </div>
    </Veu>
  )
}

export function ProgressoModal(p: { progresso: Progresso; aoTrocar: (novo: Progresso) => void; aoFechar: () => void }) {
  const [colado, setColado] = useState('')
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const codigo = codificar(p.progresso)
  const resolvidos = Object.keys(p.progresso.resolvidos).length

  const baixar = () => {
    const url = URL.createObjectURL(new Blob([paraArquivo(p.progresso)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `plantao-progresso-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }
  const importar = async (f?: File) => {
    if (!f) return
    try {
      p.aoTrocar(deArquivo(await f.text()))
      p.aoFechar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }
  const aplicar = () => {
    try {
      p.aoTrocar(decodificar(colado))
      p.aoFechar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  return (
    <Veu aoFechar={p.aoFechar}>
      <div className="modal vidro">
        <h2>Seu progresso</h2>
        <p>{p.progresso.xp} XP e {resolvidos} {resolvidos === 1 ? 'chamado resolvido' : 'chamados resolvidos'}. Fica salvo só neste navegador. Para continuar em outro computador, use o arquivo ou o código.</p>
        <span className="rotulo">Código de progresso</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <input type="text" readOnly value={codigo} aria-label="Código de progresso" onFocus={(e) => e.target.select()} />
          <button className="botao" onClick={() => navigator.clipboard?.writeText(codigo).then(() => setCopiado(true))}>{copiado ? 'Copiado' : 'Copiar'}</button>
        </div>
        <span className="rotulo">Continuar de outro computador</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <input type="text" placeholder="Cole aqui um código PL1-…" value={colado} onChange={(e) => { setColado(e.target.value); setErro('') }} aria-label="Colar código" />
          <button className="botao" onClick={aplicar} disabled={!colado.trim()}>Aplicar</button>
        </div>
        {erro && <span className="aviso-erro">{erro}</span>}
        <div className="acoes" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="botao" onClick={baixar}>Exportar arquivo</button>
            <label className="botao" style={{ cursor: 'pointer' }}>Importar arquivo<input type="file" accept="application/json" hidden onChange={(e) => importar(e.target.files?.[0])} /></label>
          </div>
          <button className="botao fantasma" onClick={p.aoFechar}>Fechar</button>
        </div>
      </div>
    </Veu>
  )
}
