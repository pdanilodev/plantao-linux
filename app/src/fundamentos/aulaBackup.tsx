import { useState } from 'react'
import { praticaAuto } from './praticaShell'
import type { Aula } from './tipos'

// ---------- a barra no fim ----------

function Barra() {
  const [barra, setBarra] = useState(true)
  return (
    <div className="vis barra-rsync">
      <div className="cam-exemplos">
        <button className={barra ? 'ativo' : ''} onClick={() => setBarra(true)}><code>rsync -a /srv/dados/ /backup/dados/</code></button>
        <button className={!barra ? 'ativo' : ''} onClick={() => setBarra(false)}><code>rsync -a /srv/dados /backup/dados/</code></button>
      </div>
      <div className="br-lados">
        <div><small>origem: /srv/dados</small><pre className="tela-mini">{'docs/\n  contrato.txt\nplanilhas/\n  custos.csv'}</pre></div>
        <span className="br-seta">→</span>
        <div><small>destino: /backup/dados</small><pre className={`tela-mini ${barra ? '' : 'ruim'}`}>{barra ? 'docs/\n  contrato.txt\nplanilhas/\n  custos.csv' : 'dados/\n  docs/\n    contrato.txt\n  planilhas/\n    custos.csv'}</pre></div>
      </div>
      <p className={`lab-evento ${barra ? '' : 'ruim'}`}>{barra ? 'Com a barra no fim da origem, o rsync copia o conteúdo da pasta.' : 'Sem a barra, ele copia a pasta em si: você acaba com /backup/dados/dados. E um --delete com a barra trocada apaga o que não devia.'}</p>
    </div>
  )
}

// ---------- espelho e --delete ----------

const ARQS = ['contrato.txt', 'custos.csv', 'fotos-evento.zip', 'senhas-wifi.txt']

function Espelho() {
  const [origem, setOrigem] = useState<string[]>(ARQS)
  const [del, setDel] = useState(false)
  const [seco, setSeco] = useState(true)
  const [backup, setBackup] = useState<string[]>(ARQS)
  const [log, setLog] = useState<string[]>([])
  const rodar = () => {
    const apagar = del ? backup.filter((x) => !origem.includes(x)) : []
    const copiar = origem.filter((x) => !backup.includes(x))
    setLog(['sending incremental file list', ...apagar.map((x) => `deleting ${x}`), ...copiar, seco ? '(DRY RUN: nada foi alterado)' : apagar.length ? `${apagar.length} arquivo(s) apagado(s) também no backup` : 'pronto'])
    if (!seco) setBackup([...backup.filter((x) => !apagar.includes(x)), ...copiar])
  }
  const desastre = () => { setOrigem([]); setLog(['(o disco de origem não montou: /srv/dados está vazia)']) }
  return (
    <div className="vis espelho">
      <div className="ep-lados">
        <div>
          <small>origem /srv/dados</small>
          <ul>{ARQS.map((a) => <li key={a} className={origem.includes(a) ? '' : 'sumiu'}><label><input type="checkbox" checked={origem.includes(a)} onChange={(e) => setOrigem(e.target.checked ? [...origem, a] : origem.filter((x) => x !== a))} />{a}</label></li>)}</ul>
        </div>
        <div>
          <small>backup /mnt/backup/dados</small>
          <ul>{ARQS.map((a) => <li key={a} className={backup.includes(a) ? 'tem' : 'sumiu'}>{backup.includes(a) ? a : <s>{a}</s>}</li>)}</ul>
        </div>
      </div>
      <div className="fw-controles">
        <label><input type="checkbox" checked={del} onChange={(e) => setDel(e.target.checked)} /> --delete</label>
        <label><input type="checkbox" checked={seco} onChange={(e) => setSeco(e.target.checked)} /> -n (só simular)</label>
      </div>
      <pre className="tela-mini">$ rsync -av{seco ? 'n' : ''}{del ? ' --delete' : ''} /srv/dados/ /mnt/backup/dados/{log.length ? '\n' + log.join('\n') : ''}</pre>
      <div className="lab-eventos">
        <button className="botao pequeno principal" onClick={rodar}>Rodar</button>
        <button className="botao pequeno" onClick={desastre}>O disco de origem não montou</button>
        <button className="botao pequeno" onClick={() => { setOrigem(ARQS); setBackup(ARQS); setLog([]) }}>Recomeçar</button>
      </div>
      <p className="vis-nota">Desmarque um arquivo na origem (alguém apagou por engano) e rode com --delete: o backup apaga também. Um espelho não é um backup. Guarde versões (uma pasta por dia, com <code>--link-dest</code>, ou snapshots) e rode com <code>-n</code> antes de confiar.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaAuto({
  abertura: 'O servidor de arquivos arq-01 nunca teve backup. Os dados estão em /srv/dados. Há um disco montado em /mnt/backup e um servidor backup-01 (10.0.2.60), em outra sala, que aceita a sua chave SSH para o usuário backup.',
  host: 'arq-01',
  sshPronto: ['backup@10.0.2.60'],
  mundo: { '10.0.2.60': { nome: 'backup-01', ssh: { usuarios: ['backup'] }, portas: [22] } },
  arquivos: {
    '/srv/dados/docs/contrato.txt': 'Contrato de prestação de serviços, versão assinada.\n',
    '/srv/dados/docs/rascunho.txt': 'ideias soltas\n',
    '/srv/dados/planilhas/custos.csv': 'mes,valor\nout,18200\nnov,19950\n',
    '/srv/dados/cache/thumb-0001.tmp': 'xxxxxxxxxxxxxxxxxxxxxxxx\n',
    '/mnt/backup/LEIA.txt': 'disco de backup: 2 TB\n',
  },
  tarefas: [
    { texto: 'Veja o que há para proteger', comando: 'find /srv/dados', combina: /^(sudo\s+)?(find|ls|du|tree)\s+.*\/srv\/dados/ },
    { texto: 'Faça a primeira cópia para o disco de backup', comando: 'sudo rsync -av /srv/dados/ /mnt/backup/dados/', combina: /^sudo\s+rsync\s+-\w*a\w*\s+.*\/srv\/dados\/\s+\/mnt\/backup\/dados\/?$/ },
    { texto: 'Rode de novo: só vai o que mudou', comando: 'sudo rsync -av /srv/dados/ /mnt/backup/dados/', combina: /^sudo\s+rsync\s+-\w*a\w*\s+.*\/srv\/dados\/\s+\/mnt\/backup\/dados\/?$/ },
    { texto: 'Alguém apagou o rascunho na origem', comando: 'sudo rm /srv/dados/docs/rascunho.txt', combina: /^sudo\s+rm\s+.*rascunho\.txt/ },
    { texto: 'Simule o espelho com --delete antes de rodar', comando: 'sudo rsync -avn --delete /srv/dados/ /mnt/backup/dados/', combina: /^sudo\s+rsync\s+.*(-\w*n\w*|--dry-run).*--delete|^sudo\s+rsync\s+.*--delete.*(-\w*n\w*|--dry-run)/ },
    { texto: 'Rode de verdade, deixando o cache de fora', comando: "sudo rsync -av --delete --exclude='cache/' /srv/dados/ /mnt/backup/dados/", combina: /^sudo\s+rsync\s+.*--exclude[= ]['"]?cache/ },
    { texto: 'Mande uma cópia para fora da máquina', comando: 'sudo rsync -avz /srv/dados/ backup@10.0.2.60:/backups/arq-01/', combina: /^sudo\s+rsync\s+.*\/srv\/dados\/?\s+backup@10\.0\.2\.60:/ },
    { texto: 'Teste a restauração de um arquivo', comando: 'rsync -av /mnt/backup/dados/docs/contrato.txt /tmp/', combina: /^(sudo\s+)?rsync\s+.*\/mnt\/backup\/dados\/docs\/contrato\.txt\s+\/tmp/ },
    { texto: 'Confira se é igual ao original', comando: 'diff /srv/dados/docs/contrato.txt /tmp/contrato.txt && echo iguais', combina: /^(diff|cmp|sha256sum|md5sum)\s+.*contrato\.txt/ },
  ],
})

export const aulaBackup: Aula = {
  id: 'backup',
  numero: 3,
  titulo: 'Backup com rsync',
  resumo: 'Copiar só o que mudou, para outro disco e para outra máquina, e provar que dá para restaurar.',
  aprende: ['rsync local e via SSH', 'a barra no fim da origem', '--delete com -n antes', '--exclude', 'versões com --link-dest', 'a regra 3-2-1 e o teste de restauração'],
  minutos: 12,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z" /><path d="M4 7v5c0 1.7 3.6 3 8 3M20 7v4M4 12v5c0 1.7 3.6 3 8 3" /><path d="m15 18 2.5 2.5L21 15" /></svg>
  ),
  antes: ['ssh-avancado'],
  secoes: [
    {
      id: 'regra', titulo: 'Backup que conta',
      conteudo: (
        <>
          <p>A regra que sobrevive a incêndio, ransomware e "apaguei sem querer" é a <b>3-2-1</b>: três cópias dos dados, em dois tipos de mídia, uma delas fora do lugar. E um backup só vale quando a restauração foi testada.</p>
          <p>O <b>rsync</b> é a ferramenta de cópia padrão: compara origem e destino e transfere só a diferença, localmente ou via SSH. A opção <code>-a</code> (arquivo) preserva permissões, donos, datas e links.</p>
        </>
      ),
    },
    { id: 'barra', titulo: 'A barra no fim', conteudo: (<><p>Um caractere muda tudo:</p><Barra /></>) },
    { id: 'delete', titulo: '--delete: espelho não é backup', conteudo: (<><p>O <code>--delete</code> apaga no destino o que não existe mais na origem. Experimente:</p><Espelho /></>) },
    {
      id: 'versoes', titulo: 'Versões sem gastar o dobro',
      conteudo: (
        <>
          <p>Com <code>--link-dest</code>, cada dia vira uma pasta completa, mas os arquivos que não mudaram são hard links para os do dia anterior: ocupam espaço uma vez só.</p>
          <pre className="tela-mini">{`HOJE=$(date +%F)\nrsync -a --delete --link-dest=/mnt/backup/ultimo /srv/dados/ /mnt/backup/$HOJE/\nln -sfn /mnt/backup/$HOJE /mnt/backup/ultimo`}</pre>
          <p className="vis-nota">Ferramentas como restic e borg fazem isso e mais (criptografia, deduplicação), mas por baixo a ideia é a mesma.</p>
        </>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Pacote', 'rsync (quase sempre instalado)', 'rsync (instale com dnf install rsync)'],
    ['Precisa do rsync do outro lado', 'sim, nos dois lados', 'sim, nos dois lados'],
    ['SELinux no destino', 'não se aplica', 'arquivos restaurados podem precisar de restorecon -R'],
  ],
  investigacoes: [
    {
      titulo: 'O backup encheu o disco de uma vez',
      sintoma: 'O disco de backup de 2 TB lotou numa noite. Ontem estava com 40% de uso.',
      quem: 'Alerta do monitoramento',
      etapas: [
        {
          pergunta: 'O que cresceu?',
          opcoes: [
            { cmd: 'sudo du -sh /mnt/backup/*', saida: '412G\t/mnt/backup/dados\n1.1T\t/mnt/backup/dados/dados', nota: 'Uma pasta dados dentro de dados: alguém rodou o rsync sem a barra no fim da origem.', certa: true },
          ],
        },
        {
          pergunta: 'Qual comando rodou?',
          opcoes: [
            { cmd: 'sudo crontab -l', saida: '0 1 * * * rsync -a --delete /srv/dados /mnt/backup/dados/ >> /var/log/backup.log 2>&1', nota: 'A linha foi editada ontem e perdeu a barra em /srv/dados. Como o destino mudou, o rsync copiou tudo de novo para dados/dados.', certa: true },
          ],
        },
      ],
      causa: 'A barra no fim da origem sumiu numa edição do crontab. O rsync passou a copiar a pasta em si para dentro do destino, duplicando todo o conteúdo.',
      solucao: ['corrigir a linha: rsync -a --delete /srv/dados/ /mnt/backup/dados/', 'sudo rm -rf /mnt/backup/dados/dados', 'testar com -n antes de qualquer mudança no backup'],
    },
  ],
  cola: [
    ['rsync -av origem/ destino/', 'copiar o conteúdo (com a barra)'],
    ['rsync -avn --delete origem/ destino/', 'simular um espelho'],
    ["--exclude='cache/'", 'deixar de fora'],
    ['rsync -avz origem/ usuario@host:/caminho/', 'para outra máquina, via SSH'],
    ['--link-dest=/backup/ontem', 'versões com hard links'],
    ['rsync -av /backup/arq /tmp/ && diff …', 'testar a restauração'],
  ],
  quiz: [
    { texto: 'rsync -a /srv/site /backup/ cria o quê?', opcoes: ['/backup/index.html…', '/backup/site/…', 'Nada, falta a barra', 'Um arquivo site.tar'], certa: 1, explica: 'Sem barra na origem, a pasta em si é copiada.' },
    { texto: 'Para que serve rodar com -n antes do --delete?', opcoes: ['Acelerar', 'Ver o que seria apagado sem apagar', 'Comprimir', 'Pular arquivos grandes'], certa: 1, explica: '-n (dry run) só mostra.' },
    { texto: 'O que a regra 3-2-1 pede?', opcoes: ['3 servidores, 2 discos, 1 nuvem', '3 cópias, 2 mídias, 1 fora do lugar', '3 dias de retenção', '3 backups por dia'], certa: 1, explica: 'Fora do lugar protege de incêndio, roubo e ransomware.' },
    { texto: 'Rodar o mesmo rsync duas vezes seguidas:', opcoes: ['Copia tudo de novo', 'Na segunda, quase nada é transferido', 'Dá erro', 'Apaga o destino'], certa: 1, explica: 'Ele compara tamanho e data e só envia o que mudou.' },
  ],
}
