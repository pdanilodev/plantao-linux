import { Component, type ReactNode } from 'react'

interface Estado {
  erro?: Error
}

/** Se algo quebrar na tela, mostra um aviso em vez de uma página em branco. O progresso fica salvo no navegador. */
export class ProtecaoDeErro extends Component<{ children: ReactNode }, Estado> {
  state: Estado = {}

  static getDerivedStateFromError(erro: Error): Estado {
    return { erro }
  }

  componentDidCatch(erro: Error) {
    console.error('plantão: erro na interface', erro)
  }

  render() {
    if (!this.state.erro) return this.props.children
    return (
      <main className="aviso-tela">
        <img src="./favicon.svg" width="56" height="56" alt="" />
        <h1>Algo deu errado na tela</h1>
        <p>Seu progresso continua salvo neste navegador. Recarregar a página costuma resolver.</p>
        <button className="botao principal" onClick={() => location.reload()}>Recarregar</button>
        <details>
          <summary>Detalhes para quem for relatar o problema</summary>
          <code>{this.state.erro.message}</code>
        </details>
      </main>
    )
  }
}
