# AGSATU Task Manager — Backend

REST API untuk aplikasi task manager (Trello-like) dengan integrasi Gitea, dibangun dengan Express + Prisma + PostgreSQL.

## Tech Stack

- **Runtime**: Node.js + Express
- **Database**: PostgreSQL via Prisma ORM
- **Auth**: JWT + bcrypt, plus OAuth2 ke Gitea instance perusahaan
- **File upload**: Multer (avatar, disimpan lokal di `uploads/`)
- **Email**: Nodemailer (fallback ke console log kalau SMTP belum dikonfigurasi)

## Fitur

- **Auth**: register/login manual, login/register via akun Gitea (OAuth2), lupa password (email reset link), rate limiting di endpoint sensitif
- **Workspace**: CRUD, invite member dengan autocomplete pencarian user, alur accept/decline undangan, role owner/admin/member
- **Board & List & Card**: drag-and-drop (dnd-kit), due date, priority, assignee, label, checklist/subtask, komentar, search & filter (debounced)
- **Activity log**: timeline per-card (siapa ngapain kapan), termasuk event otomatis dari webhook Gitea
- **Integrasi Gitea** (1 workspace = 1 repo):
  - Link card ke issue Gitea (pilih issue yang ada atau buat baru langsung dari card)
  - Import banyak issue sekaligus jadi card baru
  - Auto-register webhook saat workspace connect ke repo
  - Push tracker — histori push commit muncul di board
  - PAT terenkripsi (AES-256-GCM) buat akses API Gitea atas nama user
- **Foto profil**: upload dengan crop (frontend), disimpan di backend

## Struktur Folder

> Folder ini adalah salah satu workspace dari monorepo di root repo. Dependency
di-install dari **root** (`npm install` / `npm run setup`) dan di-hoist ke
`node_modules` root — jangan jalankan `npm install` di dalam folder ini.

```
backend/
├── prisma/
│   ├── schema.prisma       # Skema database
│   └── seed.js             # Data awal (opsional)
├── src/
│   ├── config/             # env.js, prisma client
│   ├── controllers/        # Handler tiap route
│   ├── middlewares/        # auth, upload, rateLimit, errorHandler, validate
│   ├── routes/             # Definisi endpoint per resource
│   ├── services/           # Business logic (dipisah dari controller)
│   ├── utils/               # jwt, crypto, apiError, mailer, avatarStorage
│   └── validators/         # express-validator schema per resource
├── uploads/                # Avatar user (di-gitignore, dibuat otomatis)
└── .env                    # Konfigurasi lokal (JANGAN di-commit)
```

## Setup dari Nol

### 1. Install dependency (dari root repo)

Semua dependency (backend + frontend) di-install sekali dari root monorepo:

```bash
# dijalankan dari root repo (folder yang memuat package.json root)
npm run setup    # npm install + generate Prisma Client
```

Dependency backend ikut ter-install lewat npm workspaces ke `node_modules` root,
jadi tidak perlu `npm install` terpisah di folder ini. Langkah-langkah di bawah
ini dijalankan dari dalam folder `backend/`.

### 2. Siapkan database PostgreSQL

Buat database baru (lokal atau Supabase/managed lainnya), lalu isi `DATABASE_URL` di `.env` (lihat langkah 3).

### 3. Konfigurasi environment variables

```bash
cp .env.example .env
```

Isi tiap variabel sesuai tabel di bawah. Yang **wajib** diisi supaya server bisa nyala: `DATABASE_URL`, `JWT_SECRET`, `PAT_ENCRYPTION_KEY`.

| Variabel                                              | Wajib?                  | Keterangan                                                                                                                                                                                    |
| ----------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                                                | -                       | Default `5000`                                                                                                                                                                                |
| `NODE_ENV`                                            | -                       | `development` / `production`                                                                                                                                                                  |
| `BACKEND_URL`                                         | Wajib untuk fitur Gitea | URL publik backend ini. **Harus bisa diakses dari server Gitea**, bukan `localhost` — kalau dev lokal, pakai tunnel (ngrok/devtunnels) dan pastikan visibility-nya **Public**, bukan Private. |
| `DATABASE_URL`                                        | **Wajib**               | Connection string PostgreSQL                                                                                                                                                                  |
| `JWT_SECRET`                                          | **Wajib**               | String rahasia buat sign JWT. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`                                                                            |
| `JWT_EXPIRES_IN`                                      | -                       | Default `7d`                                                                                                                                                                                  |
| `GITEA_BASE_URL`                                      | Untuk fitur Gitea       | URL instance Gitea, mis. `https://gitea.agsatu.net`                                                                                                                                           |
| `GITEA_WEBHOOK_SECRET`                                | Disarankan              | Secret buat verifikasi HMAC webhook. Generate sama seperti `JWT_SECRET`. Kalau kosong, webhook tetap jalan tapi tanpa verifikasi signature.                                                   |
| `GITEA_OAUTH_CLIENT_ID` / `_SECRET` / `_REDIRECT_URI` | Untuk login via Gitea   | Lihat bagian "Setup Gitea OAuth App" di bawah                                                                                                                                                 |
| `SMTP_HOST` / `_PORT` / `_USER` / `_PASS` / `_FROM`   | Opsional                | Buat kirim email reset password beneran. Kalau kosong, link reset cuma muncul di **console log backend** (cukup buat testing)                                                                 |
| `PAT_ENCRYPTION_KEY`                                  | **Wajib**               | 32-byte hex buat enkripsi PAT Gitea user. Generate sama seperti `JWT_SECRET`. **Jangan diganti setelah ada user yang connect PAT** — PAT lama nggak akan bisa di-decrypt lagi.                |
| `FRONTEND_URL`                                        | Wajib                   | URL frontend, dipakai buat CORS dan link di email                                                                                                                                             |

### 4. Migrasi database

```bash
npx prisma migrate dev
```

### 5. Jalankan server

```bash
npm run dev
```

## Setup Integrasi Gitea

Aplikasi ini pakai 2 mekanisme Gitea yang **berbeda tujuan**, jangan sampai ketuker:

### A. Personal Access Token (PAT) — buat akses API atas nama user

Tiap user connect PAT-nya sendiri lewat halaman **Settings** di aplikasi. PAT ini dipakai buat: link card ke issue, import issue, list repo, dll — semua request ke Gitea API atas nama user itu.

### B. OAuth2 App — buat login/register pakai akun Gitea

Beda dari PAT di atas. Setup sekali di level aplikasi (bukan per-user):

1. Login sebagai admin di Gitea, buka `/user/settings/applications` (atau instance admin panel)
2. Buat OAuth2 Application baru, isi **Redirect URI** persis sama dengan `GITEA_OAUTH_REDIRECT_URI` di `.env`, contoh: `https://your-backend-url/api/auth/gitea/callback`
3. Copot Client ID & Client Secret yang dikasih, isi ke `.env`

### C. Menghubungkan Workspace ke Repo

Sejak refactor terakhir, **1 workspace = 1 repo Gitea** (bukan per-card lagi). Admin/owner workspace buka Dashboard, klik status "Belum terhubung ke Gitea" di kartu workspace, pilih repo dari daftar (diambil dari PAT admin tersebut). Webhook otomatis kedaftar saat itu juga.

### D. Kalau webhook gagal (401 / gagal delivery)

- **401 Unauthorized**: `GITEA_WEBHOOK_SECRET` di `.env` beda dengan secret yang ke-set di webhook Gitea. Hapus webhook lama, ganti `.env`, lalu putuskan & hubungkan ulang repo dari Dashboard supaya webhook baru terdaftar dengan secret yang benar.
- **Gagal total / connection refused**: `BACKEND_URL` nggak bisa diakses dari luar. Cek lagi apakah tunnel-nya publik dan masih aktif.
- Cek detail error di Gitea: `Repo → Settings → Webhooks → klik webhook-nya → Recent Deliveries`.

## Migrasi Database (riwayat)

Kalau clone project ini dan database masih kosong, cukup `npx prisma migrate dev` sekali, semua migrasi bakal jalan berurutan otomatis. Beberapa migrasi penting yang pernah ditambahkan:

- `invite_status_gitea_oauth_push_tracker` — status pending/accepted di invite, field OAuth Gitea, tabel push event
- `password_reset_and_rate_limit` — token reset password
- `checklist_items_and_permission_fixes` — tabel checklist, perbaikan permission hapus list/komentar
- `workspace_gitea_repo_link` — field repo Gitea di level workspace

## Keamanan

- Password di-hash pakai bcrypt (12 rounds)
- PAT Gitea dienkripsi AES-256-GCM sebelum disimpan
- Rate limiting di endpoint login/register/reset-password (in-memory, per IP)
- Permission role: `member` biasa **tidak bisa** hapus board/list (destruktif → wajib admin/owner) atau hapus komentar orang lain (hanya penulis atau admin/owner)
- Webhook Gitea diverifikasi pakai HMAC signature (kalau `GITEA_WEBHOOK_SECRET` diisi)

## Yang Belum Ada (known limitations)

- Belum ada automated test — semua fitur sejauh ini divalidasi manual
- Belum ada real-time update (WebSocket) — perubahan dari user lain butuh refresh manual
- Belum ada verifikasi kepemilikan email saat register manual
- Push tracker & activity log cuma nyimpen di database, belum ada retention/cleanup policy buat data lama
- Rate limiter in-memory — kalau nanti backend di-deploy multi-instance, perlu diganti ke store bersama (mis. Redis)

## Setup dengan Docker

Cara tercepat menjalankan PostgreSQL + backend tanpa install Postgres manual. Cukup 3 command, dijalankan dari **root project**:

```bash
# 1. Buat file env backend kalau belum ada, lalu isi minimal DATABASE_URL, JWT_SECRET, PAT_ENCRYPTION_KEY
cp backend/.env.example backend/.env && $EDITOR backend/.env

# 2. Build image backend + jalankan PostgreSQL dan backend
docker compose up --build

# 3. Cek backend dari host (terminal lain)
curl http://localhost:5000/api/health
```

Catatan:

- Build context Docker ada di **root monorepo**, bukan `backend/` — dependency backend di-install lewat npm workspaces dari `package-lock.json` root (lihat `backend/Dockerfile`). Jalankan `docker compose` dari root.
- Frontend **tidak** di-containerize. Biarkan Vite jalan manual di host (`npm run dev:frontend` dari root) supaya hot-reload tetap cepat.
- Migrasi dijalankan otomatis setiap container backend start (`npx prisma migrate deploy`), jadi tidak perlu jalanin `prisma migrate dev` manual untuk setup Docker.
- `DATABASE_URL` di `backend/.env` menunjuk ke PostgreSQL host (`localhost`). Di dalam container, nilai itu di-override oleh `docker-compose.yml` supaya menunjuk ke service `db`.
- PostgreSQL container di-publish ke `127.0.0.1:5433` (bukan 5432) supaya tidak bentrok dengan PostgreSQL yang sudah jalan di host. Ubah lewat env `POSTGRES_HOST_PORT` kalau perlu.
- Database container ini **terpisah** dari database host, dan autentikasi password dimatikan (dev-only, akses dibatasi ke loopback).
- Hentikan dengan `docker compose down`. Tambahkan `-v` kalau mau ikut menghapus data database container.
