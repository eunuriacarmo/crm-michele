#!/usr/bin/env bash
# Roda NA VPS. Volta o CRM para uma versão anterior que ainda esteja carregada.
# Atenção: não desfaz mudanças já aplicadas no banco; se for preciso, restaure um backup em /root/crm-michele/backups.
set -euo pipefail
cd /root/crm-michele
V="${1:?informe a versao para voltar, ex.: 1.0.0}"
docker image inspect "crm-michele-api:${V}" >/dev/null
docker image inspect "crm-michele-web:${V}" >/dev/null
sed -i "s/^CRM_VERSION=.*/CRM_VERSION=${V}/" .env
docker compose up -d
docker compose ps
echo "CRM revertido para a versao ${V}."
