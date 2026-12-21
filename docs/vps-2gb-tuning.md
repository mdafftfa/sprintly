# Tuning VPS 2 GB RAM / 1 CPU

Target: ratusan akun terdaftar dengan puluhan pengguna aktif bersamaan. Bukan
untuk ratusan request berat yang benar-benar bersamaan.

## 1. Environment Laravel

Di `.env` produksi:

```env
APP_ENV=production
APP_DEBUG=false
CACHE_STORE=file
SESSION_DRIVER=file
QUEUE_CONNECTION=sync
LOG_CHANNEL=daily
GITEA_CONNECT_TIMEOUT=2
GITEA_TIMEOUT=5
GITEA_PROFILE_CACHE_TTL=120
GITEA_REPO_CACHE_TTL=120
GITEA_FAILURE_CACHE_TTL=30
```

Setelah mengubah `.env`:

```bash
php artisan optimize
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

Jangan jalankan `npm run dev` di VPS. Pakai aset hasil `npm run build`.

## 2. Docker / FrankenPHP

Repo sudah memakai satu proses FrankenPHP. Batasi container:

```yaml
services:
  app:
    mem_limit: 768m
    cpus: "1.0"
  db:
    mem_limit: 768m
    cpus: "0.8"
```

Sisakan sekitar 400–500 MB untuk OS, cache, dan lonjakan sementara.

## 3. PHP-FPM (jika tidak memakai Docker)

```ini
pm = dynamic
pm.max_children = 10
pm.start_servers = 2
pm.min_spare_servers = 2
pm.max_spare_servers = 4
pm.max_requests = 500
memory_limit = 192M
```

Dengan 10 worker dan rata-rata 60–90 MB per worker, PHP memakai sekitar
600–900 MB. Jangan isi `pm.max_children` terlalu besar.

## 4. PostgreSQL

Untuk RAM 2 GB:

```conf
shared_buffers = 256MB
effective_cache_size = 768MB
work_mem = 4MB
maintenance_work_mem = 64MB
max_connections = 30
```

## 5. Yang sudah dilakukan aplikasi

- Request profil ke Gitea di-cache 120 detik.
- Request statistik repo workspace ke Gitea di-cache 120 detik.
- Kegagalan Gitea di-cache 30 detik agar tidak menunggu berulang.
- Timeout koneksi Gitea 2 detik dan timeout request 5 detik.
- Cache dan session default memakai file, bukan database.
- OPcache diaktifkan di image Docker.
- Scheduler hanya berjalan sekali sehari dan sebulan sekali.

## 6. Batas realistis

2 GB / 1 core dapat melayani ratusan pengguna terdaftar dan puluhan pengguna
aktif bersamaan untuk aplikasi ini. Jika ada ratusan pengguna mengirim request
berat tepat bersamaan, VPS perlu upgrade CPU/RAM. Ukur dengan `htop`, log slow
request, dan endpoint `/api/health`.
