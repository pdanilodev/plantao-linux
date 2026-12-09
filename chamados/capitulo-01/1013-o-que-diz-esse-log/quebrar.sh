#!/bin/sh
set -eu
mkdir -p /var/log/vendas /home/rafael
L=/var/log/vendas/app.log; : > $L
i=0; while [ $i -lt 4000 ]; do
  h=$((i / 300 + 6)); m=$((i % 60))
  if [ $i -eq 1837 ]; then echo "2026-12-07 $(printf %02d $h):$(printf %02d $m):12 ERRO pagamento recusado pelo gateway (pedido 88213)" >> $L
  elif [ $i -eq 2950 ]; then echo "2026-12-07 $(printf %02d $h):$(printf %02d $m):40 ERRO tempo esgotado no banco" >> $L
  else echo "2026-12-07 $(printf %02d $h):$(printf %02d $m):00 INFO pedido processado ($i)" >> $L; fi
  i=$((i+1)); done
