#!/usr/bin/env bash
set -euo pipefail

# Gallery Ubuntu Deployment Script
# Pulls latest code from GitHub, builds /web, and deploys static dist/ to Nginx webroot.

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WEB_DIR="${REPO_DIR}/web"
DEPLOY_DIR="/var/www/hyperion-cloud"
BRANCH="${1:-main}"

echo "==> Pulling latest changes (${BRANCH})..."
git -C "${REPO_DIR}" fetch --all --prune
git -C "${REPO_DIR}" checkout "${BRANCH}"
git -C "${REPO_DIR}" pull --ff-only origin "${BRANCH}"

echo "==> Installing web dependencies..."
cd "${WEB_DIR}"
if [ -f package-lock.json ]; then
  npm ci --no-audit --no-fund
else
  npm install --no-audit --no-fund
fi

echo "==> Building static production bundle..."
npm run build

echo "==> Deploying dist/ to ${DEPLOY_DIR}..."
sudo mkdir -p "${DEPLOY_DIR}"
sudo rm -rf "${DEPLOY_DIR:?}/"*
sudo cp -r "${WEB_DIR}/dist/"* "${DEPLOY_DIR}/"
sudo chown -R www-data:www-data "${DEPLOY_DIR}"
sudo find "${DEPLOY_DIR}" -type d -exec chmod 755 {} \;
sudo find "${DEPLOY_DIR}" -type f -exec chmod 644 {} \;

echo "==> Reloading Nginx..."
sudo nginx -t
sudo systemctl reload nginx

echo "==> Done! Gallery deployed to ${DEPLOY_DIR}"
