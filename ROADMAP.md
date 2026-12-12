# Roteiro

Cada fase também é uma fase de aprendizado para quem constrói o projeto. Ao lado de cada uma estão os assuntos de Linux que ela obriga a estudar.

## Fase 0: ideação ✓

- [x] Visão do produto
- [x] Rascunho da mesa do plantonista ([docs/design](docs/design))
- [x] Primeiro chamado de exemplo (#1042, disco que não cresce)
- [x] Formato de chamado v1 e validador (`npm run validar-chamados`)
- [x] Nível 1 completo: chamados #1011 a #1015 com cenário e verificação testados
- [x] Design system escolhido: Mapa Vivo
- [x] Documentação v0.3 em PDF
- [x] Interface do jogo (app/) com modo demonstração
- [x] Capítulo 0, Fundamentos: distros, SSH, boot e partições/LVM em aulas interativas

## A trilha de aulas

O currículo completo fica em [`app/src/fundamentos/curriculo.ts`](app/src/fundamentos/curriculo.ts): 52 aulas em 9 módulos, numa ordem em que nenhuma aula usa um comando que ainda não foi explicado.

1. Primeiros passos · 2. O terminal · 3. Usuários e permissões · 4. O sistema rodando · 5. Por dentro da máquina · 6. Armazenamento · 7. Redes · 8. Automação e segurança · 9. Serviços

**Roteiro de toda aula:** conteúdo com visuais interativos → Debian e Rocky lado a lado → como quebra (diagnóstico guiado) → terminal de prática → cola → teste com perguntas de cenário.

- [x] Etapa 1: página de início, trilha, progresso sem XP, layout para notebook
- [x] Padrão de aula e peças interativas (diagnóstico guiado, ordenar, classificar, Debian x Rocky, cola)
- [x] Prontas: distros, SSH, boot, partições, LVM, expandir disco/memória/CPU em VM, disco cheio
- [x] Módulo 1 completo: distros, instalação, SSH, FHS
- [x] Módulo 6 completo: partições, criar e montar, LVM, expandir VM, disco cheio, RAID
- [x] Módulo 2: o terminal (8 aulas, com um shell simulado de verdade: pipes, grep, sed, awk, find, tar)
- [x] Módulo 3: usuários e permissões (4 aulas, com contas, sudo, chmod, ACL e links de verdade no terminal)
- [x] Módulo 4: o sistema rodando (6 aulas, com processos, memória, pacotes, systemd e journal simulados)
- [x] Página inicial, apostila em PDF e revisão por módulo
- [x] Módulo 5: por dentro da máquina (boot, hardware e módulos, parâmetros do kernel)
- [ ] Módulo 7: redes (7 aulas) · prontas: IP e rotas, configurar rede, DNS, DHCP · faltam: NTP, SSH a fundo, firewall
- [ ] Módulo 8: automação e segurança (5 aulas)
- [ ] Módulo 9: serviços (9 aulas)
- [ ] Conferir as saídas das aulas num Debian 12 e num Rocky 9 de verdade, no CI

## Fase 1: Linux real no navegador ← próxima

- [ ] Imagem Debian 32 bits para o v86 com o agente na ttyS1 (ver imagens/README.md)
- [ ] Ligar o MotorV86 (app/src/motor/v86.ts) a essa imagem
- [x] Publicar na Vercel (https://plantao-linux.vercel.app)

## Fase 1b: chamados no terminal (CLI)

- [ ] `plantao iniciar 1042` sobe uma máquina com o cenário quebrado
- [ ] `plantao verificar` roda o `verificar.sh` e mostra os critérios
- [ ] Máquinas com Podman/Docker para cenários leves e VMs (QEMU) para cenários de disco
- [ ] Suporte inicial: Rocky 9, Debian 12, Ubuntu 24.04, Alpine

**Você aprende:** containers, namespaces e cgroups, QEMU, shell script, empacotamento.

## Fase 2: Linux no navegador

- [ ] Terminal real no navegador com v86 (Linux emulado em WebAssembly)
- [ ] Fila de chamados, SLA e chat com personagens
- [ ] Funciona offline (PWA)

**Você aprende:** boot do Linux, kernel e initramfs, imagens mínimas, serial console.

## Fase 3: raio-X

- [ ] Agente leve dentro da máquina, que lê `/proc`, `/sys`, `lsblk -J` e `ss -tanp`
- [ ] Visualização de armazenamento (disco → partição → PV → VG → LV → fs)
- [ ] Árvore de processos, rede e permissões

**Você aprende:** `/proc` e `/sys` a fundo, como as ferramentas obtêm os dados.

## Fase 4: comunidade

- [ ] Editor de chamados e validação automática de PRs com chamados novos
- [ ] Replays e comparação de soluções
- [ ] Capítulos da história e plantão em dupla
