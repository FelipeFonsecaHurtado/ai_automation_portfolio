#!/usr/bin/env bash
# Envía el payload de ejemplo al webhook de prueba de n8n.
# CAMBIAR AQUÍ: pega la "Test URL" del nodo "Webhook post-llamada".
WEBHOOK_URL="${WEBHOOK_URL:-http://localhost:5678/webhook-test/callback-request}"

curl -sS -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  --data @"$(dirname "$0")/sample-payload.json"
echo
