<div align="center">

<img src="docs/marca/plantao-marca.svg" width="72" height="72" alt="">

# plantão.linux

**Aprenda Linux do jeito que ele é usado: de plantão.**

Uma trilha do zero ao servidor de produção, com aulas visuais e um terminal em cada uma.<br>
Depois, um plantão: chamados chegando numa empresa fictícia, e você resolvendo no terminal.

[![Site](https://img.shields.io/badge/site-plantao--linux.vercel.app-FF6B1A?style=flat-square)](https://plantao-linux.vercel.app)
[![CI](https://img.shields.io/github/actions/workflow/status/pdanilodev/plantao-linux/ci.yml?branch=main&style=flat-square&label=testes)](https://github.com/pdanilodev/plantao-linux/actions/workflows/ci.yml)
[![Aulas](https://img.shields.io/badge/aulas-52%20de%2052-5FC48A?style=flat-square)](ROADMAP.md)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-7DA3C8?style=flat-square)](LICENSE)
[![Contribuições](https://img.shields.io/badge/contribui%C3%A7%C3%B5es-bem--vindas-F2C14E?style=flat-square)](CONTRIBUTING.md)

**[Abrir o site](https://plantao-linux.vercel.app)** · [Trilha](https://plantao-linux.vercel.app/#/aprender) · [Plantão](https://plantao-linux.vercel.app/#/plantao) · [Roteiro](ROADMAP.md) · [Como contribuir](CONTRIBUTING.md)

<br>

<img src="docs/img/inicio.png" alt="Página inicial do plantão.linux: a escala de plantão com o pinguim plantonista" width="100%">

</div>

<br>

## Por que existe

A maior parte do material de Linux ensina comandos soltos. No trabalho, ninguém pede "rode o `chmod`": chega um chamado dizendo que a imagem nova do site dá 403, que o backup gerou um log vazio ou que o disco encheu de madrugada. O **plantão.linux** ensina a partir desses problemas.

- **Gratuito e aberto.** Sem cadastro, sem anúncio, licença MIT.
- **Em português**, escrito para quem está começando e para quem já está de plantão.
- **Tudo no navegador.** O terminal de cada aula responde como um Linux de verdade, sem nada para instalar e sem risco de quebrar a sua máquina.
- **Debian e Rocky lado a lado.** Toda aula mostra o que muda entre as duas famílias que você mais vai encontrar.

## Três formas de usar

<table>
<tr>
<td width="50%" valign="top">

### 1 · Aprender: a trilha

52 aulas em 9 módulos, numa ordem em que cada aula prepara a próxima. Cada uma tem visuais que você mexe, um caso real para diagnosticar, um terminal de prática e um teste rápido.

<img src="docs/img/trilha.png" alt="A trilha, com o progresso por módulo e a próxima aula em destaque">

</td>
<td width="50%" valign="top">

### 2 · Resolver: os chamados

Você é a pessoa de TI da Acme Cloud. Os chamados aparecem no mapa da empresa, você entra no servidor, resolve no terminal e o sistema confere se ficou certo. Um raio-X desenha o que cada comando muda por dentro.

<img src="docs/img/plantao.png" alt="O plantão: mapa da empresa, fila de chamados e raio-X">

</td>
</tr>
</table>

### 3 · Construir: meu servidor

Uma máquina on-premise só sua: 8 GB, 4 núcleos, Debian ou Rocky, você escolhe. O desafio é pôr a Acme Shop no ar com Kubernetes (k3s): instalar o cluster, subir o banco com disco persistente, a API e o site, e publicar com um Ingress. Os erros são de verdade: o Secret que falta, a API em CrashLoopBackOff por procurar o banco pelo nome errado, pods em Pending quando a memória acaba.

Você vê o cluster rodando, abre um terminal no servidor ou dentro de qualquer pod (o `psql` do banco funciona), e abre a loja num navegador: ela mostra os produtos que estão no banco, e o rodapé diz qual pod atendeu.

<table>
<tr>
<td width="50%"><img src="docs/img/servidor-cluster.png" alt="O cluster: node, Ingress, os Services e os pods do front, do back e do banco"></td>
<td width="50%"><img src="docs/img/servidor-loja.png" alt="A Acme Shop aberta no navegador, servida pelos pods do cluster"></td>
</tr>
</table>

## Como é uma aula

Todas as aulas seguem o mesmo roteiro, testado para quem aprende melhor fazendo.

<table>
<tr>
<td width="50%" valign="top">

**Entenda vendo.** Cada conceito tem um visual interativo: um pipeline mostrando os dados entre cada comando, uma calculadora de permissões, a RAM enchendo até o OOM killer agir.

<img src="docs/img/aula-pipeline.png" alt="Montador de pipeline mostrando a saída depois de cada comando">

</td>
<td width="50%" valign="top">

**Veja como quebra.** Um problema real em miniatura: você escolhe o próximo comando, vê a saída e chega à causa, como no trabalho.

<img src="docs/img/aula-como-quebra.png" alt="Diagnóstico guiado de um serviço que não voltou depois do reboot">

</td>
</tr>
<tr>
<td width="50%" valign="top">

**Pratique no terminal.** Um shell simulado com pipes, redirecionamentos, Tab, usuários, permissões, sudo, processos, pacotes, systemd e journal. As tarefas se marcam sozinhas quando você acerta.

<img src="docs/img/aula-terminal.png" alt="Terminal de prática consertando um nginx que não sobe">

</td>
<td width="50%" valign="top">

**Fixe e leve junto.** Teste rápido no fim de cada aula, revisão por módulo com perguntas misturadas e uma apostila em PDF de cada módulo, com cola de comandos e gabarito.

<img src="docs/img/apostila.png" alt="Apostila do módulo 2 pronta para imprimir ou salvar em PDF">

</td>
</tr>
</table>

## O que você vai aprender

| | Módulo | Aulas | Assuntos | Estado |
| :-: | --- | :-: | --- | :-: |
| 1 | **Primeiros passos** | 4 | distribuições, instalação, SSH, a árvore de diretórios | ✅ |
| 2 | **O terminal** | 8 | navegar, arquivos, vim, man, pipes, grep/sed/awk, find, tar | ✅ |
| 3 | **Usuários e permissões** | 4 | contas e grupos, sudo, chmod e ACL, links e inodes | ✅ |
| 4 | **O sistema rodando** | 6 | processos, memória, pacotes, systemd, logs, desempenho | ✅ |
| 5 | **Por dentro da máquina** | 3 | boot, hardware e módulos, parâmetros do kernel | ✅ |
| 6 | **Armazenamento** | 6 | partições, montagem, LVM, expandir disco, disco cheio, RAID | ✅ |
| 7 | **Redes** | 7 | IP e rotas, configurar rede, DNS, DHCP, NTP, SSH a fundo, firewall | ✅ |
| 8 | **Automação e segurança** | 5 | shell script, cron e timers, backup com rsync, segurança, tmux | ✅ |
| 9 | **Serviços** | 9 | nginx, NFS, Samba, e-mail, LDAP, logs centralizados, Squid, FTP, containers | ✅ |

O plano detalhado de cada aula está no [roteiro](ROADMAP.md).

## Feito para estudar em qualquer lugar

<table>
<tr>
<td width="62%" valign="top">

- **Progresso salvo no navegador**, sem conta. Um código de progresso leva tudo para outro computador.
- **Apostila em PDF** de cada módulo, para imprimir ou ler no celular.
- **Revisão por módulo**, que aponta exatamente quais aulas vale rever.
- **Funciona no celular**, com a mesma trilha e os mesmos visuais.

<img src="docs/img/revisao.png" alt="Revisão do módulo 2 com perguntas de todas as aulas">

</td>
<td width="38%" valign="top" align="center">

<img src="docs/img/celular-aula.png" alt="Aula de permissões no celular" width="300">

</td>
</tr>
</table>

## Rodar no seu computador

Precisa de Node.js 20 ou mais novo.

```bash
git clone https://github.com/pdanilodev/plantao-linux.git
cd plantao-linux/app
npm install
npm run dev        # abre em http://localhost:5173
```

| Comando (dentro de `app/`) | O que faz |
| --- | --- |
| `npm test` | Testes: o shell simulado, as tarefas de cada aula, a lógica do plantão e o progresso |
| `npm run validar-chamados` | Confere o formato de todos os chamados |
| `npm run build` | Gera o site estático em `app/dist` |

## Como funciona por dentro

O site é estático: **React, TypeScript e Vite**, com **xterm.js** no plantão. Não há servidor nem banco de dados.

O coração das aulas é um **shell simulado em TypeScript**, montado em camadas que cada módulo estende:

| Camada | Arquivo | O que simula |
| --- | --- | --- |
| `ShellAula` | [`shell.ts`](app/src/fundamentos/shell.ts) | sistema de arquivos em memória, pipes, redirecionamentos, variáveis, curingas, Tab e cerca de 60 comandos |
| `ShellContas` | [`contas.ts`](app/src/fundamentos/contas.ts) | usuários, grupos, sudo com sudoers e registro em log, chmod, chown, umask, bits especiais, ACL |
| `ShellSistema` | [`sistema.ts`](app/src/fundamentos/sistema.ts) | processos e sinais, memória e OOM, apt e dnf, serviços do systemd, journal, load e iowait |

Cada aula fica num arquivo em [`app/src/fundamentos/`](app/src/fundamentos), com o texto, os visuais, o terminal de prática, o caso de "como quebra", a cola e o teste. Os chamados do plantão ficam em [`chamados/`](chamados), em YAML com scripts de shell, e são lidos durante o build.

```
plantao-linux/
├── app/
│   └── src/
│       ├── fundamentos/   # a trilha: currículo, aulas, shells simulados e componentes interativos
│       ├── paginas/       # página inicial
│       ├── componentes/   # o plantão: mapa, fila, painel, terminal, raio-X
│       ├── motor/         # motores de terminal do plantão (demonstração e v86)
│       ├── progresso/     # salvar, exportar e código de progresso
│       └── dados/         # tipos e leitura dos chamados
├── chamados/              # o conteúdo do plantão, por capítulo
├── docs/                  # documentação, design e imagens deste README
└── imagens/               # receitas das máquinas do v86 (próxima fase)
```

## Contribuindo

O projeto cresce com quem usa. Algumas formas de ajudar, da mais simples à mais trabalhosa:

1. **Achou um erro?** [Abra uma issue](https://github.com/pdanilodev/plantao-linux/issues/new?template=erro-na-aula.yml) com o nome da aula e o trecho. Correção de texto também vale.
2. **Viveu um problema real no trabalho?** [Conte como foi](https://github.com/pdanilodev/plantao-linux/issues/new?template=caso-real.yml): ele pode virar um caso de "como quebra" ou um chamado do plantão.
3. **Quer escrever uma aula ou um chamado?** O [guia de contribuição](CONTRIBUTING.md) explica o padrão e como testar.
4. **Gostou?** Uma ⭐ no repositório ajuda o projeto a chegar em mais gente.

## Quem faz

<table>
<tr>
<td width="96"><a href="https://github.com/pdanilodev"><img src="https://github.com/pdanilodev.png?size=160" width="80" alt="Pablo Danilo"></a></td>
<td>

**Pablo Danilo** · [@pdanilodev](https://github.com/pdanilodev)<br>
Engenheiro DevOps. Gosto de criar projetos que ajudem a comunidade, e o plantão.linux é um deles.

</td>
</tr>
</table>

## Licença

Código sob a licença [MIT](LICENSE). As fontes Geist usam a SIL Open Font License. O pinguim plantonista é um mascote original do projeto.
