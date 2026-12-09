/** Aviso para telas estreitas: o plantão precisa de espaço para o mapa, o terminal e o raio-X. */
export function TelaPequena({ aoAbrirGuia, aoContinuar }: { aoAbrirGuia: () => void; aoContinuar: () => void }) {
  return (
    <main className="aviso-tela">
      <img src="./favicon.svg" width="56" height="56" alt="" />
      <h1>O plantão é jogado no computador</h1>
      <p>A mesa do plantonista tem mapa, terminal e raio-X lado a lado, e precisa de uma tela com pelo menos 1200 pixels de largura e de um teclado.</p>
      <p>Abra este endereço num computador. Enquanto isso, dá para ler o guia e conhecer os comandos.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button className="botao principal" onClick={aoAbrirGuia}>Ler o guia</button>
        <button className="botao" onClick={aoContinuar}>Continuar mesmo assim</button>
      </div>
    </main>
  )
}
