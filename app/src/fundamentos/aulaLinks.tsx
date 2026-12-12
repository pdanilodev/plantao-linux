import { useState } from 'react'
import { Classificar } from './Interativos'
import { praticaContas } from './praticaShell'
import type { Aula } from './tipos'

// ---------- nomes, inodes e dados ----------

interface Estado {
  nomes: { nome: string; ino: number }[]
  inodes: Record<number, { tipo: 'arquivo' | 'link'; dado: string }>
}
const PASSOS: { cmd: string; nota: string; f: (e: Estado) => Estado; saida?: (e: Estado) => string }[] = [
  {
    cmd: 'echo "versão 1" > relatorio.txt',
    nota: 'Um arquivo são duas coisas: um nome na pasta e um inode, que guarda dono, permissões, tamanho e onde estão os dados. O nome só aponta para o número do inode.',
    f: () => ({ nomes: [{ nome: 'relatorio.txt', ino: 1201 }], inodes: { 1201: { tipo: 'arquivo', dado: 'versão 1' } } }),
  },
  {
    cmd: 'ln relatorio.txt copia',
    nota: 'Um link físico é um segundo nome para o mesmo inode. Não há original e cópia: os dois nomes valem igual, e o contador de links do inode vai para 2.',
    f: (e) => ({ ...e, nomes: [...e.nomes, { nome: 'copia', ino: 1201 }] }),
  },
  {
    cmd: 'ln -s relatorio.txt atalho',
    nota: 'Um link simbólico é um arquivo pequeno, com inode próprio, cujo conteúdo é só um caminho: "relatorio.txt". Ele aponta para o nome, não para o inode.',
    f: (e) => ({ nomes: [...e.nomes, { nome: 'atalho', ino: 1340 }], inodes: { ...e.inodes, 1340: { tipo: 'link', dado: 'relatorio.txt' } } }),
  },
  {
    cmd: 'echo "versão 2" > copia',
    nota: 'Escrever por qualquer nome muda o mesmo inode. Pelos três caminhos, agora se lê "versão 2".',
    f: (e) => ({ ...e, inodes: { ...e.inodes, 1201: { tipo: 'arquivo', dado: 'versão 2' } } }),
  },
  {
    cmd: 'rm relatorio.txt',
    nota: 'O rm tira um nome. O inode só é apagado quando o último nome some. A copia continua inteira, mas o atalho aponta para um nome que não existe mais: virou um link quebrado.',
    f: (e) => ({ ...e, nomes: e.nomes.filter((n) => n.nome !== 'relatorio.txt') }),
  },
  {
    cmd: 'cat atalho',
    nota: 'O sistema segue o caminho guardado no link e não acha nada. É o mesmo erro de um arquivo que não existe.',
    f: (e) => e,
    saida: () => 'cat: atalho: No such file or directory',
  },
]

function Inodes() {
  const [passo, setPasso] = useState(0)
  let e: Estado = { nomes: [], inodes: {} }
  for (let i = 0; i <= passo; i++) e = PASSOS[i].f(e)
  const links = (ino: number) => e.nomes.filter((n) => n.ino === ino).length
  const quebrado = (ino: number) => e.inodes[ino].tipo === 'link' && !e.nomes.some((n) => n.nome === e.inodes[ino].dado)
  const vivos = Object.keys(e.inodes).map(Number).filter((ino) => links(ino) > 0)
  const p = PASSOS[passo]
  return (
    <div className="vis inodes">
      <div className="in-passos">
        {PASSOS.map((x, i) => <button key={i} className={`lx-acao ${i === passo ? 'ativa' : ''} ${i < passo ? 'feita' : ''}`} onClick={() => setPasso(i)}><span>{i + 1}</span><code>{x.cmd}</code></button>)}
      </div>
      <div className="in-palco">
        <div className="in-col">
          <div className="rotulo">nomes na pasta</div>
          {e.nomes.map((n) => (
            <div key={n.nome} className={`in-nome c${n.ino} ${e.inodes[n.ino].tipo === 'link' && quebrado(n.ino) ? 'quebrado' : ''}`}>
              <b>{n.nome}</b><span>→ inode {n.ino}</span>
            </div>
          ))}
        </div>
        <div className="in-col">
          <div className="rotulo">inodes</div>
          {vivos.map((ino) => (
            <div key={ino} className={`in-inode c${ino} ${quebrado(ino) ? 'quebrado' : ''}`}>
              <div className="in-ino-cab"><b>{ino}</b><span>{e.inodes[ino].tipo === 'link' ? 'link simbólico' : 'arquivo comum'}</span></div>
              <div className="in-ino-meta">links: <b>{links(ino)}</b> · dono marina · {e.inodes[ino].tipo === 'link' ? 'lrwxrwxrwx' : '-rw-r--r--'}</div>
              <div className="in-dado">{e.inodes[ino].tipo === 'link' ? <>aponta para <code>{e.inodes[ino].dado}</code>{quebrado(ino) && <em> · não existe mais</em>}</> : <>dados: <code>{e.inodes[ino].dado}</code></>}</div>
            </div>
          ))}
        </div>
      </div>
      {p.saida && <pre className="tela-mini">{`$ ${p.cmd}\n${p.saida(e)}`}</pre>}
      <p className="lab-evento">{p.nota}</p>
      <div className="lab-eventos"><button className="botao pequeno" disabled={passo === 0} onClick={() => setPasso(passo - 1)}>← Voltar</button><button className="botao pequeno principal" disabled={passo === PASSOS.length - 1} onClick={() => setPasso(passo + 1)}>Próximo passo →</button></div>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaContas({
  abertura: 'O site da loja é publicado em pastas por versão, e /var/www/atual aponta para a que está no ar. Hora de publicar a v42.',
  host: 'web-01',
  cwd: '/var/www',
  arquivos: {
    '/var/www/': { dono: 'marina' },
    '/var/www/releases/v41/index.html': { c: '<h1>Loja v41</h1>\n', dono: 'marina' },
    '/var/www/releases/v42/index.html': { c: '<h1>Loja v42</h1>\n', dono: 'marina' },
    '/var/www/atual': { link: 'releases/v41' },
    '/var/www/logo-antigo.png': { link: 'img/logo-2019.png' },
    '/home/marina/notas.txt': 'lembrar: publicar a v42\n',
  },
  tarefas: [
    { texto: 'Veja para onde o atual aponta', comando: 'ls -l /var/www', combina: /^(ls\s+-\w*l|readlink)/ },
    { texto: 'Mostre o caminho completo que ele resolve', comando: 'readlink -f atual', combina: /^readlink\s+-f\s+.*atual/ },
    { texto: 'Aponte o atual para a v42, trocando o link', comando: 'ln -sfn releases/v42 atual', combina: /^ln\s+-(sfn|snf|nsf|nfs|fsn|fns)\s+\S*releases\/v42\s+\S*atual/ },
    { texto: 'Confira que o site mudou', comando: 'cat atual/index.html', combina: /^cat\s+\S*atual\/index\.html/ },
    { texto: 'Encontre links quebrados em /var/www', comando: 'find /var/www -xtype l', combina: /^find\s+.*-xtype\s+l/ },
    { texto: 'Crie um link físico das suas notas e compare os inodes', comando: 'ln ~/notas.txt ~/notas2.txt && ls -li ~', combina: /^ln\s+(?!-s)\S*notas\.txt/ },
  ],
})

export const aulaLinks: Aula = {
  id: 'links',
  numero: 4,
  titulo: 'Links e inodes',
  resumo: 'Dois nomes para o mesmo arquivo, um atalho que pode quebrar, e por que isso importa no deploy.',
  aprende: ['inode: o arquivo por trás do nome', 'link físico (ln)', 'link simbólico (ln -s)', 'link quebrado', 'trocar versão com ln -sfn'],
  minutos: 9,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
  ),
  antes: ['permissoes'],
  secoes: [
    { id: 'inodes', titulo: 'Nome, inode e dados', conteudo: (<><p>Um arquivo não é o seu nome. Siga os seis passos e veja o que muda em cada camada:</p><Inodes /></>) },
    {
      id: 'qual', titulo: 'Físico ou simbólico?',
      conteudo: (
        <>
          <p>No dia a dia, o simbólico é o mais usado. Mas cada um tem seu lugar:</p>
          <Classificar
            instrucao="Qual tipo de link?"
            grupos={[
              { id: 'fisico', nome: 'físico (ln)', cor: '#7DA3C8' },
              { id: 'simbolico', nome: 'simbólico (ln -s)', cor: '#FF6B1A' },
            ]}
            itens={[
              { texto: 'Apontar para uma pasta', grupo: 'simbolico', explica: 'Links físicos para pastas não são permitidos: criariam laços na árvore.' },
              { texto: 'Apontar para um arquivo em outra partição ou disco', grupo: 'simbolico', explica: 'O inode só vale dentro do seu sistema de arquivos. O simbólico guarda um caminho, que pode ir para qualquer lugar.' },
              { texto: 'O arquivo continua acessível mesmo se o nome original for apagado', grupo: 'fisico', explica: 'O inode só some quando o último nome some.' },
              { texto: '/etc/nginx/sites-enabled/loja apontando para sites-available/loja', grupo: 'simbolico', explica: 'O padrão do Debian para ligar e desligar sites e módulos.' },
              { texto: 'Mesmo número de inode no ls -i', grupo: 'fisico', explica: 'Dois nomes, um inode só.' },
              { texto: 'Aparece com l no começo do ls -l e uma seta para o destino', grupo: 'simbolico', explica: 'lrwxrwxrwx … atual -> releases/v42' },
            ]}
          />
        </>
      ),
    },
    {
      id: 'deploy', titulo: 'O truque do deploy',
      conteudo: (
        <>
          <p>Muitos sistemas publicam cada versão numa pasta e trocam um link para colocar no ar. A troca é instantânea, e voltar atrás é trocar de novo:</p>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><code>/var/www/releases/v41/</code><br /><code>/var/www/releases/v42/</code></td><td>cada versão na sua pasta</td></tr>
              <tr><td><code>atual -&gt; releases/v41</code></td><td>o servidor web serve sempre /var/www/atual</td></tr>
              <tr><td><code>ln -sfn releases/v42 atual</code></td><td>-s simbólico, -f troca o que existe, -n não entra na pasta para a qual o link aponta</td></tr>
              <tr><td><code>ln -sfn releases/v41 atual</code></td><td>deu problema? volta em um segundo</td></tr>
            </tbody>
          </table>
          <p className="vis-nota">Sem o <code>-n</code>, o <code>ln -sf releases/v42 atual</code> segue o link atual, entra na pasta v41 e cria um link <code>v42</code> lá dentro. Nada muda no site, e ninguém entende por quê.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Sites do nginx', 'sites-available e links em sites-enabled', 'arquivos em /etc/nginx/conf.d (sem links)'],
    ['Escolher a versão de um programa', 'update-alternatives (links em /etc/alternatives)', 'alternatives (o mesmo mecanismo)'],
    ['/bin, /sbin e /lib', 'links simbólicos para /usr/bin, /usr/sbin e /usr/lib', 'os mesmos links'],
  ],
  investigacoes: [
    {
      titulo: 'A publicação não entrou no ar',
      sintoma: 'Rodei o script de deploy da v42, ele terminou sem erro, mas o site continua mostrando a v41.',
      quem: 'Bruno, desenvolvimento',
      etapas: [
        {
          pergunta: 'Para onde o link aponta?',
          opcoes: [
            { cmd: 'ls -l /var/www/atual', saida: 'lrwxrwxrwx 1 deploy deploy 12 Dec  3 14:02 /var/www/atual -> releases/v41', nota: 'Ainda na v41, e com data de semanas atrás: o deploy de hoje não trocou o link.', certa: true },
          ],
        },
        {
          pergunta: 'O script rodou ln -sf releases/v42 atual. Onde foi parar esse link?',
          opcoes: [
            { cmd: 'ls -l /var/www/releases/v41/', saida: '-rw-r--r-- 1 deploy deploy 2048 Dec  3 14:01 index.html\nlrwxrwxrwx 1 deploy deploy   12 Dec 12 10:15 v42 -> releases/v42', nota: 'Lá dentro da v41. Sem -n, o ln seguiu o link atual (uma pasta) e criou o novo link dentro dela.', certa: true },
            { cmd: 'find /var/www -xtype l', saida: '/var/www/releases/v41/v42', nota: 'Esse link perdido ainda está quebrado: releases/v42 relativo a dentro da v41 não existe.', certa: true },
          ],
        },
      ],
      causa: 'O script usava ln -sf sem -n. Como atual já apontava para uma pasta, o ln criou o link dentro dela em vez de substituir o atual.',
      solucao: ['ln -sfn releases/v42 /var/www/atual', 'rm /var/www/releases/v41/v42   # o link perdido', 'corrigir o script para usar -sfn'],
    },
  ],
  cola: [
    ['ls -li', 'mostrar o número do inode'],
    ['ln arq nome2', 'link físico'],
    ['ln -s destino nome', 'link simbólico'],
    ['ln -sfn destino nome', 'trocar um link que aponta para pasta'],
    ['readlink -f nome', 'caminho final que o link resolve'],
    ['find /pasta -xtype l', 'achar links quebrados'],
    ['stat arq', 'inode e quantidade de links'],
  ],
  quiz: [
    { texto: 'Você apagou o arquivo original de um link físico. O outro nome:', opcoes: ['Quebra', 'Continua funcionando com o mesmo conteúdo', 'Vira um link simbólico', 'Fica vazio'], certa: 1, explica: 'O inode só some quando o último nome some.' },
    { texto: 'Por que não dá para criar um link físico de uma pasta?', opcoes: ['Falta permissão', 'Criaria laços na árvore de pastas', 'Pastas não têm inode', 'Só o root pode'], certa: 1, explica: 'O sistema proíbe para manter a árvore sem ciclos. Para pastas, use simbólico.' },
    { texto: 'O que um link simbólico guarda?', opcoes: ['Uma cópia dos dados', 'O número do inode do destino', 'Um caminho em texto', 'Nada'], certa: 2, explica: 'Por isso ele pode apontar para outro disco, e pode quebrar.' },
    { texto: 'Qual comando troca o link "atual" (que aponta para uma pasta) para releases/v42?', opcoes: ['ln -s releases/v42 atual', 'ln -sf releases/v42 atual', 'ln -sfn releases/v42 atual', 'cp -r releases/v42 atual'], certa: 2, explica: 'Sem -f dá "File exists"; sem -n, o link novo é criado dentro da pasta.' },
  ],
}
