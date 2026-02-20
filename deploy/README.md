# Production Deploy (Ubuntu + Nginx)

This project includes an automated server setup script:

- `deploy/scripts/setup_ubuntu.sh`

It configures:

- Node app service (`sage-node`) on `127.0.0.1:3000`
- Django admin service (`sage-django`) on `127.0.0.1:8000`
- Nginx reverse proxy for:
  - `sagekorea.com`, `www.sagekorea.com` -> Node app
  - `admin.sagekorea.com` -> Django admin

## 1) DNS first

Point these A records to your server public IP:

- `sagekorea.com`
- `www.sagekorea.com`
- `admin.sagekorea.com`

## 2) Run on server

```bash
sudo bash /srv/sagewebsite/deploy/scripts/setup_ubuntu.sh sagekorea.com https://github.com/minkso8/sagekoreawebsite.git admin@sagekorea.com
```

If your project is already in `/srv/sagewebsite`, the script will `git pull`.

## 3) Check status

```bash
sudo systemctl status sage-node --no-pager
sudo systemctl status sage-django --no-pager
sudo systemctl status nginx --no-pager
```

## 4) Logs

```bash
sudo journalctl -u sage-node -n 100 --no-pager
sudo journalctl -u sage-django -n 100 --no-pager
```

## Notes

- `.env` is created from `.env.example` if missing. Fill real values in `/srv/sagewebsite/.env`.
- For this project, SMTP can be left empty if you do not want email sending.
- Uploaded files live in `/srv/sagewebsite/uploads`.
