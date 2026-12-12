import { describe, expect, it } from 'vitest'
import { ShellSistema } from './sistema'

const web = () => new ShellSistema({
  processos: [
    { pid: 5120, ppid: 3040, user: 'marina', cmd: 'python3 relatorio.py', cpu: 98.7, mem: 31.2, rss: 1200, stat: 'R' },
    { pid: 5200, ppid: 1, user: 'www-data', cmd: 'php-fpm: pool www', cpu: 1, mem: 2, rss: 80 },
  ],
  servicos: {
    nginx: { descricao: 'A high performance web server and a reverse proxy server', ativo: true, habilitado: true, processos: [{ user: 'root', cmd: 'nginx: master process /usr/sbin/nginx', cpu: 0, mem: 0.2, rss: 8 }, { user: 'www-data', cmd: 'nginx: worker process', cpu: 0.3, mem: 0.3, rss: 12 }],
      falha: ['nginx: [emerg] unexpected "}" in /etc/nginx/sites-enabled/loja:12'], quebradoSe: { arquivo: '/etc/nginx/sites-enabled/loja', padrao: /listen 80\n\}/ }, teste: { cmd: 'nginx -t', ok: 'nginx: configuration file /etc/nginx/nginx.conf test is successful', erro: 'nginx: [emerg] unexpected "}" in /etc/nginx/sites-enabled/loja:12' } },
  },
  arquivos: { '/etc/nginx/sites-enabled/loja': 'server {\n  listen 80\n}\n' },
  memoria: { total: 3900, usada: 2900, cache: 600, swapTotal: 1024, swapUsada: 300 },
  repositorio: { nginx: { versao: '1.22.1-9', resumo: 'small, powerful, scalable web/proxy server', deps: ['nginx-common'] }, 'nginx-common': { versao: '1.22.1-9', resumo: 'nginx common files' }, htop: { versao: '3.2.2-2', resumo: 'interactive processes viewer', arquivos: ['/usr/bin/htop'] } },
  instalados: { nginx: '1.22.1-9', 'nginx-common': '1.22.1-9' },
  indiceAtualizado: false,
})

describe('servidor rodando', () => {
  it('ps, kill e memória liberada', () => {
    const sh = web()
    expect(sh.rodar('ps aux --sort=-%cpu | head -2')).toContain('python3 relatorio.py')
    expect(sh.rodar('free -m')).toMatch(/Mem:\s+3900\s+2900/)
    expect(sh.rodar('kill 5200')).toContain('Operation not permitted')
    sh.rodar('kill 5120')
    expect(sh.rodar('pgrep python3')).toBe('')
    expect(sh.rodar('free -m')).toMatch(/Mem:\s+3900\s+1700/)
  })
  it('systemctl e journal: falha, conserto, restart', () => {
    const sh = web()
    expect(sh.rodar('systemctl restart nginx')).toContain('Access denied')
    expect(sh.rodar('sudo systemctl restart nginx')).toContain('Job for nginx.service failed')
    expect(sh.rodar('systemctl status nginx')).toContain('failed (Result: exit-code)')
    expect(sh.rodar('sudo journalctl -u nginx -p err')).toContain('unexpected "}"')
    expect(sh.rodar('sudo nginx -t')).toContain('[emerg]')
    sh.rodar("sudo sed -i 's/listen 80$/listen 80;/' /etc/nginx/sites-enabled/loja")
    expect(sh.rodar('sudo nginx -t')).toContain('test is successful')
    expect(sh.rodar('sudo systemctl restart nginx')).toBe('')
    expect(sh.rodar('systemctl is-active nginx')).toBe('active\n')
    expect(sh.rodar('sudo systemctl disable nginx')).toContain('Removed')
  })
  it('apt: índice velho dá 404, update resolve, dependências', () => {
    const sh = web()
    expect(sh.rodar('apt install htop')).toContain('are you root?')
    expect(sh.rodar('sudo apt install htop')).toContain('404  Not Found')
    sh.rodar('sudo apt update')
    expect(sh.rodar('sudo apt install htop')).toContain('Setting up htop')
    expect(sh.rodar('dpkg -l | grep htop')).toContain('ii  htop')
    expect(sh.rodar('dpkg -S /usr/bin/htop')).toBe('htop: /usr/bin/htop\n')
    expect(sh.rodar('sudo apt install pacote-que-nao-existe')).toContain('Unable to locate package')
  })
})
