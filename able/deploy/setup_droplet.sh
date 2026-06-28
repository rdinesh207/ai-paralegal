#!/usr/bin/env bash
# One-shot bootstrap for a fresh Ubuntu 22.04 DigitalOcean Droplet (4GB RAM).
# Run as root: bash setup_droplet.sh YOUR_GITHUB_REPO_URL
set -euo pipefail

REPO_URL="${1:-}"
INSTALL_DIR="/opt/able"

echo "==> Updating system packages"
apt-get update -qq && apt-get upgrade -y -qq

echo "==> Installing Docker"
apt-get install -y -qq ca-certificates curl gnupg
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update -qq
apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
systemctl enable docker
systemctl start docker

echo "==> Cloning repository"
mkdir -p "$INSTALL_DIR"
if [ -n "$REPO_URL" ]; then
  git clone "$REPO_URL" "$INSTALL_DIR/repo"
  cd "$INSTALL_DIR/repo"
  git checkout deploy/digitalocean
else
  echo "No repo URL provided — clone manually into $INSTALL_DIR/repo"
  exit 1
fi

echo "==> Creating .env"
cp able/.env.example able/.env
echo ""
echo "ACTION REQUIRED: Edit able/.env and add your GEMINI_API_KEY"
echo "  nano $INSTALL_DIR/repo/able/.env"
echo ""
echo "Then run:"
echo "  cd $INSTALL_DIR/repo/able && docker compose up -d --build"
