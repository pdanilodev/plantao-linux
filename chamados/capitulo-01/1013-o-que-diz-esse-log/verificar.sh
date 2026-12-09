#!/bin/sh
f=0; c(){ if eval "$2"; then echo "OK    $1"; else echo "FALHA $1"; f=$((f+1)); fi; }
R=/home/rafael/primeiro-erro.txt
c "Arquivo /home/rafael/primeiro-erro.txt existe" "[ -f $R ]"
c "Contém exatamente a primeira linha de ERRO" "[ \"\$(cat $R 2>/dev/null)\" = \"\$(grep -m1 ERRO /var/log/vendas/app.log)\" ]"
[ $f -eq 0 ]
