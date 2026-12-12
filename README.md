<div align="center">

# `>_` plantão.linux

**Aprenda Linux do básico ao avançado trabalhando de plantão.**
Chamados reais, num Linux real, com um raio-X do que cada comando faz por dentro.

![A mesa do plantonista no design Mapa Vivo](docs/design/app-mapa-vivo.png)

`fase: interface jogável em modo demonstração` · `licença: MIT` · `feito em português`

[Documentação completa (PDF)](docs/plantao-linux-documentacao.pdf) · [Formato de chamado](docs/formato-de-chamado.md) · [Roteiro](ROADMAP.md) · [Como contribuir](CONTRIBUTING.md)

</div>

---

## O que é

O **plantão.linux** é um simulador aberto e gratuito. Você vira a pessoa de TI da **Acme Cloud**, uma empresa fictícia que cresce de 1 para 40 servidores. Os chamados aparecem no mapa da empresa, você abre o servidor, resolve no terminal e o sistema verifica se ficou certo.

Não tem videoaula, múltipla escolha nem conta para criar.

- **Uma trilha de 52 aulas em 9 módulos:** do que é uma distro até os serviços de rede. Toda aula segue o mesmo roteiro: visuais que você mexe, Debian e Rocky lado a lado, um diagnóstico guiado de um problema real ("como quebra"), terminal de prática, cola e teste. Sem pontos nem níveis.
- **Uma história em 12 níveis**, de "onde está o relatório?" até o grande incidente das 3 da manhã.
- **Várias distros de propósito:** Debian, Rocky, Alpine e outras.
- **Raio-X:** um painel que desenha o que cada comando muda por dentro do sistema.
- **Mentor em camadas:** empurrão, conceito e comando, da dica mais leve à mais direta.
- **Sem servidor e sem conta:** roda no navegador, e o progresso fica salvo nele, exportável em arquivo ou código.

## Rodar no seu computador

```bash
git clone https://github.com/pdanilodev/plantao-linux.git
cd plantao-linux/app
npm install
npm run dev        # http://localhost:5173
```

Outros comandos, dentro de `app/`:

| Comando | O que faz |
| --- | --- |
| `npm test` | Testes da lógica do jogo, do progresso e dos cenários |
| `npm run validar-chamados` | Confere o formato de todos os chamados |
| `npm run build` | Gera o site estático em `app/dist` |

## O que já funciona

| Parte | Estado |
| --- | --- |
| Página de início e trilha em 9 módulos com o roteiro de todas as aulas | Pronta |
| Aulas prontas: módulos 1 (primeiros passos), 2 (o terminal), 3 (usuários e permissões) e 6 (armazenamento) completos, mais o boot | 23 de 52 ([roteiro](ROADMAP.md)) |
| Apostila em PDF e revisão de cada módulo | em todos os módulos com aulas prontas |
| Interface Mapa Vivo: mapa com distro, IP, CPU, RAM e disco de cada servidor, fila, chat, raio-X, mentor, verificação, gaveta do terminal | Pronta |
| Progresso local, exportar e importar arquivo, código de progresso | Pronto e testado |
| Nível 1 (#1011 a #1015): cenários e verificações em shell | Prontos e testados num Linux real |
| #1042, o disco que não cresce | Pronto no modo demonstração |
| **Modo demonstração:** as máquinas simuladas em TypeScript | Funciona para #1011 a #1015 e #1042 |
| **Linux real no navegador (v86)** | Motor escrito, falta a imagem de disco ([imagens/](imagens/README.md)) |
| Publicação na Vercel | Configurada em `vercel.json` |

> O terminal mostra o selo **demonstração** enquanto a máquina for simulada. Quando a imagem do v86 existir, os mesmos chamados passam a rodar num Linux de verdade, sem mudar a interface.

## Como o projeto é feito

```
plantao-linux/
├── app/          # o site: React + TypeScript + Vite + xterm.js
│   └── src/
│       ├── componentes/   # Hud, Mapa, Fila, PainelDireito, Gaveta, Modais
│       ├── paginas/       # página de início
│       ├── fundamentos/   # a trilha: currículo, aulas, terminal de prática e teste
│       ├── motor/         # motores de terminal: demonstração e v86
│       ├── progresso/     # salvar, exportar, código de progresso
│       └── dados/         # tipos, leitura dos chamados, regras do jogo
├── chamados/     # o conteúdo do jogo, por capítulo (YAML + shell)
├── imagens/      # receitas das máquinas do v86 (próxima fase)
├── docs/         # documentação e design
└── vercel.json   # publicação
```

Os chamados são lidos no build: cada pasta em `chamados/` vira parte do site. Para adicionar um chamado, basta um pull request com a pasta dele.

## Contribuindo

Toda ajuda conta, principalmente chamados. Abra uma issue contando um problema real que você resolveu no trabalho: o sintoma, a distro e como achou a causa. Veja o [CONTRIBUTING.md](CONTRIBUTING.md).

## Licença

Código sob a licença [MIT](LICENSE). As fontes Geist usam a SIL Open Font License.
