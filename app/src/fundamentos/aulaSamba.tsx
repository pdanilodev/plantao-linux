import { useState } from 'react'
import { praticaServicos } from './praticaShell'
import type { Aula } from './tipos'

// ---------- duas camadas: Samba e Unix ----------

function DuasCamadas() {
  const [validos, setValidos] = useState(true)
  const [somenteLeitura, setSomenteLeitura] = useState(false)
  const [unixW, setUnixW] = useState(false)
  const entra = validos
  const grava = entra && !somenteLeitura && unixW
  const motivo = !entra ? 'O Samba barrou na porta: ana não está em valid users. Erro: NT_STATUS_ACCESS_DENIED ao conectar.' : somenteLeitura ? 'O compartilhamento está como read only: o Samba recusa a gravação antes de olhar a pasta.' : !unixW ? 'O Samba deixou passar, mas a pasta no Linux é root:root 755. Quem grava de verdade é o processo rodando como ana, e ela não tem permissão.' : 'As duas camadas permitem: o arquivo é gravado com dono ana.'
  return (
    <div className="vis duas-camadas">
      <div className="dc-camadas">
        <div className={entra ? 'ok' : 'nao'}>
          <small>camada 1 · smb.conf</small>
          <label><input type="checkbox" checked={validos} onChange={(e) => setValidos(e.target.checked)} /> <code>valid users = @financeiro</code> (ana está no grupo)</label>
          <label><input type="checkbox" checked={somenteLeitura} onChange={(e) => setSomenteLeitura(e.target.checked)} /> <code>read only = yes</code></label>
        </div>
        <div className={!entra || somenteLeitura ? 'off' : unixW ? 'ok' : 'nao'}>
          <small>camada 2 · permissões Unix da pasta</small>
          <label><input type="checkbox" checked={unixW} onChange={(e) => setUnixW(e.target.checked)} /> <code>chgrp financeiro + chmod 2770</code></label>
          <code className="dc-ls">{unixW ? 'drwxrws--- root financeiro /srv/samba/financeiro' : 'drwxr-xr-x root root      /srv/samba/financeiro'}</code>
        </div>
      </div>
      <p className={`lab-evento ${grava ? '' : 'ruim'}`}><b>ana grava planilha.xlsx: {grava ? 'sim' : 'não'}.</b> {motivo}</p>
      <p className="vis-nota">O <code>2</code> no 2770 é o setgid: arquivos criados ali herdam o grupo financeiro, e o resto da equipe consegue abrir o que a ana salvou.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaServicos({
  abertura: 'O financeiro quer uma pasta na rede para as planilhas, acessível pelos computadores Windows. O servidor é o arq-02 (Debian), com Samba instalado. A Ana (grupo financeiro) vai testar.',
  host: 'arq-02',
  samba: {},
  grupos: { financeiro: 1050, vendas: 1051 },
  usuarios: { ana: { uid: 1001, grupos: ['financeiro'], nome: 'Ana Souza' }, bruno: { uid: 1002, grupos: ['vendas'], nome: 'Bruno Lima' } },
  arquivos: {
    '/srv/samba/financeiro/': { dono: 'root', perm: 'drwxr-xr-x' },
    '/home/marina/planilha.xlsx': 'PK\u0003\u0004 (planilha de custos de dezembro)\n',
  },
  tarefas: [
    { texto: 'Leia a configuração atual', comando: 'cat /etc/samba/smb.conf', combina: /^(cat|less|grep\s+.*)\s*\/etc\/samba\/smb\.conf/ },
    { texto: 'Acrescente o compartilhamento financeiro', comando: "printf '\\n[financeiro]\\n   comment = Planilhas do financeiro\\n   path = /srv/samba/financeiro\\n   valid users = @financeiro\\n   read only = no\\n' | sudo tee -a /etc/samba/smb.conf", combina: /\[financeiro\].*tee\s+-a\s+\/etc\/samba\/smb\.conf/ },
    { texto: 'Valide a configuração', comando: 'testparm -s', combina: /^testparm/ },
    { texto: 'Dê à Ana uma senha do Samba (ela é separada da senha do Linux)', comando: 'sudo smbpasswd -a ana', combina: /^sudo\s+smbpasswd\s+-a\s+ana/ },
    { texto: 'Reinicie o Samba', comando: 'sudo systemctl restart smbd', combina: /^sudo\s+systemctl\s+(restart|reload)\s+smbd/ },
    { texto: 'Liste os compartilhamentos como a Ana', comando: 'smbclient -L //localhost -U ana%Fin@2026', combina: /^smbclient\s+-L\s+\/\/localhost\s+-U\s+ana/ },
    { texto: 'Tente enviar a planilha como a Ana', comando: "smbclient //localhost/financeiro -U ana%Fin@2026 -c 'put planilha.xlsx'", combina: /^smbclient\s+\/\/localhost\/financeiro\s+.*put\s+planilha/ },
    { texto: 'Dê a pasta ao grupo financeiro, com setgid', comando: 'sudo chgrp financeiro /srv/samba/financeiro && sudo chmod 2770 /srv/samba/financeiro', combina: /chgrp\s+financeiro\s+\/srv\/samba\/financeiro.*chmod\s+2770|chown\s+:?root:financeiro.*chmod\s+2770/ },
    { texto: 'Envie de novo', comando: "smbclient //localhost/financeiro -U ana%Fin@2026 -c 'put planilha.xlsx; ls'", combina: /^smbclient\s+\/\/localhost\/financeiro\s+.*put\s+planilha/ },
    { texto: 'Confira dono e grupo do arquivo no Linux', comando: 'sudo ls -l /srv/samba/financeiro', combina: /^sudo\s+ls\s+-\w*l\w*\s+\/srv\/samba\/financeiro/ },
  ],
})

export const aulaSamba: Aula = {
  id: 'samba',
  numero: 3,
  titulo: 'Samba',
  resumo: 'Pastas do Linux aparecendo como unidade de rede no Windows.',
  aprende: ['o que é SMB', 'smb.conf e testparm', 'usuários do Samba', 'as duas camadas de permissão', 'acessar do Windows e do Linux'],
  minutos: 11,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4M7 9h4M7 12h7" /></svg>
  ),
  antes: ['permissoes', 'usuarios'],
  secoes: [
    {
      id: 'smb', titulo: 'SMB, CIFS e Samba',
      conteudo: (
        <>
          <p><b>SMB</b> é o protocolo de compartilhamento de arquivos do Windows (porta 445). O <b>Samba</b> é a implementação dele para Linux: com ele, um servidor Linux vira um "servidor de arquivos do Windows", e o usuário só mapeia <code>\\arq-02\financeiro</code> como unidade de rede. NFS é a escolha entre máquinas Linux; Samba, quando há Windows ou Mac na história.</p>
          <table className="tabela-cmd vis">
            <tbody>
              <tr><td><code>[global]</code></td><td>opções do servidor: grupo de trabalho, logs, segurança</td></tr>
              <tr><td><code>[financeiro]</code></td><td>um compartilhamento: o nome que aparece na rede</td></tr>
              <tr><td><code>path</code> · <code>valid users</code> · <code>read only</code></td><td>onde fica, quem entra (@grupo), se grava</td></tr>
              <tr><td><code>testparm</code></td><td>valida o smb.conf e mostra o que o Samba entendeu</td></tr>
              <tr><td><code>smbpasswd -a usuario</code></td><td>senha do Samba, separada da do Linux; o usuário precisa existir no sistema</td></tr>
            </tbody>
          </table>
        </>
      ),
    },
    { id: 'camadas', titulo: 'Duas camadas de permissão', conteudo: (<><p>Para gravar, o Samba precisa deixar <b>e</b> o Linux precisa deixar. Mexa nas duas:</p><DuasCamadas /></>) },
    {
      id: 'clientes', titulo: 'Do outro lado',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td>Windows</td><td>Explorador → <code>\\arq-02\financeiro</code>, ou <code>net use F: \\arq-02\financeiro</code></td></tr>
            <tr><td>Mac</td><td>Finder → Ir → Conectar ao servidor → <code>smb://arq-02/financeiro</code></td></tr>
            <tr><td>Linux, rápido</td><td><code>smbclient //arq-02/financeiro -U ana</code></td></tr>
            <tr><td>Linux, montado</td><td><code>sudo mount -t cifs //arq-02/financeiro /mnt/fin -o username=ana,uid=$(id -u)</code> (pacote cifs-utils)</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Pacote e serviço', 'samba · smbd', 'samba · smb'],
    ['Firewall', 'ufw allow samba', 'firewall-cmd --permanent --add-service=samba'],
    ['SELinux na pasta compartilhada', 'não se aplica', "semanage fcontext -a -t samba_share_t '/srv/samba(/.*)?' + restorecon -R"],
    ['Logs', '/var/log/samba/log.<cliente>', '/var/log/samba/log.<cliente>'],
  ],
  investigacoes: [
    {
      titulo: 'Só um usuário não consegue entrar',
      sintoma: 'O Bruno, das vendas, não acessa a pasta \\\\arq-02\\vendas desde que trocou a senha do computador. Os colegas entram normalmente.',
      quem: 'Bruno, vendas',
      etapas: [
        {
          pergunta: 'O que o Samba registrou?',
          opcoes: [
            { cmd: 'sudo tail -2 /var/log/samba/log.nb-bruno', saida: '  check_ntlm_password:  Authentication for user [bruno] -> [bruno] FAILED with error NT_STATUS_WRONG_PASSWORD', nota: 'Senha errada, do ponto de vista do Samba.', certa: true },
          ],
        },
        {
          pergunta: 'Qual senha o Samba conhece?',
          opcoes: [
            { cmd: 'sudo pdbedit -v bruno | grep "Password last set"', saida: 'Password last set:    Mon, 03 Mar 2025 10:12:44 -03', nota: 'A senha do Samba é de março. O Bruno trocou a do Linux (passwd), que é outra base.', certa: true },
          ],
        },
      ],
      causa: 'O Samba guarda as próprias senhas (tdbsam). A troca feita com passwd não alterou a senha do Samba.',
      solucao: ['sudo smbpasswd bruno   # define a nova senha no Samba', 'ou integrar ao Active Directory / LDAP para uma senha só'],
    },
  ],
  cola: [
    ['testparm -s', 'validar o smb.conf'],
    ['sudo smbpasswd -a usuario', 'dar acesso ao Samba'],
    ['sudo pdbedit -L', 'usuários do Samba'],
    ['smbclient -L //servidor -U usuario', 'listar compartilhamentos'],
    ["smbclient //servidor/pasta -U usuario -c 'ls'", 'testar o acesso'],
    ['sudo chgrp grupo pasta && sudo chmod 2770 pasta', 'pasta de grupo, com setgid'],
    ['sudo smbstatus', 'quem está conectado agora'],
  ],
  quiz: [
    { texto: 'A senha usada pelo Samba é a mesma do Linux?', opcoes: ['Sim, sempre', 'Não: é definida com smbpasswd', 'Só para o root', 'Só no Rocky'], certa: 1, explica: 'A não ser que esteja integrado a um AD/LDAP.' },
    { texto: 'valid users permite a Ana, mas o put dá ACCESS_DENIED. Onde olhar?', opcoes: ['No firewall', 'Nas permissões Unix da pasta e no read only', 'No DNS', 'Na senha'], certa: 1, explica: 'A conexão passou; a gravação foi barrada pela pasta ou pelo read only.' },
    { texto: 'Para que o setgid (o 2 em 2770) numa pasta de equipe?', opcoes: ['Executar como root', 'Arquivos novos herdam o grupo da pasta', 'Impedir apagar', 'Esconder a pasta'], certa: 1, explica: 'Assim todos do grupo acessam o que os colegas criaram.' },
    { texto: 'Qual porta o SMB usa?', opcoes: ['21', '445', '2049', '3128'], certa: 1, explica: '2049 é NFS, 21 é FTP, 3128 é Squid.' },
  ],
}
