# Formato de chamado (v1)

Um chamado é uma pasta dentro de `chamados/capitulo-NN/<id>-<nome-curto>/`. O site lê todas no build, e `npm run validar-chamados` (dentro de `app/`) confere o formato.

```
chamados/capitulo-01/
├── capitulo.yaml                 # título, níveis e o mapa de servidores do capítulo
├── guia.yaml                     # o guia do capítulo: conceitos e comandos com exemplos
└── 1011-onde-esta-o-relatorio/
    ├── chamado.yaml              # história, máquina, critérios, dicas
    ├── quebrar.sh                # monta o cenário quebrado
    ├── verificar.sh              # confere se foi resolvido
    └── explicacao.md             # (opcional) a página depois de resolver
```

## `chamado.yaml`

| Campo | Obrigatório | O que é |
| --- | --- | --- |
| `id` | sim | Número do chamado. Os três primeiros dígitos depois do 1 são o nível: `1042` é do nível 4. |
| `titulo` | sim | O sintoma, como o usuário contaria. Nunca a causa. |
| `nivel` | sim | De 1 a 12. |
| `prioridade` | sim | `P0` a `P3`. P0 e P1 aparecem como incidente no mapa. |
| `sla_minutos` | sim | Prazo em minutos de jogo (1 minuto de jogo = 30 segundos). |
| `xp` | sim | XP cheio do chamado, antes de descontar dicas. |
| `servidor` | sim | Id de um servidor do `capitulo.yaml`. É onde o chamado pulsa no mapa. |
| `maquina` | sim | `distro` (`debian-12`, `rocky-9`, `alpine-3.20`, `ubuntu-24.04`) e `modo` (`navegador` ou `local`). |
| `usuario` | sim | `nome`, `setor` e `mensagens`. Cada mensagem pode ter `depois_de_minutos`. |
| `objetivo` | sim | Uma frase dizendo o que precisa ficar resolvido, em português simples. Aparece no painel da missão. |
| `criterios` | sim | Os textos exatos que o `verificar.sh` imprime, na mesma ordem. |
| `passos` | não | A trilha passo a passo (recomendada nos níveis 1 a 3). Cada passo tem `texto`, e pode ter `comando` (o botão "digitar"), `explica` e `quando`, uma expressão regular testada contra cada linha digitada que marca o passo como feito. O último passo costuma ser `verificar: true`. Provas não têm passos. |
| `dicas` | não | Três camadas: empurrão (custo 0), conceito e comando. |
| `piora` | não | A partir do nível 4: o que acontece se o tempo passar. |
| `aprendizado` | não | Frases curtas mostradas quando o chamado é resolvido. |
| `prova` | não | `true` na prova do nível: sem dicas, liberada depois dos outros chamados do nível. |
| `rascunho` | não | `true` enquanto o chamado não tem scripts: aparece na fila como "em breve". |

## `quebrar.sh`

Roda como root na máquina do chamado antes de a pessoa entrar. Use `/bin/sh` (as imagens são pequenas) e deixe idempotente: rodar duas vezes dá o mesmo resultado.

## `verificar.sh`

Imprime **um critério por linha**, começando com `OK` ou `FALHA`, e sai com `0` quando tudo passou:

```
OK    Cópia do relatório em /home/marina
FALHA Arquivo original continua no lugar
```

Verifique o **estado do sistema**, nunca os comandos digitados: qualquer caminho correto deve passar. Se o chamado mexe em dados, verifique que eles continuam lá.

## `guia.yaml` (um por capítulo)

O guia aparece no botão **Guia** do jogo e fica disponível até durante as provas.

| Campo | O que é |
| --- | --- |
| `titulo`, `resumo` | Nome do capítulo e um parágrafo sobre o que ele ensina. |
| `aprender` | Lista curta do que a pessoa vai saber fazer. |
| `conceitos` | Ideias que explicam os comandos: `nome` e `texto`. |
| `comandos` | Grupos (`grupo`) de itens com `cmd`, `faz` e `exemplo`. |
| `cuidados` | O que pode dar errado e como evitar. |
