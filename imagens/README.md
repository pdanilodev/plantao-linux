# Imagens das máquinas

Receitas das máquinas Linux que rodam no navegador pelo v86. **Ainda não existem:** é a próxima fase do projeto.

Enquanto isso, o site usa o **modo demonstração** (`app/src/motor/demonstracao.ts`), que simula em TypeScript as máquinas dos chamados #1011 a #1015 e #1042.

## O que cada imagem precisa ter

- Kernel Linux de **32 bits** (o v86 não roda 64 bits), com console na serial: `console=ttyS0`.
- Um shell de login na `ttyS0`, que é o terminal da pessoa.
- O agente `/usr/local/bin/plantao-agente` ouvindo na `ttyS1`. Ele recebe scripts em base64 seguidos de uma marca, roda e devolve a saída seguida da mesma marca. Assim o raio-X e a verificação nunca aparecem no terminal da pessoa.
- O comando `plantao-raiox`, que imprime em JSON o estado do disco (`lsblk -J -b`, `pvs`, `vgs`, `lvs`, `df`) e da pasta atual.

## Manifesto

O site procura `/maquinas/manifesto.json`. Se ele existir, os chamados com `modo: navegador` passam a usar Linux real:

```json
{
  "v86": { "biblioteca": "/maquinas/libv86.js", "wasm": "/maquinas/v86.wasm", "bios": "/maquinas/seabios.bin", "vgaBios": "/maquinas/vgabios.bin" },
  "imagens": {
    "debian-12": { "bzimage": "https://github.com/pdanilodev/plantao-linux/releases/download/maquinas-v1/debian-12.bzimage", "memoriaMb": 256 }
  }
}
```

As imagens são grandes e ficam no GitHub Releases, geradas por GitHub Actions a partir das receitas desta pasta.
