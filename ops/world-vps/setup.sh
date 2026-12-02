#!/usr/bin/env bash
# One-time server setup for the world VPS. Run as root on the server. Idempotent.
set -euo pipefail
mkdir -p /opt/soji-world/{mysql,tls,data,backups}
cd /opt/soji-world
# Secrets: generated once on the server, kept only in /opt/soji-world/.env (mode 600).
if [ ! -f .env ]; then
  umask 077
  printf 'MARIADB_ROOT_PASSWORD=%s\nMARIADB_APP_PASSWORD=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" > .env
fi
# TLS for client connections (self-signed CA; the site connects with TLS required).
if [ ! -f tls/server-cert.pem ]; then
  cd tls
  openssl genrsa -out ca-key.pem 4096 2>/dev/null
  openssl req -x509 -new -nodes -key ca-key.pem -sha256 -days 3650 -subj "/CN=soji-world-ca" -out ca.pem
  openssl genrsa -out server-key.pem 4096 2>/dev/null
  openssl req -new -key server-key.pem -subj "/CN=world.sojistudio.com" -out server.csr
  printf 'subjectAltName=DNS:world.sojistudio.com,IP:%s\n' "$(curl -s -4 https://api.ipify.org)" > san.ext
  openssl x509 -req -in server.csr -CA ca.pem -CAkey ca-key.pem -CAcreateserial -out server-cert.pem -days 3650 -sha256 -extfile san.ext 2>/dev/null
  chown 999:999 server-key.pem server-cert.pem ca.pem; chmod 600 server-key.pem ca-key.pem
  cd ..
fi
# Unattended security updates and a little swap for safety.
DEBIAN_FRONTEND=noninteractive apt-get -qq update && DEBIAN_FRONTEND=noninteractive apt-get -qq install -y unattended-upgrades fail2ban >/dev/null
if ! swapon --show | grep -q swapfile; then fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab; fi
# SSH: keys only.
sed -i 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/' /etc/ssh/sshd_config && systemctl reload ssh || true
echo "setup ok"
