# Roteiro

Cada fase também é uma fase de aprendizado para quem constrói o projeto. Ao lado de cada uma estão os assuntos de Linux que ela obriga a estudar.

## Fase 0: ideação ← estamos aqui

- [x] Visão do produto
- [x] Rascunho da mesa do plantonista ([docs/design](docs/design))
- [x] Primeiro chamado de exemplo (#1042, disco que não cresce)
- [ ] Formato de chamado estável (v1)
- [ ] Escrever mais 5 chamados, um por área da árvore de habilidades
- [ ] Telas: mapa de progresso, tela de chamado resolvido e replay

**Você aprende:** LVM, sistemas de arquivos, diferenças entre distros.

## Fase 1: chamados no terminal (CLI)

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
