import { useEffect, useState } from 'react'

/** Endereços do site, no # para funcionar em qualquer hospedagem estática. */
export type Rota =
  | { pagina: 'inicio' }
  | { pagina: 'aprender'; modulo?: string }
  | { pagina: 'aula'; aula: string }
  | { pagina: 'apostila'; modulo: string }
  | { pagina: 'revisao'; modulo: string }
  | { pagina: 'plantao' }
  | { pagina: 'servidor' }

export function lerRota(hash = location.hash): Rota {
  const partes = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  if (partes[0] === 'aprender' && partes[1]?.startsWith('modulo-') && partes[2] === 'apostila') return { pagina: 'apostila', modulo: partes[1].slice(7) }
  if (partes[0] === 'aprender' && partes[1]?.startsWith('modulo-') && partes[2] === 'revisao') return { pagina: 'revisao', modulo: partes[1].slice(7) }
  if (partes[0] === 'aprender' && partes[1]) return partes[1].startsWith('modulo-') ? { pagina: 'aprender', modulo: partes[1].slice(7) } : { pagina: 'aula', aula: partes[1] }
  if (partes[0] === 'aprender') return { pagina: 'aprender' }
  if (partes[0] === 'plantao') return { pagina: 'plantao' }
  if (partes[0] === 'servidor') return { pagina: 'servidor' }
  return { pagina: 'inicio' }
}

export const link = {
  inicio: '#/',
  aprender: '#/aprender',
  modulo: (id: string) => `#/aprender/modulo-${id}`,
  aula: (id: string) => `#/aprender/${id}`,
  apostila: (modulo: string) => `#/aprender/modulo-${modulo}/apostila`,
  revisao: (modulo: string) => `#/aprender/modulo-${modulo}/revisao`,
  plantao: '#/plantao',
  servidor: '#/servidor',
}

export const ir = (hash: string) => {
  location.hash = hash
}

export function useRota() {
  const [rota, setRota] = useState(lerRota)
  useEffect(() => {
    const mudou = () => setRota(lerRota())
    window.addEventListener('hashchange', mudou)
    return () => window.removeEventListener('hashchange', mudou)
  }, [])
  return rota
}
