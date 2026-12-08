import { useState } from 'react'
import type { Chamado } from '../dados/tipos'
import type { CamadaDisco, Criterio, RaioX } from '../motor/tipos'

interface Props {
  servidor?: string
  chamado?: Chamado
  raio: RaioX
  criterios: Criterio[]
  verificando: boolean
  dicasAbertas: number
  podeVerificar: boolean
  aoVerificar: () => void
  aoAbrirDica: () => void
  aoComecar: () => void
  aoComoJogar: () => void
}

const COR: Record<CamadaDisco['camada'], string> = {
  DISCO: 'linear-gradient(90deg,#4FD1FF,#7BE0FF)',
  PARTIÇÃO: 'linear-gradient(90deg,#4FD1FF,#7BE0FF)',
  PV: 'linear-gradient(90deg,#8D7BFF,#B3A6FF)',
  VG: 'linear-gradient(90deg,#8D7BFF,#B3A6FF)',
  LV: 'linear-gradient(90deg,#FFB547,#FFD08A)',
  FS: 'linear-gradient(90deg,#FF5C7A,#FF8AA0)',
}

function Disco({ camadas }: { camadas: CamadaDisco[] }) {
  const pct = (gb: number, escala: number) => `${Math.max(0, (gb / escala) * 100)}%`
  const vg = camadas.find((c) => c.camada === 'VG')
  const lv = camadas.find((c) => c.camada === 'LV')
  const fs = camadas.find((c) => c.camada === 'FS')
  const part = camadas.find((c) => c.camada === 'PARTIÇÃO')
  const disco = camadas.find((c) => c.camada === 'DISCO')
  let leitura = 'Todas as camadas estão do mesmo tamanho.'
  if (disco && part && part.total < disco.total) leitura = `O disco tem ${disco.total}G, mas a partição ainda tem ${part.total}G. O espaço novo parou na primeira camada.`
  else if (vg && lv && lv.total < vg.total) leitura = `O espaço chegou ao VG: ${vg.total - lv.total}G livres esperando o volume lógico (LV).`
  else if (lv && fs && fs.total < lv.total) leitura = `O LV cresceu, mas o sistema de arquivos ainda tem ${fs.total}G. Falta a última camada.`
  else if (fs && fs.usado !== undefined) leitura = `O /data tem ${fs.total}G e está ${Math.round((fs.usado / fs.total) * 100)}% ocupado.`
  return (
    <>
      <div className="raiox-caixa">
        {camadas.map((c) => {
          const temUso = c.usado !== undefined
          const usado = temUso ? c.usado! : c.total
          const resto = c.total - usado
          const falta = c.escala - c.total
          const corResto = c.camada === 'VG' ? 'livre' : 'vazio'
          const rotulo = c.camada === 'FS' ? `${Math.round((usado / c.total) * 100)}%` : `${temUso ? usado : c.total}G`
          return (
            <div key={c.camada} className="camada" title={`${c.camada} ${c.nome}: ${c.total}G`}>
              <span className="lb">{c.camada === 'FS' ? 'XFS' : c.camada}</span>
              <div className="trilho">
                <div className={`bloco ${c.mudou ? 'mudou' : ''}`} style={{ width: pct(usado, c.escala), background: COR[c.camada], boxShadow: c.camada === 'FS' && usado / c.total > 0.9 ? '0 0 18px rgba(255,92,122,.4)' : undefined }}>
                  {rotulo}
                </div>
                {resto > 0 && <div className={`bloco ${corResto}`} style={{ width: pct(resto, c.escala) }}>{c.camada === 'VG' ? 'livre' : ''}</div>}
                {falta > 0 && c.camada === 'LV' && vg && lv && lv.total < vg.total && <div className="bloco espera" style={{ width: pct(falta, c.escala) }}>?</div>}
              </div>
            </div>
          )
        })}
      </div>
      <p className="raiox-texto">{leitura}</p>
    </>
  )
}

function Arquivos({ cwd, itens }: NonNullable<RaioX['arquivos']>) {
  return (
    <div className="raiox-caixa arvore">
      <div className="cwd">{cwd}</div>
      {itens.length === 0 && <div className="item">(pasta vazia)</div>}
      {itens.slice(0, 60).map((i) => (
        <div key={i.nome} className={`item ${i.pasta ? 'pasta' : ''}`}><span>{i.pasta ? '▸' : '·'}</span>{i.nome}{i.pasta ? '/' : ''}</div>
      ))}
      {itens.length > 60 && <div className="item">… e mais {itens.length - 60}</div>}
    </div>
  )
}

export function PainelDireito(p: Props) {
  const [aba, setAba] = useState<'disco' | 'arquivos'>('disco')
  const temDisco = Boolean(p.raio.disco)
  const temArq = Boolean(p.raio.arquivos)
  const atual = aba === 'disco' && temDisco ? 'disco' : temArq ? 'arquivos' : temDisco ? 'disco' : null
  const ok = p.criterios.filter((c) => c.ok).length
  const dicas = p.chamado?.dicas ?? []
  return (
    <aside className="painel-dir vidro" aria-label="Raio-X, mentor e verificação">
      <div className="painel-cab">
        <h2>Raio-X{p.servidor ? ` · ${p.servidor}` : ''}</h2>
        <div style={{ flex: 1 }} />
        {p.chamado && <span className="pilula p-verde"><i />ao vivo</span>}
      </div>
      <div className="abas">
        <button aria-pressed={atual === 'disco'} disabled={!temDisco} onClick={() => setAba('disco')}>Disco</button>
        <button aria-pressed={atual === 'arquivos'} disabled={!temArq} onClick={() => setAba('arquivos')}>Arquivos</button>
        <button disabled title="Chega no nível 3">Processos</button>
        <button disabled title="Chega no nível 6">Rede</button>
      </div>
      {!p.chamado && (
        <>
          <p className="raiox-texto">Abra um servidor no mapa para ver por dentro dele. O raio-X desenha o que cada comando muda.</p>
          <span className="rotulo" style={{ marginTop: 8 }}>Como jogar</span>
          <ol className="passos">
            <li><span>1</span><div><b>Escolha um chamado</b> na fila ou clique no servidor que pulsa no mapa.</div></li>
            <li><span>2</span><div><b>Resolva no terminal.</b> O raio-X mostra o efeito de cada comando.</div></li>
            <li><span>3</span><div><b>Peça ajuda ao mentor</b> se travar. A primeira dica é grátis.</div></li>
            <li><span>4</span><div><b>Verifique</b> com <span className="kbd">Ctrl ↵</span>. Critérios verdes valem XP.</div></li>
          </ol>
          <button className="botao principal" style={{ justifyContent: 'center', marginTop: 6 }} onClick={p.aoComecar}>Abrir o próximo chamado</button>
          <button className="botao fantasma" style={{ justifyContent: 'center' }} onClick={p.aoComoJogar}>📖 Guia completo de como jogar</button>
        </>
      )}
      {p.chamado && atual === 'disco' && <Disco camadas={p.raio.disco!} />}
      {p.chamado && atual === 'arquivos' && <Arquivos {...p.raio.arquivos!} />}

      {p.chamado && dicas.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="painel-cab"><span className="rotulo">Mentor</span><div style={{ flex: 1 }} /><span className="kbd">?</span></div>
          {dicas.map((d, i) => {
            const aberta = i < p.dicasAbertas
            const proxima = i === p.dicasAbertas
            const nome = ['empurrão', 'conceito', 'comando'][i] ?? `dica ${i + 1}`
            return aberta ? (
              <div key={i} className="dica aberta"><span className="pilula p-violeta">{nome}</span><span>{d.texto}</span></div>
            ) : (
              <div key={i} className="dica fechada">
                <span className="pilula p-cinza">{nome}</span>
                <span style={{ flex: 1 }}>{proxima ? 'Disponível' : 'Abra a anterior primeiro'}</span>
                {proxima && <button className="botao pequeno" onClick={p.aoAbrirDica}>{d.custo ? `−${d.custo} XP` : 'grátis'}</button>}
              </div>
            )
          })}
        </div>
      )}
      {p.chamado?.prova && <p className="raiox-texto">Prova de nível: sem dicas do mentor.</p>}

      {p.chamado && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto' }}>
          <div className="painel-cab"><span className="rotulo">Verificação · {ok} de {p.chamado.criterios.length}</span></div>
          <div className="criterios">
            {p.chamado.criterios.map((texto) => {
              const r = p.criterios.find((c) => c.texto === texto)
              return (
                <div key={texto} className={`criterio ${r ? (r.ok ? 'ok' : 'falha') : ''}`}>
                  <span className="caixa">{r?.ok && <svg width="10" height="10" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7" stroke="#34E0A1" strokeWidth="3.5" fill="none" strokeLinecap="round" /></svg>}</span>
                  {texto}
                </div>
              )
            })}
          </div>
          <button className="botao principal" disabled={!p.podeVerificar || p.verificando} onClick={p.aoVerificar} style={{ justifyContent: 'center' }}>
            {p.verificando ? 'Verificando…' : 'Verificar solução'} <span className="kbd" style={{ color: '#050913', borderColor: 'rgba(5,9,19,.35)' }}>Ctrl ↵</span>
          </button>
        </div>
      )}
    </aside>
  )
}
