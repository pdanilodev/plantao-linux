#!/usr/bin/env bash
# Monta o cenário do chamado #1042 numa VM descartável do laboratório.
# ATENÇÃO: apaga o disco /dev/sdb. Nunca rode fora da VM do chamado.
set -euo pipefail

DISCO=/dev/sdb
PART=${DISCO}1

[[ $EUID -eq 0 ]] || { echo "rode como root" >&2; exit 1; }
[[ -b $DISCO ]] || { echo "disco $DISCO não encontrado" >&2; exit 1; }

# Idempotente: se o cenário já existe, não faz nada.
if vgs vg_data &>/dev/null; then
  echo "cenário já montado"; exit 0
fi

dnf -y -q install lvm2 xfsprogs cloud-utils-growpart parted >/dev/null

# Partição de 20G num disco de 40G: simula o disco que cresceu no hipervisor.
parted -s "$DISCO" mklabel gpt mkpart dados 1MiB 20GiB set 1 lvm on
partprobe "$DISCO"; udevadm settle

pvcreate -q "$PART"
vgcreate -q vg_data "$PART"
lvcreate -q -l 100%FREE -n lv_data vg_data
mkfs.xfs -q /dev/vg_data/lv_data

mkdir -p /data
grep -q '/data ' /etc/fstab || echo '/dev/mapper/vg_data-lv_data /data xfs defaults 0 0' >> /etc/fstab
mount /data

# Enche até ~95%.
TOTAL=$(df --output=size -B1M /data | tail -1)
fallocate -l "$(( TOTAL * 95 / 100 ))M" /data/relatorios.db

echo "cenário #1042 pronto"
