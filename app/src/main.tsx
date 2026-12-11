import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './estilos/app.css'
import { Raiz } from './Raiz'
import { ProtecaoDeErro } from './componentes/ProtecaoDeErro'

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <ProtecaoDeErro>
      <Raiz />
    </ProtecaoDeErro>
  </StrictMode>,
)
