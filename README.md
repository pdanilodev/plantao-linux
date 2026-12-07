<div align="center">

# `>_` plantão.linux

**Aprenda Linux do básico ao avançado trabalhando de plantão.**
Chamados reais, num Linux real, com um raio-X do que cada comando faz por dentro.

![Mesa do plantonista](docs/design/mesa-do-plantonista.png)

`status: ideação` · `licença: MIT` · `feito em português 🇧🇷`

</div>

---

## O que é

O **plantão.linux** é um simulador aberto e gratuito. Você vira sysadmin de uma empresa fictícia e os chamados chegam numa fila, como acontece no trabalho de verdade:

- "O usuário joao não consegue entrar por SSH"
- "/var/log enchendo no servidor web"
- "Aumentaram o disco, mas o df não mudou"
- "O servidor está lento e ninguém sabe por quê"

Cada chamado abre uma máquina Linux de verdade, numa distro diferente. Você resolve no terminal, e um verificador automático confere no próprio sistema se ficou certo.

Não tem videoaula, não tem múltipla escolha e não tem terminal falso.

## Por que é diferente

| O que existe hoje | O que o plantão.linux faz |
|---|---|
| Cursos e vídeos: você assiste | Você **pratica** num sistema real desde o primeiro minuto |
| Desafios soltos, sem contexto | Uma **história**: a empresa cresce e os problemas evoluem |
| Quase sempre uma única distro | **Várias distros** de propósito (Rocky, Debian, Ubuntu, Alpine, Arch) |
| Terminal como caixa-preta | Um **raio-X** que desenha ao vivo o efeito de cada comando |
| Conteúdo quase todo em inglês | **Português primeiro** |
| Dependem de um serviço online | **Gratuito e offline**: o Linux roda no próprio navegador |

## A mesa do plantonista

| # | Parte | Para que serve |
|---|---|---|
| 1 | **Fila de chamados** | Tickets com prioridade e prazo (SLA). A dificuldade acompanha o seu nível. |
| 2 | **Chat com o usuário** | Personagens que respondem e às vezes informam errado. Treina investigação e comunicação. |
| 3 | **Chamado e SLA** | Contexto do servidor e um prazo que pressiona. Se você demorar, o incidente piora. |
| 4 | **Terminal real** | Linux emulado no navegador (v86, WebVM), uma aba por máquina. |
| 5 | **Verificação automática** | Critérios checados no sistema. Qualquer caminho correto vale. |
| 6 | **Raio-X** | Camadas de disco, árvore de processos, rede e permissões mudando conforme você digita. |
| 7 | **Monitoramento** | Gráficos que reagem ao que você faz: o disco enche, o iowait dispara. |
| + | **Mentor** | Dicas em camadas (empurrão → conceito → comando) que custam XP. |

O rascunho completo está em [`docs/design/`](docs/design/), em PDF, HTML e PNG.

## Como um chamado é feito

Cada chamado é uma pasta com arquivos simples. Por isso qualquer pessoa pode criar um:

```
chamados/capitulo-03/1042-disco-que-nao-cresce/
├── chamado.yaml    # história, servidor, distro, prioridade, SLA, dicas
├── quebrar.sh      # monta o cenário quebrado na máquina
└── verificar.sh    # confere se o problema foi resolvido
```

Veja o exemplo completo em [`chamados/capitulo-03/1042-disco-que-nao-cresce`](chamados/capitulo-03/1042-disco-que-nao-cresce) e o formato em [`docs/formato-de-chamado.md`](docs/formato-de-chamado.md).

> **O nível mais alto do plantão é escrever chamados para os outros.** Quem aprende vira autor.

## Árvore de habilidades

```
Fundamentos ─► Usuários e permissões ─► Processos e serviços (systemd)
                                              │
        ┌─────────────────────────────────────┼──────────────────────┐
        ▼                                     ▼                      ▼
  Armazenamento                             Rede              Pacotes e distros
  (partições, LVM, fs, swap)       (ip, ss, DNS, firewall)   (apt, dnf, apk, pacman)
        └──────────────────┬──────────────────┘
                           ▼
            Desempenho e diagnóstico ─► Automação ─► Incidentes reais
```

## Roteiro

Veja o [ROADMAP.md](ROADMAP.md). Em resumo:

1. **Fase 0, ideação** ← *estamos aqui*: visão, design e formato de chamado
2. **Fase 1, chamados no terminal**: CLI que roda cenários em containers e verifica
3. **Fase 2, Linux no navegador**: terminal real no browser e a fila de chamados
4. **Fase 3, raio-X**: visualização ao vivo de disco, processos, rede e permissões
5. **Fase 4, comunidade**: editor de chamados, replays e capítulos da história

## Contribuindo

Ainda é o começo, então toda ideia conta. Leia o [CONTRIBUTING.md](CONTRIBUTING.md) e abra uma issue com:

- um **chamado** que você já resolveu no trabalho e acha que ensina algo;
- uma **visualização** para o raio-X;
- **críticas** ao design.

## Licença

O código está sob a licença [MIT](LICENSE). As fontes Geist em `docs/design/fonts` usam a SIL Open Font License.
