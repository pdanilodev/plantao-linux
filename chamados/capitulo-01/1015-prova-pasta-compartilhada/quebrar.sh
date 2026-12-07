#!/bin/sh
set -eu
mkdir -p /srv/bagunca
i=1; while [ $i -le 60 ]; do
  echo pdf > /srv/bagunca/documento-$i.pdf; echo ods > /srv/bagunca/planilha-$i.ods; echo csv > /srv/bagunca/dados-$i.csv
  echo jpg > /srv/bagunca/foto-$i.jpg; echo png > /srv/bagunca/print-$i.png; i=$((i+1)); done
