# Gallery — Self-Hosted Personal Cloud & Photo Timeline

Lightweight, production-ready Google Photos alternative built for a **4 GB RAM / 2 TB HDD Ubuntu server** behind **Nginx**, **Tailscale**, and **Cloudflare Tunnel**.

Uses your existing infrastructure without replacing it:
- **Storage Mount:** `/mnt/storage/cloud`
- **FileBackend API:** FileBrowser (`http://127.0.0.1:8080` → proxied at `/api/`)
- **Optional Auth / Metadata DB:** PocketBase (`http://127.0.0.1:8090` → proxied at `/pb/`)
- **Web Server:** Nginx serving `/var/www/hyperion-cloud/`

Zero server-side AI/ML or transcoding dependencies — thumbnails and media stream directly via `/api/raw{path}?auth={token}` and uploads stream with `proxy_request_buffering off`.

---

## Monorepo Structure

```text
Gallery/
├── web/                  # React + Vite + Tailwind CSS + lucide-react
├── mobile/               # Expo / React Native companion app (Android & iOS)
├── nginx/gallery.conf    # Nginx reverse-proxy snippet (client_max_body_size 10G)
├── deploy.sh             # Ubuntu Git pull -> build -> deploy script
└── README.md
```

---

## 1. Web App (`/web`)

### Local Development
```bash
cd web
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api` → `127.0.0.1:8080` and `/pb` → `127.0.0.1:8090` (configurable via `.env`).

### Production Build
```bash
cd web
npm install
npm run build
```
Outputs static files to `web/dist/`.

---

## 2. Mobile App (`/mobile`)

### Local Run (Expo)
```bash
cd mobile
cp .env.example .env
npm install
npx expo start
```

### Fast Android APK Build (EAS)
```bash
npm install -g eas-cli
cd mobile
eas build -p android --profile preview
```

### First-Launch Connection
On first launch, enter either:
- **Tailscale:** `http://100.122.101.113`
- **Cloudflare Tunnel:** `https://your-tunnel.trycloudflare.com`

Tap **Verify & Continue** to confirm `/api/resources/` responds, then sign in. JWT tokens are stored securely in `expo-secure-store`.

---

## 3. Ubuntu Server Setup (Nginx + Deploy)

### Install Nginx config
```bash
sudo cp nginx/gallery.conf /etc/nginx/sites-available/gallery
sudo ln -sf /etc/nginx/sites-available/gallery /etc/nginx/sites-enabled/gallery
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

### Deploy Updates
```bash
chmod +x deploy.sh
./deploy.sh main
```

This pulls the latest changes from GitHub, builds `/web`, copies `dist/` to `/var/www/hyperion-cloud/` owned by `www-data`, tests Nginx, and reloads cleanly.

---

## 4. Testing Checklist

- [ ] **Auth (Web & Mobile):** Login against FileBrowser `/api/login` succeeds; token persists after refresh/app restart.
- [ ] **Server URL Switching:** Works both on same-origin Nginx (`/`), Tailscale IP (`http://100.122.101.113`), and Cloudflare Tunnel HTTPS URL.
- [ ] **Photos Timeline:** Images & videos (`jpg, jpeg, png, webp, gif, heic, avif, mp4, mov, webm`) group under `Today`, `Yesterday`, and `en-IN` formatted dates.
- [ ] **Lightbox:** Zoom/pan, left/right navigation, video playback, metadata panel, Favorite, Add to Album, Download, Share, and Delete.
- [ ] **Files Manager:** Folder navigation with breadcrumbs, create folder, multi-file upload with progress bar, rename, delete, search, and type filter.
- [ ] **Albums & Favorites:** Virtual collections work locally without duplicating files; optional PocketBase toggle is available in Login & Settings.
- [ ] **Mobile Backup:** Pick photos/videos or queue recent 20 camera roll items to `/CameraBackup/YYYY/MM/`, view progress, retry failures, and enforce Wi-Fi/Tailscale-only uploads.
- [ ] **Large Uploads:** Upload a >1 GB video through Nginx (`client_max_body_size 10G`, `proxy_request_buffering off`) without RAM spikes on the 4 GB server.
