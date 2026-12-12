# Como contribuir

Obrigado por querer ajudar! O plantão.linux é feito para quem está aprendendo, e toda contribuição conta, de uma vírgula corrigida a um módulo inteiro.

## Formas de ajudar

| Você quer... | Comece por |
| --- | --- |
| Avisar de um erro | [Abrir uma issue de erro](https://github.com/pdanilodev/plantao-linux/issues/new?template=erro-na-aula.yml) |
| Contar um problema real do trabalho | [Abrir uma issue de caso real](https://github.com/pdanilodev/plantao-linux/issues/new?template=caso-real.yml) |
| Sugerir uma aula ou melhoria | [Abrir uma issue de ideia](https://github.com/pdanilodev/plantao-linux/issues/new?template=ideia.yml) |
| Escrever uma aula | Ler a seção [Escrevendo uma aula](#escrevendo-uma-aula) |
| Escrever um chamado do plantão | Ler o [formato de chamado](docs/formato-de-chamado.md) |

## Preparando o ambiente

```bash
git clone https://github.com/pdanilodev/plantao-linux.git
cd plantao-linux/app
npm ci
npm run dev
```

## Escrevendo uma aula

Cada aula é um arquivo em `app/src/fundamentos/`, por exemplo `aulaPermissoes.tsx`, e segue sempre o mesmo roteiro:

1. **Seções** com texto curto e pelo menos um **visual interativo** (reaproveite `Classificar`, `Ordenar` e `LabComandos` de `Interativos.tsx` sempre que der).
2. **Debian e Rocky**: uma tabela com o que muda entre as duas famílias.
3. **Como quebra**: um caso real em etapas, com a opção certa e as erradas explicadas.
4. **Pratique no terminal**: tarefas para um dos shells simulados (`praticaShell`, `praticaContas` ou `praticaSistema`). Cada tarefa tem o comando de exemplo e uma expressão regular que aceita as variações razoáveis.
5. **Cola** e **teste rápido** de 4 ou 5 perguntas.

Depois, troque a entrada planejada da aula em `curriculo.ts` por `pronta(suaAula)`. O teste `praticas.test.ts` roda cada tarefa de prática no shell e falha se algum comando de exemplo der erro, então inclua a aula nele.

Se um comando de que a aula precisa ainda não existe no shell simulado, ele entra em `shell.ts`, `contas.ts` ou `sistema.ts`, com um teste.

## Antes de abrir um pull request

```bash
cd app
npm run validar-chamados
npm test
npm run build
```

Abra o site e passe pelo que mudou, no notebook e no celular. Se mexeu em algo visual, uma captura de tela no PR ajuda muito.

## Combinados

- **Linguagem simples.** Frases curtas, em português, sem jargão desnecessário. Ninguém nasce sabendo Linux.
- **Exemplos reais.** Prefira o problema que acontece de verdade ao exemplo de livro.
- **Commits curtos, no imperativo:** `adiciona aula de DNS`, `corrige texto da aula de pipes`.
- **Chamados:** `quebrar.sh` idempotente e só para a máquina de laboratório; `verificar.sh` olha o estado do sistema, não o histórico de comandos.
- **Respeito** em issues e revisões. Toda pergunta é bem-vinda.
