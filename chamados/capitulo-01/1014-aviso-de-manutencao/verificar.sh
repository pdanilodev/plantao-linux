#!/bin/sh
f=0; c(){ if eval "$2"; then echo "OK    $1"; else echo "FALHA $1"; f=$((f+1)); fi; }
A=/var/www/html/manutencao.html
c "O aviso diz 14 de dezembro" "grep -q '14 de dezembro' $A"
c "Não sobrou nenhum 10 de dezembro" "! grep -q '10 de dezembro' $A"
c "O resto da página continua igual" "grep -q 'Obrigado pela paciência' $A && grep -q '22h às 23h' $A"
[ $f -eq 0 ]
