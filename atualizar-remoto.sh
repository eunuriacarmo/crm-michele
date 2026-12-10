#!/usr/bin/env bash
# Roda NA VPS. Atualiza só o CRM (pasta /root/crm-michele). Não toca no Mi Responde.
set -euo pipefail
cd /root/crm-michele
V="${1:?informe a versao, ex.: 1.0.1}"

mkdir -p backups
echo "[1/4] Copia de seguranca do banco..."
if docker compose ps --status running db 2>/dev/null | grep -q db; then
  docker compose exec -T db pg_dump -U crm -d crm_dev > "backups/antes-da-v${V}-$(date +%F-%H%M).sql"
else
  echo "      (banco ainda nao esta rodando - primeira instalacao, sem copia)"
fi
ls -1t backups/*.sql 2>/dev/null | tail -n +15 | xargs -r rm --

echo "[2/4] Carregando os pacotes da versao ${V}..."
gunzip -c "crm-imagens-${V}.tar.gz" | docker load

echo "[3/4] Apontando o CRM para a versao ${V}..."
if grep -q '^CRM_VERSION=' .env; then
  sed -i "s/^CRM_VERSION=.*/CRM_VERSION=${V}/" .env
else
  echo "CRM_VERSION=${V}" >> .env
fi

echo "[4/4] Atualizando (api e site; o banco continua igual)..."
docker compose up -d
docker compose ps
echo "Pronto: CRM na versao ${V}."
