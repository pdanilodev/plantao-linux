# Roteiro

Cada fase também é uma fase de aprendizado para quem constrói o projeto. Ao lado de cada uma estão os assuntos de Linux que ela obriga a estudar.

## Fase 0: ideação ← estamos aqui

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

O currículo completo fica em [`app/src/fundamentos/curriculo.ts`](app/src/fundamentos/curriculo.ts): 39 aulas em 7 módulos (primeiros passos, como o sistema liga, armazenamento, o terminal, administração, redes e serviços).

- [x] **Etapa 1:** página de início, trilha em 7 módulos com o roteiro de cada aula, progresso sem XP nem níveis, layout para notebook
- [ ] **Etapa 2:** escrever as aulas que faltam, módulo por módulo, no padrão das quatro primeiras (visual interativo, terminal de prática e teste)
  - [ ] Módulo 1: instalação, FHS
  - [ ] Módulo 2: systemd
  - [ ] Módulo 3: criar e montar, LVM a fundo, RAID
  - [ ] Módulo 4: o terminal (9 aulas)
  - [ ] Módulo 5: administração (6 aulas)
  - [ ] Módulo 6: redes, DNS, DHCP, NTP, firewall
  - [ ] Módulo 7: serviços (9 aulas)
- [ ] Telas: mapa de progresso e replay

**Você aprende:** LVM, sistemas de arquivos, diferenças entre distros.

## Fase 1: Linux real no navegador ← próxima

- [ ] Imagem Debian 32 bits para o v86 com o agente na ttyS1 (ver imagens/README.md)
- [ ] Ligar o MotorV86 (app/src/motor/v86.ts) a essa imagem
- [ ] Publicar na Vercel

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
