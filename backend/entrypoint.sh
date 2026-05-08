#!/bin/sh
set -e

# ── Detecta Codespace ─────────────────────────────────────────────────────────
if [ -n "$CODESPACE_NAME" ] && [ -n "$GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN" ]; then
    echo "🌐 Codespace detectado!"
    export CORS_ORIGIN="https://${CODESPACE_NAME}-443.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
    echo "   CORS_ORIGIN=${CORS_ORIGIN}"
fi

echo "⏳ Gerando o Prisma client..."
npm run db:generate

echo "⏳ Sincronizando a base de dados..."

if [ "$NODE_ENV" = "development" ]; then
    echo "--- AMBIENTE DE DESENVOLVIMENTO ---"
    npx prisma migrate reset --force
    npx prisma migrate dev --name init
    echo "🚀 Iniciando servidor em modo desenvolvimento..."
    npm run dev
else
    echo "--- AMBIENTE DE PRODUÇÃO ---"
    npx prisma migrate deploy
    npm run build
    echo "🚀 Iniciando servidor em modo produção..."
    npm run prod
fi