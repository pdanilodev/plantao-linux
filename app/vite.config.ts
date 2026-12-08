/// <reference types="vitest" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { carregarConteudo } from './scripts/conteudo.mjs'

const ID = 'virtual:conteudo'

/** Lê a pasta chamados/ no build e entrega tudo como um módulo JavaScript. */
function conteudo(): Plugin {
  return {
    name: 'plantao-conteudo',
    resolveId: (id) => (id === ID ? '\0' + ID : undefined),
    load(id) {
      if (id !== '\0' + ID) return
      const dados = carregarConteudo()
      for (const arquivo of dados.arquivos) this.addWatchFile(arquivo)
      return `export default ${JSON.stringify({ capitulos: dados.capitulos, chamados: dados.chamados, glossario: dados.glossario })}`
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), conteudo()],
  build: { rollupOptions: { output: { manualChunks: { terminal: ['@xterm/xterm', '@xterm/addon-fit'], react: ['react', 'react-dom'] } } } },
  test: { environment: 'node' },
})
