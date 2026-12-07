# Formato de chamado (rascunho v0)

Um chamado é uma pasta dentro de `chamados/<capitulo>/<id>-<nome-curto>/` com três arquivos.

## `chamado.yaml`

```yaml
id: 1042
titulo: Aumentaram o disco, mas o df não mudou
capitulo: 3
prioridade: P1          # P0 a P3
sla_minutos: 30
nivel_minimo: 6
habilidades: [armazenamento, lvm, xfs]

maquinas:
  - nome: srv-db-02
    distro: rocky-9     # rocky-9 | debian-12 | ubuntu-24.04 | alpine-3.20 | arch
    tipo: vm            # vm (precisa de disco/kernel) | container
    discos:
      - nome: sdb
        tamanho: 40G

usuario:                # personagem que abriu o chamado
  nome: Marina Costa
  setor: Financeiro
  mensagens:
    - "O sistema de relatórios parou de salvar arquivo. Ninguém mexeu em nada, juro!"
    - quando: depois_de_5_min
      texto: "Ah, a TI aumentou o disco ontem. Isso ajuda?"

dicas:                  # do empurrão até o comando; cada uma custa XP
  - custo: 0
    texto: "Compare o tamanho do disco no lsblk com o tamanho do /data no df."
  - custo: 10
    texto: "O espaço novo precisa atravessar cada camada: partição, PV, LV e sistema de arquivos."
  - custo: 25
    texto: "growpart, pvresize, lvextend e xfs_growfs. O xfs só cresce, nunca diminui."

piora:                  # o incidente evolui se não for resolvido
  - aos_minutos: 15
    prioridade: P0
    mensagem: "O gerente entrou no chat."
```

## `quebrar.sh`

Roda **como root na máquina do chamado** antes de o aluno entrar e monta o cenário. Precisa ser idempotente.

## `verificar.sh`

Roda na máquina e imprime um critério por linha:

```
OK   Partição expandida
OK   PV redimensionado
FALHA LV estendido
FALHA /data com mais de 20% livre
```

Sai com código `0` quando tudo está OK e `1` quando falta algo. **Verifique o estado do sistema, nunca os comandos digitados**: qualquer caminho correto deve passar.
