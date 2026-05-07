#!/bin/bash
set -e

# Configuration
SERVER="root@your-server-ip"
REMOTE_DIR="/opt/mind-mix"

echo "🚀 Deploying mind-mix to server..."

# Build Docker image locally
echo "📦 Building Docker image..."
docker compose build

# Push to server
echo "📤 Transferring to server..."
rsync -avz --exclude node_modules --exclude .next --exclude data --exclude .git \
  ./ "$SERVER:$REMOTE_DIR/"

# Deploy on server
echo "🔧 Deploying on server..."
ssh "$SERVER" "cd $REMOTE_DIR && docker compose up -d --build && echo '✅ Deploy complete!'"

echo "✨ Done!"
