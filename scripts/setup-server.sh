#!/bin/bash
# Run this ONCE on your server to set up Docker and swap

set -e

echo "=== Mind Mix Server Setup ==="

# Setup swap (2GB)
echo "Setting up 2GB swap..."
if [ ! -f /swapfile ]; then
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' | tee -a /etc/fstab
    echo "✅ Swap created"
else
    echo "⏭️  Swap already exists"
fi

# Install Docker
echo "Installing Docker..."
if ! command -v docker &>/dev/null; then
    apt-get update
    apt-get install -y ca-certificates curl
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc

    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
      $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
      tee /etc/apt/sources.list.d/docker.list > /dev/null

    apt-get update
    apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
    echo "✅ Docker installed"
else
    echo "⏭️  Docker already installed"
fi

# Create app directory
mkdir -p /opt/mind-mix/data

echo ""
echo "Setup complete! Next steps:"
echo "1. git clone your repo to /opt/mind-mix"
echo "2. cd /opt/mind-mix && cp .env.example .env (edit with your Qwen API key)"
echo "3. docker compose up -d"
