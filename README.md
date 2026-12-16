# Sprintly — AGSATU Task Manager

Aplikasi manajemen pekerjaan tim (task manager) untuk CV AGSATU Kediri. Berbasis **workspace** yang **tersinkron otomatis dari repo Gitea**, dengan board Kanban 4 status tetap, alur kerja card yang terkontrol, gate review berbasis CI/CD Gitea + persetujuan assignee, dokumentasi (wiki), notifikasi, arsip, dan audit trail.

Dikembangkan sebagai aplikasi full-stack Laravel + Inertia + React untuk keperluan **Kerja Praktik**.

---

## Fitur Utama

- **Sinkronisasi repo Gitea → workspace** (idempoten): 1 repo = 1 workspace; repo baru otomatis mendapat board `Sprint 1 - <nama repo>` dengan 4 status.
- **Board Kanban dengan 4 status tetap**: `To Do`, `In Progress`, `Review / Testing`, `Done` (tanpa tambah/ubah/hapus status, tanpa drag & drop).
- **Perpindahan status lewat halaman card** (tombol aksi), bukan drag & drop.
- **Gate Review (Gitea)**: card tertaut Gitea hanya boleh `Done` bila semua check CI sukses & semua reviewer PR menyetujui; otomatis kembali ke `In Progress` bila gagal.
- **Persetujuan assignee**: di tahap Review / Testing, assignee memberi **Setuju / Tidak setuju**. Semua setuju **atau** CI/CD lulus → boleh Done; ada yang menolak **atau** CI gagal → kembali ke In Progress. Persetujuan di-reset saat keluar Review.
- **Checklist ↔ commit Gitea**: tiap item checklist bisa ditautkan ke satu/beberapa commit (branch default repo) → item otomatis selesai.
- **Integrasi Gitea**: OAuth login, webhook (auto-import issue → card `To Do`), riwayat commit, sinkron issue/PR.
- **Wiki/doc** per workspace, **notifikasi** in-app, **arsip** (retensi otomatis 90 hari), **audit trail** global.
- **Manajemen pengguna** (khusus Superadmin): buat akun (kirim email verifikasi), ubah role, aktif/nonaktif, kirim ulang verifikasi.
- **Verifikasi email**: saat Superadmin menambah pengguna, pengguna memverifikasi email dan membuat password sendiri lewat tautan email.
- **Ingat saya (30 hari)** di halaman login; **Lupa password** → reset via email.

## Teknologi

| Area | Teknologi |
| --- | --- |
| Backend | PHP 8.5, Laravel 13 |
| Frontend | Inertia.js v3, React, TypeScript |
| Styling | Tailwind CSS v4, Radix UI, lucide-react |
| Bundler | Vite |
| Database | PostgreSQL (produksi), SQLite in-memory (test) |
| Auth | JWT (HS256) + Gitea OAuth 2.0 |
| Integrasi | Gitea REST API + Webhook (HMAC SHA-256) |
| Testing | Pest (Feature/API) |

---

## Persyaratan

- PHP 8.5 + Composer
- Node.js + npm
- PostgreSQL (produksi) atau SQLite (lokal/cepat)

## Menjalankan Secara Lokal

```bash
composer install
npm install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed      # migrasi + data demo
composer run dev                # jalankan server + queue + vite sekaligus
```

Atau jalankan terpisah:

```bash
php artisan serve
npm run dev
```

Buka `http://127.0.0.1:8000`.

> Jika perubahan frontend tidak muncul atau muncul error "Unable to locate file in Vite manifest", jalankan `npm run build` atau pastikan `npm run dev` aktif.

### PostgreSQL

```dotenv
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=sprintly
DB_USERNAME=postgres
DB_PASSWORD=
```

```bash
php artisan migrate --seed
```

---

## Akun Demo (Seeder)

Setelah `php artisan db:seed`, tersedia satu akun per role (password berbeda-beda):

| Nama | Email | Role global | Password |
| --- | --- | --- | --- |
| Superadmin | `superadmin@agsatu.net` | Super Admin | `Superadmin#2026` |
| Admin | `admin@agsatu.net` | Admin | `Admin#2026` |
| Member | `member@agsatu.net` | Member | `Member#2026` |

Data demo mencakup 1 workspace, 1 board (`Sprint 1 - Task Manager App`) berisi 6 card (termasuk 1 card di **Review / Testing** dengan 2 assignee & checklist), label, komentar, checklist, dan 1 dokumen wiki.

> Seeder menghapus data aplikasi yang ada sebelum membuat ulang. Jangan dijalankan di produksi.

### Super Admin Pertama di Produksi

Registrasi publik nonaktif (`ALLOW_REGISTRATION=false`). Di produksi, buat akun Super Admin pertama lewat command berikut (role bawaan `super_admin`, `admin`, `member` ikut disiapkan):

```bash
php artisan app:create-superadmin
# atau non-interaktif:
php artisan app:create-superadmin --name="Super Admin" --email=admin@domain.id --password="RahasiaKuat#1"
```

Akun langsung aktif dan terverifikasi email.

---

## Peran & Hak Akses

Ada dua lapis peran:

1. **Role global** (`roles`): `super_admin`, `admin`, `member` — menentukan jenis dashboard & izin platform.
2. **Role workspace** — menentukan hak di dalam workspace.

**Aturan resolusi peran workspace (`PermissionService::role()`):**

1. `workspace.owner_id == user` → **owner**
2. Akun global ber-izin `workspaces.manage` (Superadmin/Admin) → **admin** di semua workspace
3. Anggota eksplisit (`workspace_members`) → perannya
4. Selain itu → **member** (workspace terbuka: boleh melihat & mengerjakan card/doc, **tidak** boleh arsip/hapus board, hubung repo, kelola label, hapus card)

| Aksi | Owner | Admin (ws / global admin) | Member |
| --- | --- | --- | --- |
| Lihat workspace/board/card | ✅ | ✅ | ✅ |
| Buat board | ✅ | ✅ | ✅ |
| Arsip/hapus/pulihkan board | ✅ | ✅ | ❌ |
| CRUD card, pindah status, komentar/checklist/assignee | ✅ | ✅ | ✅ |
| Kelola label board / hubungkan repo Gitea | ✅ | ✅ | ❌ |
| Hapus permanen card | ✅ | ✅ | ❌ |
| Persetujuan (Setuju/Tidak setuju) | hanya assignee | hanya assignee | hanya assignee |
| Kelola pengguna & role global | Superadmin | ❌ | ❌ |

---

## Alur Demo (untuk presentasi KP)

1. Login sebagai **Superadmin** → lihat dashboard platform & manajemen pengguna.
2. Masuk **Workspace** → perhatikan chip **branch default** repo, filter **Organisasi / Tahun / Bulan**.
3. Buka **Board** → buka sebuah card.
4. Di halaman card: pindahkan status **To Do → In Progress → Review / Testing** (tombol aksi di bawah).
5. Di **Review / Testing**: buka tab **Assignees** → assignee memberi **Setuju / Tidak setuju**. Semua setuju → **Selesaikan (Done)**.
6. Tunjukkan **tab Komentar** (tag assignee), **Checklist** (tautkan ke commit Gitea → item selesai), **Aktivitas**.
7. Tunjukkan **Arsip** (pulihkan card/board) dan **Notifikasi**.
8. Login sebagai **Admin/Member** untuk memperlihatkan perbedaan hak akses.

---

## Integrasi Gitea

Tambahkan ke `.env`:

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

`PAT_ENCRYPTION_KEY` = 32 byte hex (64 karakter):

```bash
php -r 'echo bin2hex(random_bytes(32)), PHP_EOL;'
```

Daftarkan callback OAuth di Gitea. **Untuk gate review berfungsi**, repo Gitea harus punya **CI yang mempublikasikan commit status** ke commit PR dan **reviewer pada PR**. Tanpa itu, gate akan "menunggu" (perilaku benar, bukan bug).

---

## Email (Gmail SMTP)

Aplikasi mengirim email untuk **verifikasi akun** dan **reset password**. Untuk produksi, gunakan **Gmail SMTP** dengan **App Password**:

1. Aktifkan **Verifikasi 2 Langkah** di akun Google.
2. Buat **App Password** di <https://myaccount.google.com/apppasswords>.
3. Isi `.env`:

```dotenv
MAIL_MAILER=smtp
MAIL_SCHEME=smtp
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=alamatanda@gmail.com
MAIL_PASSWORD=app-password-16-karakter
MAIL_FROM_ADDRESS=alamatanda@gmail.com
MAIL_FROM_NAME="Sprintly AGSATU"
```

- Port **587** memakai `MAIL_SCHEME=smtp` (STARTTLS). Alternatif port **465** dengan `MAIL_SCHEME=smtps`.
- `MAIL_USERNAME` sebaiknya sama dengan `MAIL_FROM_ADDRESS` (Gmail menolak pengirim yang bukan akun terautentikasi).
- Setelah mengubah `.env`, jalankan `php artisan config:clear`.

Verifikasi pengiriman:

```bash
php artisan app:test-mail tujuan@example.com   # kirim email uji lewat SMTP
```

Superadmin juga bisa melihat status SMTP dan mengirim email uji dari **Settings → Email (SMTP)** (`/api/super-admin/mail/status`, `/api/super-admin/mail/test`). Tanpa SMTP, `MAIL_MAILER=log` dipakai (email hanya ditulis ke log).

## Docker & GHCR

Image produksi dibangun dari `Dockerfile` (multi-stage): PHP 8.5 + FrankenPHP, Node 22 untuk build aset, dan ekstensi PostgreSQL/GD/Intl/Zip. Tidak ada secret yang dibakar ke dalam image (`.dockerignore` mengecualikan `.env`, `vendor`, `node_modules`, `public/build`, `storage`, dll).

Workflow `.github/workflows/ghcr.yml` otomatis **build, push, dan prune** image setiap ada push ke branch `master` di GitHub (remote `origin`):

- Tag yang dihasilkan: `latest`, `master`, dan `sha-xxxxxxx`.
- Push ke `ghcr.io/<owner>/<repo>` memakai `GITHUB_TOKEN` (permission `packages: write`).
- Prune otomatis menyimpan **10 versi terbaru** (`actions/delete-package-versions`); GHCR memang tidak punya auto-prune bawaan.
- Karena workflow ada di GitHub Actions, perubahan yang hanya di-push ke Gitea tidak memicu build. Push ke `origin` (GitHub) atau atur **push mirror** Gitea → GitHub.

Build & jalankan lokal:

```bash
docker build -t sprintly:local .
docker run --rm -p 8080:8080 \
  -e APP_KEY=base64:... \
  -e APP_URL=http://localhost:8080 \
  -e DB_CONNECTION=pgsql -e DB_HOST=host.docker.internal -e DB_DATABASE=sprintly \
  -e DB_USERNAME=postgres -e DB_PASSWORD=secret \
  -e RUN_MIGRATIONS=true -e OPTIMIZE=true \
  -v sprintly-storage:/app/storage \
  -v sprintly-uploads:/app/public/uploads \
  sprintly:local
```

- Container listen di port `8080`; healthcheck memanggil `/api/health`.
- Env opsional: `RUN_MIGRATIONS=true` (jalankan `migrate --force` saat start), `OPTIMIZE=true` (`php artisan optimize`).
- Scheduler & queue worker memakai image yang sama dengan command berbeda:
  ```bash
  docker run ... sprintly:local php artisan schedule:work
  docker run ... sprintly:local php artisan queue:work --tries=3
  ```
- Image default di GHCR bersifat **private**; ubah visibilitas di pengaturan package GitHub bila perlu publik.

## Arsitektur

```mermaid
flowchart TD
    U[Browser] -->|Inertia + React| W[Laravel Web]
    W --> API[REST API /api - JWT]
    API --> S[Service Layer]
    S --> DB[(PostgreSQL)]
    S -->|REST + Webhook| G[Gitea]
    SCH[Scheduler] -->|sync-review-states tiap 5 mnt| S
    SCH -->|prune-archives 03:30| S
    SCH -->|send-due-reminders 08:00| S
```

Lapisan service utama: `CardService`, `BoardService`, `WorkspaceService`, `GiteaService`, `GiteaReviewService`, `CardApprovalService`, `ArchiveService`, `NotificationService`, `PermissionService`.

---

## Perintah Harian

```bash
php artisan serve                 # server
npm run dev                       # vite dev
php artisan migrate --seed        # reset + data demo

php artisan app:sync-review-states        # tarik status CI & review Gitea (manual)
php artisan app:prune-archives            # pangkas arsip > 90 hari
php artisan app:send-due-reminders        # reminder tenggat
php artisan app:remove-cards-without-creator --dry-run
php artisan app:create-superadmin         # buat Super Admin pertama (produksi)
```

## Testing & Pemeriksaan

```bash
composer test            # Pint + PHPStan (level 7) + Pest (backend)
npm run test:unit        # Vitest + React Testing Library (frontend, 19 tes)
npx tsc --noEmit         # cek tipe TypeScript
npm run build            # build produksi frontend
npx playwright install chromium   # sekali, jika browser belum tersedia
npm run test:e2e         # Playwright E2E (4 tes)
```

Status saat ini: **Pint bersih, PHPStan 0 error, Pest 145 lulus, Vitest 19 lulus, Playwright E2E 4 lulus**, `tsc` bersih, `build` sukses.

E2E memakai database SQLite terpisah `database/e2e.sqlite` dan server di `http://127.0.0.1:8899`; perintah webServer di `playwright.config.ts` otomatis menjalankan `migrate:fresh --seed` pada database khusus itu sehingga database pengembangan (PostgreSQL) tidak tersentuh.

CI GitHub Actions (`.github/workflows/ci.yml`) menjalankan `npm run build`, `npx tsc --noEmit`, `composer test`, `npm run test:unit`, dan `npm run test:e2e` pada setiap push/PR ke `master`.

---

## Route Utama

| Path | Kegunaan |
| --- | --- |
| `/` | Landing page |
| `/login`, `/register` | Login (email/password & Gitea) |
| `/forgot-password`, `/reset-password` | Lupa password & reset password via email |
| `/verify-email` | Verifikasi email + buat password (dari tautan email Superadmin) |
| `/admin/workspace`, `/member/workspace`, `/superadmin/workspace` | Daftar workspace per role |
| `/board/{boardId}` | Board Kanban |
| `/card/{cardId}` | Halaman detail card (status, komentar, checklist, assignees, review) |
| `/wiki/{workspaceId}` | Wiki/doc workspace |
| `/workspace/{id}/archive` | Arsip workspace |
| `/notifications` | Notifikasi |
| `/audit-log` | Audit trail (admin/superadmin) |
| `/superadmin/users` | Manajemen pengguna (superadmin) |
| `/settings` | Pengaturan akun & Gitea |
| `/api/health` | Health check |

---

## Kesiapan Produksi (jujur)

Sudah siap untuk **demo/presentasi KP**. Untuk **produksi penuh**, item berikut masih perlu disiapkan (sebagian butuh dependency/akses/infra):

- [ ] **Deploy** (Laravel Cloud / server + HTTPS + domain + root ke `public/`) & pipeline CI/CD.
- [ ] **Env produksi**: `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` HTTPS, `FRONTEND_URL`, `BACKEND_URL`, `DB_CONNECTION=pgsql`, `SESSION_SECURE_COOKIE=true`, `LOG_STACK=daily`, `LOG_LEVEL=warning`, `APP_KEY`, `JWT_SECRET`, `PAT_ENCRYPTION_KEY`, `ALLOW_REGISTRATION=false`. CORS hanya mengizinkan origin `FRONTEND_URL` dan `APP_URL` (`config/cors.php`).
- [ ] Di belakang reverse proxy: isi `TRUSTED_PROXIES` (mis. IP nginx/load balancer atau `*` bila proxy internal), lalu `php artisan config:cache`.
- [ ] **Buat Super Admin pertama**: `php artisan app:create-superadmin` (role bawaan otomatis disiapkan). Jangan jalankan `db:seed` di produksi.
- [ ] **Scheduler** via cron (`* * * * * php artisan schedule:run`) dan **queue worker** via supervisor (saat ini email dikirim sinkron; worker belum wajib).
- [ ] **Gmail SMTP** (sudah tersedia & teruji) + rotasi App Password secara berkala.
- [ ] **Deploy asset & migrasi**: `composer install --no-dev --optimize-autoloader`, `npm ci && npm run build`, `php artisan migrate --force`, `php artisan optimize`.
- [ ] **Backup** database + `public/uploads` + `storage/app` terjadwal & uji restore. Rotasi secret bila pernah bocor.
- [ ] **Gitea**: `GITEA_*` env, callback OAuth, webhook (`BACKEND_URL/api/gitea/webhook` + secret sama), dan repo dengan **CI + reviewer aktif** untuk gate review.
- [ ] **Monitoring/error tracker** (Sentry/Flare) + uptime check eksternal ke `/api/health`.
- [ ] **E2E test** (Playwright) untuk alur utama dan menonaktifkan eksekusi PHP di folder `/uploads`.

---

## Lisensi

Internal AGSATU — dikembangkan untuk keperluan Kerja Praktik.
