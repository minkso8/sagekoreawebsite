#!/usr/bin/env bash
set -euo pipefail

# Usage:
#   sudo bash deploy/scripts/setup_ubuntu.sh <domain> <repo_url> [ssl_email]
# Example:
#   sudo bash deploy/scripts/setup_ubuntu.sh sagekorea.com https://github.com/minkso8/sagekoreawebsite.git admin@sagekorea.com

DOMAIN="${1:-sagekorea.com}"
REPO_URL="${2:-https://github.com/minkso8/sagekoreawebsite.git}"
SSL_EMAIL="${3:-}"

APP_DIR="/srv/sagewebsite"
APP_USER="www-data"
APP_GROUP="www-data"

echo "[1/9] Installing system packages..."
apt update
apt install -y git nginx python3-venv python3-pip nodejs npm

echo "[2/9] Preparing app directory..."
mkdir -p /srv
if [ ! -d "$APP_DIR/.git" ]; then
  git clone "$REPO_URL" "$APP_DIR"
else
  git -C "$APP_DIR" pull --ff-only
fi

echo "[3/9] Installing Node dependencies..."
cd "$APP_DIR"
npm ci

echo "[4/9] Preparing runtime folders and env..."
mkdir -p data uploads
if [ ! -f .env ]; then
  cp .env.example .env
fi
chown -R "$APP_USER:$APP_GROUP" "$APP_DIR"

echo "[5/9] Setting up Django admin runtime..."
cd "$APP_DIR/django_admin"
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt gunicorn
python manage.py migrate
python manage.py collectstatic --noinput

echo "[6/9] Writing systemd units..."
cat >/etc/systemd/system/sage-node.service <<EOF
[Unit]
Description=SAGE KOREA Node App
After=network.target

[Service]
Type=simple
User=$APP_USER
Group=$APP_GROUP
WorkingDirectory=$APP_DIR
Environment=NODE_ENV=production
EnvironmentFile=-$APP_DIR/.env
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

cat >/etc/systemd/system/sage-django.service <<EOF
[Unit]
Description=SAGE KOREA Django Admin
After=network.target

[Service]
Type=simple
User=$APP_USER
Group=$APP_GROUP
WorkingDirectory=$APP_DIR/django_admin
Environment=DJANGO_SETTINGS_MODULE=sage_admin.settings
Environment=DJANGO_DEBUG=false
Environment=DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost,admin.$DOMAIN
ExecStart=$APP_DIR/django_admin/.venv/bin/gunicorn --workers 2 --bind 127.0.0.1:8000 sage_admin.wsgi:application
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

echo "[7/9] Writing Nginx config..."
cat >/etc/nginx/sites-available/sagekorea.conf <<EOF
server {
    listen 80;
    server_name $DOMAIN www.$DOMAIN;

    client_max_body_size 30M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}

server {
    listen 80;
    server_name admin.$DOMAIN;

    location /static/ {
        alias $APP_DIR/django_admin/staticfiles/;
    }

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF

ln -sf /etc/nginx/sites-available/sagekorea.conf /etc/nginx/sites-enabled/sagekorea.conf
rm -f /etc/nginx/sites-enabled/default
nginx -t

echo "[8/9] Starting services..."
systemctl daemon-reload
systemctl enable --now sage-node sage-django nginx
systemctl restart sage-node sage-django nginx

echo "[9/9] Optional HTTPS setup..."
if [ -n "$SSL_EMAIL" ]; then
  apt install -y certbot python3-certbot-nginx
  certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" -d "admin.$DOMAIN" -m "$SSL_EMAIL" --agree-tos --no-eff-email --redirect
  echo "HTTPS enabled for $DOMAIN / www.$DOMAIN / admin.$DOMAIN"
else
  echo "SSL email not provided. Skipping certbot."
  echo "Run later:"
  echo "  sudo certbot --nginx -d $DOMAIN -d www.$DOMAIN -d admin.$DOMAIN -m <EMAIL> --agree-tos --no-eff-email --redirect"
fi

echo
echo "Done."
echo "Main site:  http://$DOMAIN"
echo "Admin site: http://admin.$DOMAIN/admin/"
