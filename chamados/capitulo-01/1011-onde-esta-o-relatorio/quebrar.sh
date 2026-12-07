#!/bin/sh
# Chamado #1011: esconde o relatório de novembro entre pastas parecidas.
set -eu
B=/srv/compartilhado
mkdir -p $B/financeiro/2026 $B/comercial/propostas $B/antigo/2025/backup $B/antigo/rascunhos /home/marina
for m in janeiro fevereiro marco abril maio junho; do echo "relatorio $m" > "$B/financeiro/2026/relatorio-vendas-$m.pdf"; done
echo "rascunho sem valores" > $B/antigo/rascunhos/relatorio-vendas-novembro-RASCUNHO.pdf
echo "RELATORIO DE VENDAS - NOVEMBRO 2026 - TOTAL 1.284.300" > $B/antigo/2025/backup/relatorio-vendas-novembro.pdf
echo "proposta" > $B/comercial/propostas/proposta-acme.pdf
chown -R 1001:1001 /home/marina 2>/dev/null || true
