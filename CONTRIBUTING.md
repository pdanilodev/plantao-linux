# Como contribuir

Obrigado por querer ajudar! O guia completo está na [documentação](docs/plantao-linux-documentacao.pdf), nos capítulos 10 (guia de autor) e 11 (como contribuir).

## Formas de ajudar

1. **Contar um problema real.** Abra uma issue com um problema que você resolveu: o sintoma, a distro e como achou a causa.
2. **Escrever um chamado.** Siga o [formato de chamado](docs/formato-de-chamado.md) e use os chamados do nível 1 como exemplo.
3. **Escrever ou melhorar uma aula.** As aulas ficam em `app/src/fundamentos/`, uma por arquivo: texto, visual, comandos do terminal de prática e perguntas do teste. O roteiro das que faltam está em `curriculo.ts`. Uma pergunta nova ou um comando a mais no terminal já ajuda.
4. **Construir o projeto.** Interface, raio-X, imagens do v86 e testes.

## Antes de abrir um pull request

```bash
cd app
npm ci
npm run validar-chamados   # o formato dos chamados
npm test                   # lógica do jogo e cenários de demonstração
npm run build              # o site compila
```

Para um chamado novo, rode também o `quebrar.sh` numa máquina descartável e confirme que o `verificar.sh` falha antes e passa depois da solução.

## Combinados

- Commits curtos, em português, no imperativo: `adiciona chamado 1043 sobre /var/log`.
- Linguagem simples e respeitosa. Ninguém nasce sabendo Linux.
- `quebrar.sh` idempotente e só na máquina do laboratório; `verificar.sh` olha o estado do sistema.
