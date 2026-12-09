/** Selo de distribuição: um monograma próprio com a cor associada a cada distro (não usa as marcas oficiais). */
const DISTROS: Record<string, { sigla: string; cor: string; kernel: string; pacotes: string }> = {
  debian: { sigla: 'deb', cor: '#E0457B', kernel: '6.1', pacotes: 'apt' },
  ubuntu: { sigla: 'ubu', cor: '#F26B3A', kernel: '6.8', pacotes: 'apt' },
  rocky: { sigla: 'rky', cor: '#3FB97F', kernel: '5.14', pacotes: 'dnf' },
  alpine: { sigla: 'alp', cor: '#4FA3D9', kernel: '6.6', pacotes: 'apk' },
  fedora: { sigla: 'fed', cor: '#6C8FE0', kernel: '6.11', pacotes: 'dnf' },
  arch: { sigla: 'arc', cor: '#38A6DB', kernel: '6.12', pacotes: 'pacman' },
}

export function infoDistro(distro?: string) {
  const chave = (distro ?? '').split(' ')[0].toLowerCase()
  return DISTROS[chave] ?? { sigla: chave.slice(0, 3) || '?', cor: '#8A9097', kernel: '6.x', pacotes: '' }
}

export function SeloDistro({ distro, grande }: { distro?: string; grande?: boolean }) {
  const d = infoDistro(distro)
  return (
    <span className={`selo-distro ${grande ? 'grande' : ''}`} style={{ color: d.cor, background: `${d.cor}1F`, borderColor: `${d.cor}59` }} title={distro}>
      {d.sigla}
    </span>
  )
}
