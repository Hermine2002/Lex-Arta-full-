# Deploying LEX ARTA to a VPS with your own domain

The site is a Node.js app (TanStack Start). On a VPS it runs as one Node process
behind **Caddy**, which handles HTTPS certificates automatically. The admin panel
keeps its data in `data/admin-store.json` and uploaded images in `public/uploads/`,
so on a VPS everything works and is saved. On Vercel the admin panel is switched off
(it cannot save there) and the consultation form falls back to preparing an email.

Example values below: domain `lexarta.co`, server IP `203.0.113.10`, folder
`/var/www/lexarta`. Replace them with your own.

## 1. Rent the server

- Any VPS works (Hetzner CX22, DigitalOcean, Contabo…). 2 GB RAM is plenty.
- Choose **Ubuntu 24.04**. Add your SSH key when creating it.
- Note the server's **IPv4 address**.

## 2. Point the domain at the server (at your domain registrar)

In the registrar's **DNS settings**:

| Type | Name / Host | Value          |
| ---- | ----------- | -------------- |
| A    | `@`         | `203.0.113.10` |
| A    | `www`       | `203.0.113.10` |

- Delete any other **A**, **AAAA** or **CNAME** records for `@` and `www` (for example
  old Vercel ones).
- **Do not touch MX / TXT records**. They run the domain's email (`info@lexarta.co`).
- Changes usually work within minutes, sometimes up to a few hours.

## 3. Prepare the server (once)

Connect: `ssh root@203.0.113.10`, then:

```bash
apt update && apt upgrade -y
apt install -y git curl debian-keyring debian-archive-keyring apt-transport-https
# Node.js 22
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
# Caddy (web server with automatic HTTPS)
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
apt update && apt install -y caddy
# firewall: SSH + web only
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
# a user that runs the site
adduser --system --group --home /var/www/lexarta lexarta
```

## 4. Get the code and build it

```bash
git clone https://github.com/Hermine2002/Lex-Arta-full-.git /var/www/lexarta/app
cd /var/www/lexarta/app
npm ci
VITE_SITE_URL=https://lexarta.co NITRO_PRESET=node-server npm run build
mkdir -p data public/uploads
chown -R lexarta:lexarta /var/www/lexarta
```

- `NITRO_PRESET=node-server` is required: without it the build targets Cloudflare.
- `VITE_SITE_URL` is the site's public address (no trailing slash). It is used for the
  canonical tag of every page and for `https://lexarta.co/sitemap.xml`. Use the same
  value in every build.

## 5. Bring the admin data (recommended, before going live)

On a fresh server `/admin` shows **"Create your admin account"** to anyone who opens it
first. Either copy your existing data from your computer (keeps your admin account,
enquiries, page edits and uploads):

```bash
# run on YOUR computer, in the project folder
scp data/admin-store.json root@203.0.113.10:/var/www/lexarta/app/data/
scp -r public/uploads/. root@203.0.113.10:/var/www/lexarta/app/public/uploads/
# then on the server
chown -R lexarta:lexarta /var/www/lexarta/app/data /var/www/lexarta/app/public/uploads
```

…or open `https://lexarta.co/admin` yourself right after step 7 and create the owner
account immediately.

## 6. Run the site as a service

Create `/etc/systemd/system/lexarta.service`:

```ini
[Unit]
Description=LEX ARTA website
After=network.target

[Service]
User=lexarta
WorkingDirectory=/var/www/lexarta/app
Environment=NODE_ENV=production
Environment=HOST=127.0.0.1
Environment=PORT=3000
ExecStart=/usr/bin/node .output/server/index.mjs
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
systemctl daemon-reload
systemctl enable --now lexarta
systemctl status lexarta   # should say "active (running)"
```

## 7. HTTPS and the domain (Caddy)

Replace `/etc/caddy/Caddyfile` with:

```caddyfile
lexarta.co {
	encode gzip
	# images uploaded in the admin panel are served straight from disk
	handle /uploads/* {
		root * /var/www/lexarta/app/public
		file_server
	}
	handle {
		reverse_proxy 127.0.0.1:3000
	}
}

www.lexarta.co {
	redir https://lexarta.co{uri} permanent
}
```

```bash
systemctl reload caddy
```

Open `https://lexarta.co`: the certificate is issued automatically on the first visit
(the DNS from step 2 must already point at the server).

## 8. Updating the site later

After new commits are pushed to GitHub:

```bash
cd /var/www/lexarta/app
sudo -u lexarta git pull
sudo -u lexarta npm ci
sudo -u lexarta env VITE_SITE_URL=https://lexarta.co NITRO_PRESET=node-server npm run build
systemctl restart lexarta
```

`data/` and `public/uploads/` are git-ignored, so updates never overwrite admin edits.

## 9. Backups

Everything the admin panel changes lives in two folders. Copy them somewhere safe
regularly (or enable the VPS provider's automatic backups):

```bash
tar czf ~/lexarta-backup-$(date +%F).tgz -C /var/www/lexarta/app data public/uploads
```

## 10. Tell search engines

- Add the site in Google Search Console and submit `https://lexarta.co/sitemap.xml`.
- Optionally add the line `Sitemap: https://lexarta.co/sitemap.xml` to
  `public/robots.txt`.

## 11. Remove the Vercel deployment

Only after `https://lexarta.co` works on the new server:

- Vercel → project **lex-arta-full** (and the second project **lex-arta-full-vkw1**, if
  still there) → **Settings** → **General** → **Delete Project**.
- If the domain had been added in Vercel, remove it there too
  (**Settings → Domains**).
- Optionally disconnect Vercel from GitHub (GitHub → Settings → Applications), so
  pushes stop triggering Vercel builds.
