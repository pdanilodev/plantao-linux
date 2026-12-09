#!/bin/sh
f=0; c(){ if eval "$2"; then echo "OK    $1"; else echo "FALHA $1"; f=$((f+1)); fi; }
c "Pasta /srv/juridico/contratos existe" "[ -d /srv/juridico/contratos ]"
c "Todos os contratos estão no jurídico" "[ \$(ls /srv/juridico/contratos/contrato-*.pdf 2>/dev/null | wc -l) -eq 5 ]"
c "Nenhum contrato ficou na entrada" "! ls /srv/entrada/contrato-*.pdf >/dev/null 2>&1"
c "Os outros arquivos continuam na entrada" "[ \$(ls /srv/entrada | wc -l) -eq 4 ]"
[ $f -eq 0 ]
