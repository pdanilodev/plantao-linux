#!/bin/sh
set -eu
mkdir -p /var/www/html
cat > /var/www/html/manutencao.html <<'H'
<h1>Manutenção programada</h1>
<p>O sistema ficará fora do ar no dia 10 de dezembro, das 22h às 23h.</p>
<p>Obrigado pela paciência, equipe Acme Cloud.</p>
H
