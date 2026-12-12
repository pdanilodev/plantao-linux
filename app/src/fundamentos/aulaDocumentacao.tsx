import { useMemo, useState } from 'react'
import { Classificar } from './Interativos'
import { manuais } from './manuais'
import { praticaShell } from './praticaShell'
import type { Aula } from './tipos'

// ---------- leitor de man ----------

const SINOPSE = [
  { txt: 'cp', texto: 'O comando.' },
  { txt: '[OPTION]...', texto: 'Colchetes: opcional. Reticências: pode repetir. Ou seja, zero ou mais opções.' },
  { txt: 'SOURCE', texto: 'Em maiúsculas: algo que você troca pelo valor real, aqui o arquivo de origem. É obrigatório, porque não está entre colchetes.' },
  { txt: 'DEST', texto: 'O destino. A segunda linha da SYNOPSIS mostra outra forma de usar: várias origens para uma pasta.' },
]

function LeitorMan() {
  const pagina = manuais.find((m) => m.nome === 'cp')!
  const linhas = pagina.texto.split('\n')
  const secoes = linhas.map((l, i) => ({ l, i })).filter((x) => /^[A-Z][A-Z ]+$/.test(x.l))
  const [termo, setTermo] = useState('')
  const [atual, setAtual] = useState(0)
  const [sin, setSin] = useState(1)
  const achados = useMemo(() => (termo ? linhas.map((l, i) => (l.toLowerCase().includes(termo.toLowerCase()) ? i : -1)).filter((i) => i >= 0) : []), [termo, linhas])
  const alvo = achados[atual % Math.max(1, achados.length)]

  const ir = (i: number) => document.getElementById(`man-l${i}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })

  return (
    <div className="vis leitor-man">
      <div className="lm-grade">
        <div className="lm-pagina">
          <div className="lm-cab"><span>CP(1)</span><span>User Commands</span><span>CP(1)</span></div>
          <pre>
            {linhas.map((l, i) => {
              const marcado = termo && l.toLowerCase().includes(termo.toLowerCase())
              const partes = marcado ? l.split(new RegExp(`(${termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'i')) : [l]
              return (
                <div key={i} id={`man-l${i}`} className={`${/^[A-Z][A-Z ]+$/.test(l) ? 'lm-secao' : ''} ${i === alvo ? 'lm-atual' : ''}`}>
                  {partes.map((p, k) => (k % 2 ? <mark key={k}>{p}</mark> : p)) }{'\n'}
                </div>
              )
            })}
          </pre>
          <div className="lm-rodape">
            <span>/</span>
            <input value={termo} onChange={(e) => { setTermo(e.target.value); setAtual(0) }} placeholder="buscar, como no less: digite -r" aria-label="Buscar na página" />
            <button className="botao pequeno" disabled={!achados.length} onClick={() => { const n = (atual + 1) % achados.length; setAtual(n); ir(achados[n]) }}>n · próxima</button>
            <span className="lm-conta">{termo ? `${achados.length} ${achados.length === 1 ? 'ocorrência' : 'ocorrências'}` : 'q sai · espaço desce'}</span>
          </div>
        </div>
        <div className="lm-lado">
          <div className="rotulo">ir para a seção</div>
          <div className="lm-secoes">{secoes.map((s) => <button key={s.i} onClick={() => ir(s.i)}>{s.l}</button>)}</div>
          <div className="rotulo" style={{ marginTop: 14 }}>como ler a SYNOPSIS</div>
          <div className="anatomia-cmd lm-sin">{SINOPSE.map((p, k) => <button key={k} className={sin === k ? 'ativa' : ''} onClick={() => setSin(k)} onMouseEnter={() => setSin(k)}>{p.txt}</button>)}</div>
          <p className="lm-explica">{SINOPSE[sin].texto}</p>
          <p className="vis-nota">Ninguém lê um man de cima a baixo. O caminho é: SYNOPSIS para a forma de usar, busca com / pela opção que você quer, e EXAMPLES quando existir.</p>
        </div>
      </div>
    </div>
  )
}

// ---------- apropos ----------

function Apropos() {
  const [t, setT] = useState('partition')
  const res = manuais.filter((p) => t && (p.nome.includes(t.toLowerCase()) || p.resumo.toLowerCase().includes(t.toLowerCase())))
  return (
    <div className="vis">
      <div className="cam-entrada"><span>$ apropos</span><input value={t} onChange={(e) => setT(e.target.value)} spellCheck={false} aria-label="Palavra" /></div>
      <div className="cam-exemplos">{['partition', 'copy', 'compress', 'password', 'search', 'mount'].map((x) => <button key={x} className={t === x ? 'ativo' : ''} onClick={() => setT(x)}>{x}</button>)}</div>
      <pre className="tela-mini">{res.length ? res.map((p) => `${(`${p.nome} (${p.secao})`).padEnd(16)} - ${p.resumo}`).join('\n') : `${t}: nothing appropriate.`}</pre>
      <p className="vis-nota">O apropos (ou <code>man -k</code>) procura nas descrições curtas de todas as páginas. É como achar o nome do comando quando você só sabe o que quer fazer. As palavras são em inglês, porque as páginas são.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaShell({
  abertura: 'Ache as respostas sem sair do terminal.',
  arquivos: { '/usr/share/doc/nginx/README': 'nginx: veja /etc/nginx/nginx.conf\n', '/usr/share/doc/nginx/changelog.Debian.gz': { c: 'x', tam: 9021 } },
  tarefas: [
    { texto: 'Abra o manual do cp', comando: 'man cp', combina: /^man\s+cp/ },
    { texto: 'Veja a ajuda rápida do tar', comando: 'tar --help', combina: /^tar\s+--help/ },
    { texto: 'Leia o formato do arquivo /etc/passwd (seção 5)', comando: 'man 5 passwd', combina: /^man\s+5\s+passwd/ },
    { texto: 'Descubra comandos ligados a partições', comando: 'apropos partition', combina: /^(apropos|man\s+-k)\s+partition/ },
    { texto: 'Descubra se cd é um programa ou parte do shell', comando: 'type cd', combina: /^type\s+cd/ },
    { texto: 'Veja a documentação extra de um pacote', comando: 'ls /usr/share/doc/nginx', combina: /^ls\s+.*\/usr\/share\/doc/ },
  ],
})

export const aulaDocumentacao: Aula = {
  id: 'documentacao',
  numero: 4,
  titulo: 'Documentação',
  resumo: 'Achar a resposta dentro da própria máquina: man, --help, apropos e /usr/share/doc.',
  aprende: ['ler uma página de man', 'a SYNOPSIS: [ ], ... e MAIÚSCULAS', 'as seções do manual', '--help e apropos', 'type: comando ou parte do shell'],
  minutos: 8,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 5c3-1 5-1 8 1 3-2 5-2 8-1v14c-3-1-5-1-8 1-3-2-5-2-8-1z" /><path d="M12 6v14" /></svg>
  ),
  antes: ['ler-editar'],
  secoes: [
    { id: 'man', titulo: 'Ler uma página de man', conteudo: (<><p>Todo comando sério vem com um manual, e ele está na máquina mesmo sem internet. O <code>man cp</code> abre a página dentro do less. Busque uma opção, pule para as seções e veja como ler a SYNOPSIS:</p><LeitorMan /></>) },
    {
      id: 'secoes', titulo: 'As seções do manual',
      conteudo: (
        <>
          <p>O manual é dividido em seções numeradas. Às vezes o mesmo nome existe em duas: <code>passwd</code> é um comando (seção 1) e também o formato do arquivo /etc/passwd (seção 5). Por isso existe <code>man 5 passwd</code>. Em que seção cada um está?</p>
          <Classificar
            instrucao="Escolha a seção."
            grupos={[
              { id: '1', nome: '1 · comandos', cor: '#7DA3C8' },
              { id: '3', nome: '3 · funções de programação', cor: '#8A9097' },
              { id: '5', nome: '5 · formatos de arquivo', cor: '#F2C14E' },
              { id: '7', nome: '7 · visões gerais', cor: '#5FC48A' },
              { id: '8', nome: '8 · administração', cor: '#FF6B1A' },
            ]}
            itens={[
              { texto: 'o comando ls', grupo: '1', explica: 'Comandos que qualquer usuário roda ficam na 1.' },
              { texto: 'o formato do /etc/fstab', grupo: '5', explica: 'man 5 fstab: os seis campos de cada linha.' },
              { texto: 'o comando mount', grupo: '8', explica: 'Comandos de administração, geralmente usados pelo root, ficam na 8.' },
              { texto: 'o formato do /etc/passwd', grupo: '5', explica: 'man passwd abre a seção 1, o comando. Para o arquivo: man 5 passwd.' },
              { texto: 'a hierarquia de diretórios', grupo: '7', explica: 'man 7 hier: uma explicação, não um comando.' },
              { texto: 'a função printf da linguagem C', grupo: '3', explica: 'man 3 printf. Sem o número, man printf abre o comando printf, da seção 1.' },
            ]}
          />
        </>
      ),
    },
    { id: 'apropos', titulo: 'Quando você não sabe o nome', conteudo: (<><p>O man exige saber o nome do comando. Quando você só sabe o que quer fazer, use o <code>apropos</code>:</p><Apropos /></>) },
    {
      id: 'outras', titulo: 'Outras fontes na máquina',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>comando --help</code></td><td>resumo rápido das opções, direto no terminal; o primeiro lugar para olhar</td></tr>
            <tr><td><code>type comando</code></td><td>diz se é um programa, um alias ou parte do shell (cd e export não têm man próprio: veja <code>help cd</code>)</td></tr>
            <tr><td><code>/usr/share/doc/pacote/</code></td><td>README, exemplos de configuração e o histórico de mudanças do pacote</td></tr>
            <tr><td><code>info comando</code></td><td>manuais longos de alguns projetos GNU, como o coreutils</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Documentação dos pacotes', '/usr/share/doc/<pacote>/ (com changelog.Debian.gz)', '/usr/share/doc/<pacote>/ e licenças em /usr/share/licenses/'],
    ['Arquivos de documentação de um pacote', 'dpkg -L <pacote> | grep doc', 'rpm -qd <pacote>'],
    ['Que pacote instalou este arquivo?', 'dpkg -S /usr/bin/ls', 'rpm -qf /usr/bin/ls'],
    ['Atualizar o índice do apropos', 'sudo mandb', 'sudo mandb'],
  ],
  investigacoes: [
    {
      titulo: 'Fazer o backup sem a pasta de cache',
      sintoma: 'O tar do backup está incluindo a pasta cache, que tem 40G de lixo. Existe uma opção para pular uma pasta?',
      quem: 'Bruno, infraestrutura',
      etapas: [
        {
          pergunta: 'Onde procurar a resposta mais rápido?',
          opcoes: [
            { cmd: 'tar --help | grep -i exclude', saida: '      --exclude=PATTERN      exclude files, given as a PATTERN\n      --exclude-caches       exclude contents of directories containing CACHEDIR.TAG\n      --exclude-vcs          exclude version control system directories', nota: 'O --help com grep vai direto ao ponto: existe --exclude=PATTERN.', certa: true },
            { cmd: 'man tar', saida: 'TAR(1)    GNU TAR Manual    TAR(1)\nNAME\n       tar - an archiving utility\n…', nota: 'Também tem a resposta, mas são centenas de linhas. Dentro do man, /exclude levaria lá.' },
            { cmd: 'apropos tar', saida: 'tar (1)  - an archiving utility\ngpgtar (1) - encrypt or sign files into an archive\n…', nota: 'O apropos acha comandos, não opções de um comando que você já conhece.' },
          ],
        },
        {
          pergunta: 'Como usar a opção?',
          opcoes: [
            { cmd: "tar -czf backup.tar.gz --exclude='app/cache' app/", saida: '', nota: 'O padrão é comparado com os caminhos dentro do arquivo. As aspas evitam que o shell tente expandir algo.', certa: true },
            { cmd: 'tar -czf backup.tar.gz app/ -exclude app/cache', saida: 'tar: app/cache: Cannot stat: No such file or directory', nota: 'Com um traço só, o tar leu como outras opções e tratou app/cache como mais um arquivo para incluir. Opções longas usam dois traços.' },
          ],
        },
      ],
      causa: 'A opção existia, só faltava saber o nome. O --help filtrado com grep é o caminho mais curto para uma opção específica.',
      solucao: ['tar --help | grep -i exclude', "tar -czf backup.tar.gz --exclude='app/cache' app/", 'tar -tzf backup.tar.gz | grep cache   # confirmar que ficou de fora'],
    },
  ],
  cola: [
    ['man comando', 'o manual (espaço desce, /busca, n próxima, q sai)'],
    ['man 5 arquivo', 'a página de uma seção específica'],
    ['comando --help', 'resumo rápido das opções'],
    ['comando --help | grep -i palavra', 'achar uma opção específica'],
    ['apropos palavra  ·  man -k palavra', 'achar o comando pelo assunto'],
    ['type comando', 'programa, alias ou parte do shell?'],
    ['help cd', 'ajuda dos comandos embutidos no bash'],
    ['ls /usr/share/doc/pacote', 'documentação extra do pacote'],
  ],
  quiz: [
    { texto: 'Na SYNOPSIS "ls [OPTION]... [FILE]...", o que os colchetes querem dizer?', opcoes: ['Obrigatório', 'Opcional', 'Precisa de aspas', 'Só para o root'], certa: 1, explica: 'Colchetes marcam o que é opcional; reticências, o que pode repetir.' },
    { texto: 'man passwd mostra o comando. Como ver o formato do arquivo /etc/passwd?', opcoes: ['man passwd -f', 'man 5 passwd', 'passwd --help', 'man etc/passwd'], certa: 1, explica: 'Os formatos de arquivo ficam na seção 5.' },
    { texto: 'Você precisa comprimir arquivos, mas não lembra o nome do comando. O que usa?', opcoes: ['man compress', 'apropos compress', 'help compress', 'type compress'], certa: 1, explica: 'O apropos procura pelo assunto nas descrições de todas as páginas.' },
    { texto: 'Por que man cd não funciona em muitos sistemas?', opcoes: ['O cd não tem opções', 'O cd é embutido no shell: a ajuda está em help cd', 'Falta instalar', 'Precisa de sudo'], certa: 1, explica: 'Comandos embutidos são documentados pelo próprio bash: help cd ou man bash.' },
  ],
}
