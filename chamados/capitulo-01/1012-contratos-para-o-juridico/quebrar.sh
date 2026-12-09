#!/bin/sh
set -eu
mkdir -p /srv/entrada
for c in acme beta-log nuvem-sul padaria-sol transportes-ok; do echo "contrato $c" > "/srv/entrada/contrato-$c.pdf"; done
for o in foto-evento.jpg planilha-custos.ods nota-fiscal-0931.pdf convite-festa.pdf; do echo "$o" > "/srv/entrada/$o"; done
