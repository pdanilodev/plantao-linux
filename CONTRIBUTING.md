# Como contribuir

Obrigado por querer ajudar! O projeto está na **fase de ideação**, então as contribuições mais valiosas agora são:

1. **Ideias de chamados.** Abra uma issue contando um problema real que você resolveu: o que aconteceu, em qual distro e como descobriu a causa.
2. **Chamados prontos.** Siga o [formato de chamado](docs/formato-de-chamado.md) e o exemplo [#1042](chamados/capitulo-03/1042-disco-que-nao-cresce).
3. **Design.** Sugestões para o raio-X, a fila e o mapa de progresso. Os arquivos estão em [`docs/design`](docs/design).

## Regras para chamados

- `quebrar.sh` precisa ser **idempotente** e só pode rodar dentro da máquina do laboratório.
- `verificar.sh` confere o **estado do sistema**, nunca os comandos digitados.
- Não preserve dados só por sorte: se o chamado mexe em disco, verifique que os dados continuam lá.
- Escreva em português claro, sem jargão desnecessário. As dicas vão do empurrão até o comando.

## Commits

Mensagens curtas em português, no imperativo: `adiciona chamado 1043 sobre /var/log`.
