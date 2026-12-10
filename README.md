# AGSATU Task Manager

Aplikasi manajemen pekerjaan tim berbasis workspace, dengan board Kanban, dokumentasi, pelacakan waktu, dan integrasi Gitea. Project ini dikembangkan sebagai aplikasi web full-stack menggunakan Laravel dan React.

## Fitur

- Workspace dengan anggota dan undangan.
- Board Kanban dengan list, card, drag-and-drop, label, checklist, komentar, dan aktivitas.
- Penugasan card, prioritas, dan tenggat.
- Arsip untuk board dan card.
- Dokumentasi Markdown per workspace.
- Timer dan laporan waktu kerja.
- Integrasi Gitea untuk login OAuth, repository, issue, commit, import issue, dan webhook.
- Notifikasi in-app untuk aktivitas workspace.
- Login email/password dan Gitea. Registrasi email/password dinonaktifkan secara default.

## Teknologi

| Area | Teknologi |
| --- | --- |
| Backend | PHP 8.3+, Laravel 13 |
| Frontend | React 19, TypeScript, Inertia.js 3 |
| Styling | Tailwind CSS 4 |
| Bundler | Vite+ |
| Database | SQLite (default) atau PostgreSQL |
| Testing | Pest |
| Integrasi | Gitea REST API dan OAuth |

## Struktur proyek

```text
sprintly/
├── app/                  # Controller, model, service, middleware, dan kode backend
├── bootstrap/            # Bootstrap aplikasi Laravel
├── config/               # Konfigurasi aplikasi dan integrasi
├── database/
│   ├── factories/
│   ├── migrations/
│   └── seeders/
├── resources/js/
│   ├── components/       # Komponen React
│   ├── pages/            # Halaman Inertia
│   ├── layouts/
│   └── types/
├── routes/                # Route web dan API
├── tests/                 # Feature dan unit tests Pest
├── artisan
├── composer.json
└── package.json
```

## Persyaratan

- PHP 8.3 atau lebih baru dengan ekstensi Laravel dan PDO database yang digunakan.
- Composer.
- Node.js dan npm.
- SQLite atau PostgreSQL.

## Menjalankan secara lokal

Jalankan perintah berikut dari direktori `sprintly/`:

```bash
composer install
npm install
cp .env.example .env
touch database/database.sqlite
php artisan key:generate
php artisan migrate
```

Konfigurasi `.env` bawaan menggunakan SQLite:

```dotenv
DB_CONNECTION=sqlite
```

Jalankan Laravel:

```bash
php artisan serve
```

Jalankan Vite di terminal lain:

```bash
npm run dev
```

Buka URL yang ditampilkan oleh `php artisan serve`, biasanya `http://127.0.0.1:8000`.

### PostgreSQL

Untuk memakai PostgreSQL, ubah konfigurasi database di `.env`, lalu jalankan migrasi:

```dotenv
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=sprintly
DB_USERNAME=postgres
DB_PASSWORD=
```

```bash
php artisan migrate
```

## Konfigurasi Gitea

Tambahkan pengaturan berikut ke `.env` jika menggunakan OAuth, webhook, atau menyimpan personal access token (PAT):

```dotenv
GITEA_BASE_URL=https://gitea.example.com
GITEA_OAUTH_CLIENT_ID=
GITEA_OAUTH_CLIENT_SECRET=
GITEA_OAUTH_REDIRECT_URI=http://127.0.0.1:8000/api/gitea/callback
GITEA_WEBHOOK_SECRET=
PAT_ENCRYPTION_KEY=
BACKEND_URL=http://127.0.0.1:8000
FRONTEND_URL=http://127.0.0.1:8000
```

Daftarkan URL callback yang sama di aplikasi OAuth Gitea. Untuk deployment, sesuaikan URL di atas dengan domain publik aplikasi. `PAT_ENCRYPTION_KEY` harus berupa 32 byte dalam format hex (64 karakter). Buat key acak dengan:

```bash
php -r 'echo bin2hex(random_bytes(32)), PHP_EOL;'
```

Jangan commit file `.env` atau membagikan secret Gitea/JWT/PAT.

### Pengaturan autentikasi

```dotenv
ALLOW_REGISTRATION=false
ALLOW_PASSWORD_LOGIN=true
JWT_EXPIRES_IN=7d
```

`JWT_SECRET` dapat diatur tersendiri. Jika tidak diatur, aplikasi menggunakan `APP_KEY`.

## Role

Role akun global yang tersedia:

- **Super Admin** — akses penuh sesuai permission role.
- **Admin** — pengelolaan workspace dan konten.
- **Member** — akses anggota standar.

Role workspace berbeda dari role akun global. **Owner** adalah pemilik workspace, sedangkan anggota workspace memiliki role **Admin** atau **Member**.

## Data demo

Seeder membuat data demo untuk development. Jalankan:

```bash
php artisan db:seed
```

Seeder akan menghapus data aplikasi yang sudah ada sebelum membuat ulang data demo. Akun demo lokal menggunakan password `password123`; jangan gunakan kredensial tersebut di lingkungan production.

## Testing dan pemeriksaan

```bash
# Seluruh tes
php artisan test

# Pemeriksaan tipe TypeScript
npm run types:check

# Build frontend
npm run build

# Format, lint, dan type check frontend
npm run check
```

## Route utama

| Path | Kegunaan |
| --- | --- |
| `/` | Landing page |
| `/login` | Login |
| `/register` | Pendaftaran melalui Gitea |
| `/dashboard` | Daftar workspace dan board |
| `/settings` | Pengaturan akun dan Gitea |
| `/board/{boardId}` | Halaman board |
| `/wiki/{workspaceId}` | Dokumentasi workspace |
| `/api/health` | Health check API |

API menggunakan prefix `/api`; endpoint aplikasi yang memerlukan autentikasi dilindungi JWT.

## Lisensi

Internal AGSATU — dikembangkan untuk keperluan Kerja Praktik.
