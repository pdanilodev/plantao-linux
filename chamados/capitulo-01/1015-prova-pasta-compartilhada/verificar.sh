#!/bin/sh
B=/srv/bagunca
f=0; c(){ if eval "$2"; then echo "OK    $1"; else echo "FALHA $1"; f=$((f+1)); fi; }
n(){ find "$1" -maxdepth 1 -type f 2>/dev/null | wc -l; }
c "Nenhum arquivo solto em /srv/bagunca" "[ \$(n $B) -eq 0 ]"
c "PDFs em /srv/bagunca/pdf" "[ \$(ls $B/pdf/*.pdf 2>/dev/null | wc -l) -eq 60 ]"
c "Planilhas em /srv/bagunca/planilhas" "[ \$(ls $B/planilhas/*.ods $B/planilhas/*.csv 2>/dev/null | wc -l) -eq 120 ]"
c "Imagens em /srv/bagunca/imagens" "[ \$(ls $B/imagens/*.jpg $B/imagens/*.png 2>/dev/null | wc -l) -eq 120 ]"
c "Nenhum arquivo perdido" "[ \$(find $B -type f | wc -l) -eq 300 ]"
[ $f -eq 0 ]
