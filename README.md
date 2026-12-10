# Sprintly

Sprintly adalah aplikasi manajemen pekerjaan tim berbasis workspace. Aplikasi ini menggabungkan board Kanban, dokumentasi, pelacakan waktu, dan integrasi Gitea dalam satu tempat.

## Fitur

- Workspace, board, list, card, label, komentar, dan checklist.
- Undangan anggota serta pengaturan akses per workspace.
- Dokumentasi Markdown per workspace.
- Pelacakan dan laporan waktu kerja.
- Integrasi Gitea: login OAuth, repository, issue, commit, dan webhook.
- Arsip untuk board dan card.
- Login dengan email/password atau Gitea. Registrasi akun biasa dinonaktifkan secara default.

## Teknologi

- PHP 8.3+ dan Laravel 13
- React 19, TypeScript, Inertia.js 3
- Tailwind CSS 4 dan Vite+
- SQLite secara default; PostgreSQL juga didukung

## Persyaratan

- PHP 8.3 atau lebih baru dengan ekstensi yang dibutuhkan Laravel dan PDO untuk database pilihan.
- Composer
- Node.js dan npm
- SQLite atau server database yang dikonfigurasi

## Menjalankan secara lokal

Jalankan perintah berikut dari direktori proyek:

```bash
composer install
cp .env.example .env
touch database/database.sqlite
php artisan key:generate
php artisan migrate
npm install
```

Pastikan `.env` menggunakan SQLite untuk setup default:

```dotenv
DB_CONNECTION=sqlite
```

Jalankan aplikasi Laravel:

```bash
php artisan serve
```

Di terminal lain, jalankan Vite:

```bash
npm run dev
```

Buka alamat aplikasi yang ditampilkan oleh `php artisan serve` (biasanya `http://127.0.0.1:8000`).

Untuk memakai PostgreSQL, ubah `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, dan `DB_PASSWORD` di `.env`, lalu jalankan migrasi.

## Konfigurasi Gitea

Tambahkan konfigurasi berikut ke `.env` jika menggunakan OAuth, webhook, atau personal access token (PAT):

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

Daftarkan URL callback yang sama di konfigurasi OAuth Gitea. `PAT_ENCRYPTION_KEY` harus berupa 32 byte dalam format hex (64 karakter); buat nilai acak dengan:

```bash
php -r 'echo bin2hex(random_bytes(32)), PHP_EOL;'
```

Jangan membagikan atau memasukkan nilai rahasia `.env` ke Git.

Pengaturan autentikasi opsional:

```dotenv
ALLOW_REGISTRATION=false
ALLOW_PASSWORD_LOGIN=true
JWT_EXPIRES_IN=7d
```

`JWT_SECRET` dapat diatur tersendiri; jika kosong, aplikasi menggunakan `APP_KEY`.

## Role

Role akun global yang tersedia adalah **Super Admin**, **Admin**, dan **Member**. Di dalam workspace, **Owner** adalah pemilik workspace, sedangkan Admin dan Member menunjukkan akses anggota workspace.

## Perintah pengembangan

```bash
# Menjalankan tes
php artisan test

# Memeriksa tipe TypeScript
npm run types:check

# Membuat build frontend
npm run build

# Memeriksa format dan lint frontend
npm run check
```

## Struktur utama

- `app/` — kode backend Laravel, controller, model, dan service.
- `routes/` — route web dan API.
- `database/` — migrasi, factory, dan seeder.
- `resources/js/pages/` — halaman Inertia React.
- `resources/js/components/` — komponen React.
- `tests/` — tes Pest.
