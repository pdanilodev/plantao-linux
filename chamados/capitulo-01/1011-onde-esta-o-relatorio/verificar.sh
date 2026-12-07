#!/bin/sh
O=/srv/compartilhado/antigo/2025/backup/relatorio-vendas-novembro.pdf
f=0; c(){ if eval "$2"; then echo "OK    $1"; else echo "FALHA $1"; f=$((f+1)); fi; }
c "Cópia do relatório em /home/marina" "find /home/marina -maxdepth 2 -type f -exec cmp -s {} $O \; -print | grep -q ."
c "Arquivo original continua no lugar" "[ -f $O ]"
[ $f -eq 0 ]
