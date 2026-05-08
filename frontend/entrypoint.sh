#!/bin/sh
set -e

# ── Detecta se está no GitHub Codespaces ──────────────────────────────────────
if [ -n "$CODESPACE_NAME" ] && [ -n "$GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN" ]; then
    echo "🌐 Codespace detectado! Gerando URLs dinâmicas..."
    BASE_URL="https://${CODESPACE_NAME}-443.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
    BACKEND_INTERNAL="http://backend:5000"

    # Sobrescreve as variáveis de ambiente
    export NEXT_PUBLIC_API_URL="${BASE_URL}/backend"
    export NEXT_PUBLIC_SOCKET_URL="${BASE_URL}/backend"
    export NEXT_PRIVATE_API_URL="${BACKEND_INTERNAL}"
    export NEXTAUTH_URL="${BASE_URL}"

    echo "   NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}"
    echo "   NEXTAUTH_URL=${NEXTAUTH_URL}"
else
    echo "🏠 Ambiente local detectado. Usando variáveis do .env..."
fi

if [ "$NODE_ENV" = "development" ]; then
    echo "--- AMBIENTE DE DESENVOLVIMENTO ---"
    echo "🚀 Iniciando servidor em modo desenvolvimento..."
    npm run dev
else
    echo "--- AMBIENTE DE PRODUÇÃO ---"
    echo "⏳ Buildando o projecto..."
    npm run build
    echo "🚀 Iniciando servidor em modo produção..."
    npm run start
fi