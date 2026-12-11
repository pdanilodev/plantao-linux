import { describe, expect, it } from 'vitest'
import { ShellAula } from './shell'

const LOG = [
  '10.0.0.5 - - [11/Dec/2026:09:01:02 -0300] "GET / HTTP/1.1" 200 512',
  '10.0.0.7 - - [11/Dec/2026:09:01:05 -0300] "GET /login HTTP/1.1" 404 128',
  '10.0.0.5 - - [11/Dec/2026:09:02:11 -0300] "POST /api HTTP/1.1" 500 64',
  '10.0.0.9 - - [11/Dec/2026:09:03:40 -0300] "GET /x HTTP/1.1" 404 128',
  '10.0.0.5 - - [11/Dec/2026:09:04:00 -0300] "GET / HTTP/1.1" 200 1024',
].join('\n') + '\n'

const novo = () => new ShellAula({ arquivos: { '/var/log/nginx/access.log': LOG, '/home/marina/notas.txt': 'b\na\nb\nc\n', '/home/marina/docs/a.pdf': 'x', '/home/marina/docs/b.pdf': 'y', '/home/marina/docs/c.txt': 'z' } })

describe('shell de aula', () => {
  it('navega e lembra o diretório anterior', () => {
    const s = novo()
    expect(s.rodar('pwd')).toBe('/home/marina\n')
    s.rodar('cd /var/log')
    expect(s.prompt()).toBe('marina@garagem-01:/var/log$ ')
    expect(s.rodar('cd -')).toBe('/home/marina\n')
    expect(s.rodar('cd /nada')).toContain('No such file or directory')
    expect(s.status).toBe(1)
  })

  it('expande curingas, chaves e variáveis', () => {
    const s = novo()
    expect(s.rodar('ls docs/*.pdf')).toBe('docs/a.pdf  docs/b.pdf\n')
    s.rodar('mkdir -p proj/{src,docs}')
    expect(s.rodar('ls proj')).toBe('docs  src\n')
    expect(s.rodar('echo $HOME')).toBe('/home/marina\n')
    expect(s.rodar("echo '$HOME'")).toBe('$HOME\n')
    expect(s.rodar('echo "total: $(cat notas.txt | wc -l)"')).toBe('total: 4\n')
  })

  it('pipes, sort, uniq e cut contam os IPs de um log', () => {
    const s = novo()
    expect(s.rodar("cut -d' ' -f1 /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -1")).toBe('      3 10.0.0.5\n')
    expect(s.rodar('sort notas.txt | uniq')).toBe('a\nb\nc\n')
  })

  it('grep com opções', () => {
    const s = novo()
    expect(s.rodar('grep -c " 404 " /var/log/nginx/access.log')).toBe('2\n')
    expect(s.rodar('grep -v GET /var/log/nginx/access.log')).toContain('POST')
    expect(s.rodar('grep -ri "post" /var/log')).toContain('/var/log/nginx/access.log:')
    expect(s.rodar('grep nada notas.txt')).toBe('')
    expect(s.status).toBe(1)
  })

  it('awk: colunas, filtro, soma e contagem', () => {
    const s = novo()
    const L = '/var/log/nginx/access.log'
    expect(s.rodar(`awk '{print $1, $9}' ${L} | head -2`)).toBe('10.0.0.5 200\n10.0.0.7 404\n')
    expect(s.rodar(`awk '$9 == 404 {print $7}' ${L}`)).toBe('/login\n/x\n')
    expect(s.rodar(`awk '{s+=$10} END {print s}' ${L}`)).toBe('1856\n')
    expect(s.rodar(`awk '{c[$9]++} END {for (k in c) print k, c[k]}' ${L}`)).toBe('200 2\n404 2\n500 1\n')
    expect(s.rodar("awk -F: '{print $1}' /etc/hosts 2>/dev/null")).toBe('')
  })

  it('sed: trocar, apagar, imprimir e editar no lugar', () => {
    const s = novo()
    expect(s.rodar("sed 's/b/B/g' notas.txt")).toBe('B\na\nB\nc\n')
    expect(s.rodar("sed -n '2,3p' notas.txt")).toBe('a\nb\n')
    expect(s.rodar("sed '/b/d' notas.txt")).toBe('a\nc\n')
    s.rodar("sed -i 's/a/A/' notas.txt")
    expect(s.rodar('cat notas.txt')).toBe('b\nA\nb\nc\n')
  })

  it('redirecionamentos e && ||', () => {
    const s = novo()
    s.rodar('echo um > f.txt')
    s.rodar('echo dois >> f.txt')
    expect(s.rodar('cat f.txt')).toBe('um\ndois\n')
    expect(s.rodar('ls nada 2>/dev/null')).toBe('')
    s.rodar('ls nada 2> erro.txt')
    expect(s.rodar('cat erro.txt')).toContain('cannot access')
    expect(s.rodar('ls nada && echo ok || echo falhou')).toContain('falhou')
    expect(s.rodar('true && echo ok')).toBe('ok\n')
  })

  it('cp, mv, rm e os erros de verdade', () => {
    const s = novo()
    expect(s.rodar('cp docs backup')).toBe("cp: -r not specified; omitting directory 'docs'\n")
    s.rodar('cp -r docs backup')
    expect(s.rodar('ls backup')).toBe('a.pdf  b.pdf  c.txt\n')
    s.rodar('mv backup/c.txt .')
    expect(s.rodar('ls backup')).toBe('a.pdf  b.pdf\n')
    expect(s.rodar('rm backup')).toBe("rm: cannot remove 'backup': Is a directory\n")
    s.rodar('rm -r backup')
    expect(s.rodar('ls backup')).toContain('No such file')
  })

  it('find por nome, tipo, tamanho e idade', () => {
    const s = new ShellAula({ arquivos: { '/srv/a.log': { c: '', tam: 3 * 1024 ** 3, dias: 40 }, '/srv/b.log': { c: 'x', dias: 2 }, '/srv/sub/c.txt': 'y' } })
    expect(s.rodar('find /srv -name "*.log"')).toBe('/srv/a.log\n/srv/b.log\n')
    expect(s.rodar('find /srv -type d')).toBe('/srv\n/srv/sub\n')
    expect(s.rodar('find /srv -size +1G')).toBe('/srv/a.log\n')
    expect(s.rodar('find /srv -mtime +30')).toBe('/srv/a.log\n')
  })

  it('tar cria, lista e extrai', () => {
    const s = novo()
    s.rodar('tar -czf docs.tar.gz docs')
    expect(s.rodar('tar -tzf docs.tar.gz')).toBe('docs/\ndocs/a.pdf\ndocs/b.pdf\ndocs/c.txt\n')
    s.rodar('mkdir restaura && tar -xzf docs.tar.gz -C restaura')
    expect(s.rodar('ls restaura/docs')).toBe('a.pdf  b.pdf  c.txt\n')
    expect(s.rodar('tar -czf x.tar.gz')).toContain('Cowardly refusing')
  })

  it('completa com Tab', () => {
    const s = novo()
    expect(s.completar('cd do')).toBe('cd docs/')
    expect(s.completar('ca')).toBe('cat ')
    s.rodar('mkdir "Meus Docs"')
    expect(s.completar('cd Meu')).toBe('cd Meus\\ Docs/')
    s.rodar('cd ~/Meus\\ Docs')
    expect(s.rodar('pwd')).toBe('/home/marina/Meus Docs\n')
  })
})

describe('tar --exclude', () => {
  it('deixa a pasta de fora', () => {
    const sh = new ShellAula({ cwd: '/srv', arquivos: { '/srv/site/a.html': 'a', '/srv/site/cache/x.bin': 'x' } })
    sh.rodar("tar -czf s.tar.gz --exclude='site/cache' site/")
    const lista = sh.rodar('tar -tzf s.tar.gz')
    expect(lista).toContain('site/a.html')
    expect(lista).not.toContain('cache')
    sh.rodar('mkdir /tmp/r; tar -xzf s.tar.gz -C /tmp/r')
    expect(sh.rodar('ls /tmp/r/site')).not.toContain('cache')
  })
})
