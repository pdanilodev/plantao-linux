#!/usr/bin/env bash
# Verifica o chamado #1042 olhando o estado do sistema, não os comandos digitados.
set -uo pipefail

DISCO=/dev/sdb
PART=${DISCO}1
falhas=0

criterio() { # criterio "nome" condicao
  if eval "$2"; then echo "OK    $1"; else echo "FALHA $1"; falhas=$((falhas+1)); fi
}

bytes() { lsblk -bdno SIZE "$1" 2>/dev/null || echo 0; }

disco=$(bytes "$DISCO")
part=$(bytes "$PART")
pv=$(pvs --units b --nosuffix --noheadings -o pv_size "$PART" 2>/dev/null | tr -d ' ' | cut -d. -f1)
vg=$(vgs --units b --nosuffix --noheadings -o vg_size vg_data 2>/dev/null | tr -d ' ' | cut -d. -f1)
lv=$(lvs --units b --nosuffix --noheadings -o lv_size vg_data/lv_data 2>/dev/null | tr -d ' ' | cut -d. -f1)
uso=$(df --output=pcent /data 2>/dev/null | tail -1 | tr -dc '0-9')

# Uma margem de 5% cobre metadados e alinhamento.
criterio "Partição expandida"            "(( part > 0 && part >= disco * 95 / 100 ))"
criterio "PV redimensionado"             "(( ${pv:-0} >= part * 95 / 100 ))"
criterio "LV estendido"                  "(( ${lv:-0} >= ${vg:-1} * 95 / 100 ))"
criterio "/data com mais de 20% livre"   "(( ${uso:-100} < 80 ))"
criterio "Dados do relatório preservados" "[[ -f /data/relatorios.db ]]"

exit $(( falhas > 0 ))
