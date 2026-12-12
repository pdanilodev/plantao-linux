import { useState } from 'react'
import { praticaServicos } from './praticaShell'
import { casaFiltro, type EntradaLdap } from './servicos'
import type { Aula } from './tipos'

export const DIRETORIO: EntradaLdap[] = [
  { dn: 'dc=acme,dc=cloud', attrs: { objectClass: ['top', 'dcObject', 'organization'], o: 'Acme Cloud', dc: 'acme' } },
  { dn: 'ou=pessoas,dc=acme,dc=cloud', attrs: { objectClass: 'organizationalUnit', ou: 'pessoas' } },
  { dn: 'ou=grupos,dc=acme,dc=cloud', attrs: { objectClass: 'organizationalUnit', ou: 'grupos' } },
  { dn: 'uid=ana,ou=pessoas,dc=acme,dc=cloud', attrs: { objectClass: ['inetOrgPerson', 'posixAccount'], uid: 'ana', cn: 'Ana Souza', sn: 'Souza', mail: 'ana@acme.cloud', title: 'Analista financeira', uidNumber: '10001', gidNumber: '10000', homeDirectory: '/home/ana', loginShell: '/bin/bash' } },
  { dn: 'uid=bruno,ou=pessoas,dc=acme,dc=cloud', attrs: { objectClass: ['inetOrgPerson', 'posixAccount'], uid: 'bruno', cn: 'Bruno Lima', sn: 'Lima', mail: 'bruno@acme.cloud', title: 'Vendedor', uidNumber: '10002', gidNumber: '10003', homeDirectory: '/home/bruno', loginShell: '/bin/bash' } },
  { dn: 'uid=carla,ou=pessoas,dc=acme,dc=cloud', attrs: { objectClass: ['inetOrgPerson', 'posixAccount'], uid: 'carla', cn: 'Carla Dias', sn: 'Dias', mail: 'carla@acme.cloud', title: 'Desenvolvedora', uidNumber: '10003', gidNumber: '10004', homeDirectory: '/home/carla', loginShell: '/bin/bash' } },
  { dn: 'cn=financeiro,ou=grupos,dc=acme,dc=cloud', attrs: { objectClass: 'posixGroup', cn: 'financeiro', gidNumber: '10000', memberUid: 'ana' } },
  { dn: 'cn=vpn,ou=grupos,dc=acme,dc=cloud', attrs: { objectClass: 'posixGroup', cn: 'vpn', gidNumber: '10002', memberUid: ['ana', 'carla'] } },
  { dn: 'cn=vendas,ou=grupos,dc=acme,dc=cloud', attrs: { objectClass: 'posixGroup', cn: 'vendas', gidNumber: '10003', memberUid: 'bruno' } },
  { dn: 'cn=dev,ou=grupos,dc=acme,dc=cloud', attrs: { objectClass: 'posixGroup', cn: 'dev', gidNumber: '10004', memberUid: 'carla' } },
]

// ---------- a árvore ----------

function Arvore() {
  const [sel, setSel] = useState('uid=ana,ou=pessoas,dc=acme,dc=cloud')
  const e = DIRETORIO.find((x) => x.dn === sel)!
  const filhos = (dn: string) => DIRETORIO.filter((x) => x.dn.endsWith(',' + dn) && x.dn.split(',').length === dn.split(',').length + 1)
  const no = (x: EntradaLdap, prof: number): JSX.Element => (
    <li key={x.dn}>
      <button className={`ar-no ${sel === x.dn ? 'ativo' : ''} ${sel.endsWith(x.dn) ? 'caminho' : ''}`} style={{ marginLeft: prof * 18 }} onClick={() => setSel(x.dn)}>{x.dn.split(',')[0]}</button>
      {filhos(x.dn).length > 0 && <ul>{filhos(x.dn).map((f) => no(f, prof + 1))}</ul>}
    </li>
  )
  const partes = sel.split(',')
  return (
    <div className="vis arvore-ldap">
      <ul className="ar-lista">{no(DIRETORIO[0], 0)}</ul>
      <div className="ar-lado">
        <div className="ar-dn">{partes.map((p, i) => <span key={i} className={i === 0 ? 'rdn' : ''}>{p}{i < partes.length - 1 ? ',' : ''}</span>)}</div>
        <p className="vis-nota">O <b>DN</b> é o endereço completo, lido de baixo para cima na árvore: a primeira parte (o RDN) é o nome dentro da pasta, o resto é o caminho até a raiz.</p>
        <pre className="tela-mini">{Object.entries(e.attrs).flatMap(([k, v]) => ([] as string[]).concat(v).map((x) => `${k}: ${x}`)).join('\n')}</pre>
      </div>
    </div>
  )
}

// ---------- filtros ----------

const FILTROS = ['(uid=ana)', '(objectClass=posixGroup)', '(memberUid=ana)', '(&(objectClass=inetOrgPerson)(mail=*@acme.cloud))', '(|(cn=vpn)(cn=dev))', '(&(objectClass=posixAccount)(!(uid=bruno)))', '(cn=B*)']

function Filtros() {
  const [f, setF] = useState(FILTROS[2])
  const achou = DIRETORIO.filter((e) => casaFiltro(f, e))
  return (
    <div className="vis filtros-ldap">
      <div className="cam-exemplos">{FILTROS.map((x) => <button key={x} className={f === x ? 'ativo' : ''} onClick={() => setF(x)}><code>{x}</code></button>)}</div>
      <input className="ec-entrada fl-entrada" value={f} onChange={(e) => setF(e.target.value)} spellCheck={false} aria-label="Filtro LDAP" />
      <ul className="fl-res">{DIRETORIO.slice(3).map((e) => <li key={e.dn} className={achou.includes(e) ? 'casa' : ''}>{e.dn.split(',')[0]}<small>{e.dn.split(',').slice(1, 2).join('')}</small></li>)}</ul>
      <p className="vis-nota">O filtro fica entre parênteses. <code>&amp;</code> é E, <code>|</code> é OU, <code>!</code> é NÃO, sempre antes das condições. <code>*</code> casa qualquer coisa.</p>
    </div>
  )
}

// ---------- terminal ----------

const pratica = praticaServicos({
  abertura: 'A Ana, do financeiro, não consegue entrar no app-03 (Rocky) com o usuário da empresa. O servidor usa o LDAP (ldap.acme.cloud) por meio do SSSD. Ontem alguém "arrumou" a configuração.',
  host: 'app-03',
  familia: 'rocky',
  resolv: ['nameserver 10.0.2.3'],
  mundo: { '10.0.2.3': { nome: 'dns-interno', dns: true, ms: 0.5, portas: [53] }, '10.0.2.40': { nome: 'ldap.acme.cloud', ms: 0.6, portas: [389, 636] } },
  zonas: { 'ldap.acme.cloud': { A: ['10.0.2.40'] } },
  ldap: { uri: 'ldap://ldap.acme.cloud', base: 'dc=acme,dc=cloud', entradas: DIRETORIO },
  arquivos: {
    '/etc/sssd/sssd.conf': { c: '[sssd]\nservices = nss, pam\ndomains = acme\n\n[domain/acme]\nid_provider = ldap\nauth_provider = ldap\nldap_uri = ldap://ldap.acme.cloud\nldap_search_base = dc=acme,dc=cloud\nldap_id_use_start_tls = true\ncache_credentials = true\n', perm: '-rw-r--r--' },
  },
  tarefas: [
    { texto: 'O sistema conhece a Ana?', comando: 'getent passwd ana', combina: /^getent\s+passwd\s+ana/ },
    { texto: 'Pergunte direto ao LDAP', comando: "ldapsearch -x -H ldap://ldap.acme.cloud -b dc=acme,dc=cloud '(uid=ana)'", combina: /^ldapsearch\s+.*-x.*\(uid=ana\)/ },
    { texto: 'De quais grupos ela é?', comando: "ldapsearch -x -LLL -H ldap://ldap.acme.cloud -b ou=grupos,dc=acme,dc=cloud '(memberUid=ana)' cn", combina: /^ldapsearch\s+.*\(memberUid=ana\)/ },
    { texto: 'E o SSSD, que faz a ponte?', comando: 'systemctl status sssd', combina: /^(sudo\s+)?systemctl\s+status\s+sssd/ },
    { texto: 'Tente subir o SSSD', comando: 'sudo systemctl start sssd', combina: /^sudo\s+systemctl\s+(start|restart)\s+sssd/ },
    { texto: 'Leia o motivo', comando: 'sudo journalctl -u sssd', combina: /^sudo\s+(journalctl\s+.*-u\s+sssd|sssctl\s+config-check)/ },
    { texto: 'Confira a permissão do arquivo', comando: 'ls -l /etc/sssd/sssd.conf', combina: /^(sudo\s+)?ls\s+-\w*l\w*\s+\/etc\/sssd\/sssd\.conf/ },
    { texto: 'Deixe só o root ler', comando: 'sudo chmod 600 /etc/sssd/sssd.conf', combina: /^sudo\s+chmod\s+(600|0600|u=rw,go=)\s+\/etc\/sssd\/sssd\.conf/ },
    { texto: 'Suba o SSSD', comando: 'sudo systemctl start sssd', combina: /^sudo\s+systemctl\s+(start|restart)\s+sssd/ },
    { texto: 'E agora?', comando: 'id ana', combina: /^(id|getent\s+passwd)\s+ana/ },
  ],
})

export const aulaLdap: Aula = {
  id: 'ldap',
  numero: 5,
  titulo: 'LDAP',
  resumo: 'Um cadastro só de pessoas e grupos para todas as máquinas, e como o Linux conversa com ele.',
  aprende: ['diretório, DN e a árvore', 'filtros e ldapsearch', 'OpenLDAP e Active Directory', 'login das máquinas pelo LDAP (SSSD)'],
  minutos: 12,
  icone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="5" r="2" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" /><path d="M12 7v4M6 16v-3h12v3" /></svg>
  ),
  antes: ['usuarios', 'dns'],
  secoes: [
    {
      id: 'porque', titulo: 'Por que um diretório',
      conteudo: (
        <p>Com 50 servidores, criar a Ana em cada /etc/passwd não escala, e esquecer de removê-la de um deles quando ela sair da empresa é um buraco de segurança. Um <b>diretório LDAP</b> guarda pessoas e grupos num lugar só, e todas as máquinas perguntam a ele. O Active Directory, da Microsoft, é um LDAP com Kerberos e outras coisas; o OpenLDAP e o FreeIPA são as opções livres.</p>
      ),
    },
    { id: 'arvore', titulo: 'A árvore e o DN', conteudo: (<><p>Os dados ficam numa árvore, como pastas. Clique nas entradas:</p><Arvore /></>) },
    { id: 'filtros', titulo: 'Filtros de busca', conteudo: (<><p>O <code>ldapsearch</code> e os sistemas que usam LDAP buscam com filtros. Teste alguns, ou escreva o seu:</p><Filtros /></>) },
    {
      id: 'sssd', titulo: 'SSSD: a ponte para o login',
      conteudo: (
        <table className="tabela-cmd vis">
          <tbody>
            <tr><td><code>/etc/sssd/sssd.conf</code></td><td>onde está o LDAP, a base de busca, TLS; precisa ser root:root 0600</td></tr>
            <tr><td><code>/etc/nsswitch.conf</code></td><td><code>passwd: files sss</code>: primeiro os arquivos locais, depois o SSSD</td></tr>
            <tr><td><code>getent passwd ana</code> · <code>id ana</code></td><td>o sistema enxerga o usuário do LDAP?</td></tr>
            <tr><td><code>sudo sss_cache -E</code></td><td>limpar o cache (mudança no LDAP que ainda não apareceu)</td></tr>
            <tr><td><code>realm join</code></td><td>entrar num domínio Active Directory, configurando o SSSD sozinho</td></tr>
          </tbody>
        </table>
      ),
    },
  ],
  pratica,
  diferencas: [
    ['Cliente', 'sssd, sssd-ldap, ldap-utils', 'sssd, openldap-clients'],
    ['Configurar o login', 'pam-auth-update', 'authselect select sssd with-mkhomedir'],
    ['Servidor', 'slapd (OpenLDAP)', 'FreeIPA ou 389 Directory Server'],
    ['Criar o home no primeiro login', 'pam_mkhomedir (pam-auth-update)', 'authselect … with-mkhomedir + oddjobd'],
  ],
  investigacoes: [
    {
      titulo: 'A Carla entrou no grupo dev, mas o servidor não sabe',
      sintoma: 'Adicionei a Carla ao grupo dev no LDAP há uma hora. No dev-01, ela ainda não tem acesso à pasta do grupo.',
      quem: 'Marcos, TI',
      etapas: [
        {
          pergunta: 'O LDAP já tem a mudança?',
          opcoes: [
            { cmd: "ldapsearch -x -LLL -b ou=grupos,dc=acme,dc=cloud '(cn=dev)' memberUid", saida: 'dn: cn=dev,ou=grupos,dc=acme,dc=cloud\nmemberUid: carla', nota: 'No diretório, ela já está no grupo.', certa: true },
          ],
        },
        {
          pergunta: 'E o servidor?',
          opcoes: [
            { cmd: 'id carla', saida: 'uid=10003(carla) gid=10004(dev) groups=10004(dev)', nota: 'Hmm: o gid primário é dev, mas a lista de grupos veio do cache, de antes da mudança. O SSSD guarda as respostas por um tempo.', certa: true },
          ],
        },
        {
          pergunta: 'Forçando a atualização',
          opcoes: [
            { cmd: 'sudo sss_cache -E && id carla', saida: 'uid=10003(carla) gid=10004(dev) groups=10004(dev),10002(vpn)', nota: 'Com o cache limpo, a informação nova chega. E a Carla precisa sair e entrar de novo: os grupos de uma sessão são definidos no login.', certa: true },
          ],
        },
      ],
      causa: 'O SSSD guarda em cache as respostas do LDAP. A mudança só aparece quando o cache expira ou é limpo, e só vale numa sessão nova.',
      solucao: ['sudo sss_cache -E', 'a pessoa sai e entra de novo'],
    },
  ],
  cola: [
    ["ldapsearch -x -H ldap://srv -b dc=x,dc=y '(uid=ana)'", 'buscar uma pessoa'],
    ["ldapsearch -x -LLL … '(memberUid=ana)' cn", 'grupos de alguém, só o nome'],
    ['getent passwd ana  ·  id ana', 'o sistema enxerga?'],
    ['sudo systemctl status sssd  ·  sudo journalctl -u sssd', 'a ponte está de pé?'],
    ['sudo sss_cache -E', 'limpar o cache'],
    ['sudo sssctl domain-status acme', 'online ou offline'],
  ],
  quiz: [
    { texto: 'No DN uid=ana,ou=pessoas,dc=acme,dc=cloud, o que é "uid=ana"?', opcoes: ['A raiz', 'O RDN: o nome da entrada dentro de ou=pessoas', 'Um grupo', 'A senha'], certa: 1, explica: 'O DN é lido da folha para a raiz.' },
    { texto: 'Para que o -x no ldapsearch?', opcoes: ['Saída em XML', 'Autenticação simples, em vez de SASL/Kerberos', 'Apagar', 'Modo seguro'], certa: 1, explica: 'Sem ele, o ldapsearch tenta GSSAPI e falha sem um ticket Kerberos.' },
    { texto: 'O ldapsearch acha a pessoa, mas getent passwd não. Onde olhar?', opcoes: ['No LDAP', 'No SSSD e no nsswitch.conf', 'No DNS', 'No firewall do LDAP'], certa: 1, explica: 'O diretório responde; o problema é a ponte local.' },
    { texto: 'O que o filtro (&(objectClass=posixAccount)(!(uid=bruno))) busca?', opcoes: ['Só o Bruno', 'Todas as contas, menos o Bruno', 'Grupos', 'Nada'], certa: 1, explica: '& é E; ! é NÃO.' },
  ],
}
