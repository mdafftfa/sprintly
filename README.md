# Sprintly — AGSATU Task Manager

Aplikasi manajemen pekerjaan tim (task manager) untuk CV AGSATU Kediri. Berbasis **workspace** yang **tersinkron otomatis dari repo Gitea**, dengan board Kanban 4 status tetap, alur kerja card yang terkontrol, gate review berbasis CI/CD Gitea + persetujuan assignee, dokumentasi (wiki), notifikasi, arsip, dan audit trail.

---

## Fitur Utama

- **Sinkronisasi repo Gitea → workspace** (idempoten): 1 repo = 1 workspace; repo baru otomatis mendapat board `Sprint 1 - <nama repo>` dengan 4 status.
- **Board Kanban dengan 4 status tetap**: `To Do`, `In Progress`, `Review / Testing`, `Done` (tanpa tambah/ubah/hapus status, tanpa drag & drop).
- **Filter board**: cari judul card, prioritas, label, assignee, dan tenggat.
- **Card menampilkan pembuat & pengerja**: avatar + nama pembuat beserta perannya, avatar pengerja, dan badge Gitea untuk card hasil issue.
- **Pelacakan waktu per card**: mulai/hentikan timer dari halaman card atau widget sidebar, plus catatan waktu manual.
- **Perpindahan status lewat halaman card** (tombol aksi), bukan drag & drop.
- **Gate Review (Gitea)**: card tertaut Gitea hanya boleh `Done` bila semua check CI sukses & semua reviewer PR menyetujui; otomatis kembali ke `In Progress` bila gagal.
- **Persetujuan assignee**: di tahap Review / Testing, assignee memberi **Setuju / Tidak setuju**. Semua setuju **atau** CI/CD lulus → boleh Done; ada yang menolak **atau** CI gagal → kembali ke In Progress. Persetujuan di-reset saat keluar Review.
- **Checklist ↔ commit Gitea**: tiap item checklist bisa ditautkan ke satu/beberapa commit (branch default repo) → item otomatis selesai.
- **Integrasi Gitea**: OAuth login, webhook (auto-import issue → card `To Do`), riwayat commit, sinkron issue/PR.
- **Wiki/doc** per workspace, **notifikasi** in-app, **arsip** (retensi otomatis 90 hari), **audit trail** global.
- **Manajemen pengguna** (khusus Superadmin): buat akun (kirim email verifikasi), ubah role, aktif/nonaktif, kirim ulang verifikasi.
- **Verifikasi email**: saat Superadmin menambah pengguna, pengguna memverifikasi email dan membuat password sendiri lewat tautan email.
- **Ingat saya (30 hari)** di halaman login; **Lupa password** → reset via email.
- **Monitoring Laravel Pulse** di `/pulse` (khusus Superadmin, HTTP Basic Auth): request/latensi, slow query, exception, cache, queue, dan metrik server.
- **Siap deploy**: image Docker multi-stage (FrankenPHP PHP 8.5), healthcheck `/api/health`, CI (Pint, PHPStan, Pest, Vitest, Playwright), dan build/prune image GHCR otomatis.

## Teknologi

| Area | Teknologi |
| --- | --- |
| Backend | PHP 8.5, Laravel 13 |
| Frontend | Inertia.js v3, React 19, TypeScript, Tailwind CSS v4, Radix UI |
| Bundler | Vite (vite-plus) |
| Database | PostgreSQL (produksi), SQLite in-memory (test) |
| Auth | JWT (HS256) + Gitea OAuth 2.0 |
| Integrasi | Gitea REST API + Webhook (HMAC SHA-256), SMTP Gmail |
| Testing | Pest, Vitest + React Testing Library, Playwright E2E, PHPStan level 7, Pint |
| Monitoring | Laravel Pulse 1.12 (dashboard `/pulse`, khusus Superadmin), health check `/api/health` |
| Deployment | Docker (FrankenPHP + PHP 8.5), GitHub Actions CI, GHCR |

---

## Persyaratan

- PHP 8.5 + Composer
- Node.js 22+ + npm (untuk build aset & test frontend)
- PostgreSQL (produksi) atau SQLite (lokal/cepat)

## Menjalankan Secara Lokal

```bash
composer install
npm install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed      # migrasi + akun seeder (workspace kosong)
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

## Akun Seeder

Setelah `php artisan db:seed`, tersedia satu akun per role (password berbeda-beda):

| Nama | Email | Role global | Password |
| --- | --- | --- | --- |
| Superadmin | `superadmin@agsatu.net` | Super Admin | `Superadmin#2026` |
| Admin | `admin@agsatu.net` | Admin | `Admin#2026` |
| Member | `member@agsatu.net` | Member | `Member#2026` |

Seeder default **hanya** membuat 3 akun role; daftar workspace sengaja dibiarkan kosong. Setelah Gitea dihubungkan dan repo disinkronkan, 1 repo menjadi 1 workspace dengan board `Sprint 1 - <nama repo>` + 4 status, dan board tersebut otomatis berisi card awal di **To Do / In Progress / Review / Testing / Done** (masing-masing dengan deskripsi, checklist, label, komentar, dan riwayat aktivitas).

Untuk data demo/E2E yang membutuhkan workspace contoh `Sprintly` + board `Sprint 1 - Task Manager App` + 6 card:

```bash
SEED_DEMO_WORKSPACE=true php artisan migrate:fresh --seed
```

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

Di halaman board, tombol/modal **Kelola label** hanya dirender untuk owner/admin — API `GET /api/boards/{id}` mengirim `canManageLabels`, dan endpoint CRUD label menolak member dengan `403`. Member tetap dapat memakai label yang sudah ada pada card.

---

## Integrasi Gitea

Integrasi Gitea di Sprintly mencakup:
- **Login/registrasi via Gitea OAuth 2.0** (tombol “Masuk dengan Gitea” / “Daftar dengan Gitea”).
- **Akun Gitea bersama (Superadmin)** untuk membaca organisasi & repo, menyinkronkan repo menjadi workspace, dan membunyikan gate review.
- **Webhook Gitea** (HMAC SHA-256) untuk auto-import issue `opened` → card **To Do** serta riwayat push/commit.
- **Gate review** di status `Review / Testing` berdasarkan commit status CI dan review PR.

### Prasyarat
1. Server Gitea dapat diakses dari **browser** dan dari **container/back-end Sprintly** (mis. `https://gitea.agsatu.net`).
2. Akun Gitea yang dipakai sebagai akun bersama Superadmin adalah **anggota/owner** organisasi yang akan disinkronkan, punya akses baca repo, dan idealnya **admin repo** agar webhook dapat dibuat otomatis.
3. Repo berada di **organisasi Gitea** (bukan repo pribadi) karena sinkronisasi mengambil repo per organisasi.

### 1. Buat OAuth2 Application di Gitea
1. Login ke Gitea (akun yang akan Anda pakai, mis. akun bot/organisasi).
2. Buka **avatar → Settings → Applications → OAuth2 Applications → Create New OAuth2 Application**.
   - Di sebagian versi Gitea menunya bernama **Manage OAuth2 Applications**.
3. Isi:
   - **Application Name**: `Sprintly`
   - **Redirect URI**: `<APP_URL>/api/gitea/callback`
     - Lokal: `http://127.0.0.1:8000/api/gitea/callback`
     - Produksi: `https://<domain-sprintly>/api/gitea/callback`
4. Klik **Create** lalu catat **Client ID** dan **Client Secret** (secret hanya tampil sekali).

> Penting: callback OAuth adalah endpoint API `/api/gitea/callback` (bukan halaman frontend `/auth/gitea/callback`). Halaman frontend `/auth/gitea/callback` hanya tujuan redirect setelah token diterbitkan.

### 2. Siapkan dua secret
```bash
# PAT_ENCRYPTION_KEY: 64 karakter hex (32 byte)
php -r 'echo bin2hex(random_bytes(32)), PHP_EOL;'

# GITEA_WEBHOOK_SECRET: 64 karakter hex (random)
php -r 'echo bin2hex(random_bytes(32)), PHP_EOL;'
```

- `PAT_ENCRYPTION_KEY` dipakai `PatCipher` untuk enkripsi token Gitea pengguna. Format **wajib 64 karakter hex**; simpan permanen — jika diganti, token tersimpan tidak bisa didekripsi dan pengguna harus menghubungkan ulang.
- `GITEA_WEBHOOK_SECRET` harus **sama persis** dengan secret webhook di pengaturan repo Gitea. Jika kosong, verifikasi signature HMAC dilewati — **jangan kosongkan di produksi**.

### 3. Isi `.env`
Gunakan nilai yang sesuai untuk lokal atau produksi:

| Variabel | Lokal | Produksi | Keterangan |
| --- | --- | --- | --- |
| `APP_URL` | `http://127.0.0.1:8000` | `https://sprintly.domainanda.id` | URL publik aplikasi. |
| `BACKEND_URL` | `http://127.0.0.1:8000` | `https://sprintly.domainanda.id` | Basis URL target webhook `<BACKEND_URL>/api/gitea/webhook` dan avatar absolut. Harus bisa dijangkau server Gitea. |
| `FRONTEND_URL` | `http://127.0.0.1:8000` | `https://sprintly.domainanda.id` | Basis redirect OAuth ke `/auth/gitea/callback` dan CORS allowlist. |
| `GITEA_BASE_URL` | `https://gitea.agsatu.net` | `https://gitea.agsatu.net` | URL Gitea tanpa trailing slash. Harus bisa dijangkau dari container Sprintly. |
| `GITEA_OAUTH_CLIENT_ID` | dari langkah 1 | dari langkah 1 | Client ID OAuth2 Gitea. |
| `GITEA_OAUTH_CLIENT_SECRET` | dari langkah 1 | dari langkah 1 | Client Secret OAuth2 Gitea. |
| `GITEA_OAUTH_REDIRECT_URI` | `http://127.0.0.1:8000/api/gitea/callback` | `https://sprintly.domainanda.id/api/gitea/callback` | Harus **sama persis** dengan Redirect URI di Gitea. |
| `GITEA_WEBHOOK_SECRET` | hasil langkah 2 | hasil langkah 2 | Secret HMAC webhook; harus sama dengan secret di Gitea. |
| `PAT_ENCRYPTION_KEY` | hasil langkah 2 | hasil langkah 2 | 64 karakter hex, wajib diisi. |
| `APP_KEY` | `base64:...` | `base64:...` | Wajib ada (dipakai juga untuk enkripsi credential OAuth di database). |

Contoh blok `.env` lokal:
```dotenv
APP_URL=http://127.0.0.1:8000
BACKEND_URL=http://127.0.0.1:8000
FRONTEND_URL=http://127.0.0.1:8000

GITEA_BASE_URL=https://gitea.agsatu.net
GITEA_OAUTH_CLIENT_ID=xxxxxxxxxxxxxxxx
GITEA_OAUTH_CLIENT_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
GITEA_OAUTH_REDIRECT_URI=http://127.0.0.1:8000/api/gitea/callback
GITEA_WEBHOOK_SECRET=0123456789abcdef...64_karakter_hex
PAT_ENCRYPTION_KEY=fedcba9876...64_karakter_hex
```

Contoh blok `.env` produksi (Dokploy/Docker):
```dotenv
APP_URL=https://sprintly.domainanda.id
BACKEND_URL=https://sprintly.domainanda.id
FRONTEND_URL=https://sprintly.domainanda.id

GITEA_BASE_URL=https://gitea.agsatu.net
GITEA_OAUTH_CLIENT_ID=xxxxxxxxxxxxxxxx
GITEA_OAUTH_CLIENT_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
GITEA_OAUTH_REDIRECT_URI=https://sprintly.domainanda.id/api/gitea/callback
GITEA_WEBHOOK_SECRET=0123456789abcdef...64_karakter_hex
PAT_ENCRYPTION_KEY=fedcba9876...64_karakter_hex

# Jangan pakai CACHE_STORE=array: state OAuth disimpan di cache dan harus bertahan antar-request
CACHE_STORE=database
QUEUE_CONNECTION=database
```

Catatan produksi:
- Di dalam container Docker, **jangan** pakai `http://127.0.0.1:8000` untuk `BACKEND_URL`/`FRONTEND_URL`/`GITEA_BASE_URL` bila Gitea dan web berada di host/container berbeda — gunakan domain publik yang bisa dijangkau keduanya (atau nama service Docker bila internal). `127.0.0.1` di dalam container menunjuk container itu sendiri.
- `GITEA_OAUTH_REDIRECT_URI` harus memakai domain publik HTTPS di produksi dan terdaftar di OAuth app Gitea.
- Setelah mengubah `.env`: jalankan `php artisan config:clear` (atau redeploy container; jika `OPTIMIZE=true`, konfigurasi di-cache ulang saat start).

Verifikasi konfigurasi terbaca:
```bash
php artisan config:clear
php artisan tinker --execute 'dump(config("taskmanager.gitea.base_url"), config("taskmanager.gitea.oauth.redirect_uri"), config("taskmanager.backend_url"), config("taskmanager.frontend_url"));'
```
Pastikan juga dari container web Gitea bisa dijangkau:
```bash
curl -fsS https://gitea.agsatu.net/api/v1/version
```

### 4. Hubungkan akun Gitea (Superadmin) & pilih organisasi
1. Login ke Sprintly sebagai **Superadmin**.
2. Buka **Settings** (`/superadmin/settings`) → kartu **Akun Gitea organisasi** → klik **Hubungkan akun Gitea**.
3. Setujui otorisasi di Gitea dengan akun yang punya akses ke organisasi/repo. Setelah kembali, status harus **Terhubung** dan menampilkan username `@...`.
4. Di kartu **Organisasi & repository Gitea**, pilih organisasi yang repo-nya ingin disinkronkan lalu **Simpan organisasi**.
5. Buka halaman **Workspace** (mis. `/superadmin/workspace` atau `/admin/workspace`). Halaman ini otomatis memanggil `POST /api/workspaces/sync-gitea` saat dimuat (idempoten; tidak ada tombol terpisah). Sinkronisasi juga bisa dipicu manual dengan memanggil endpoint `POST /api/workspaces/sync-gitea` sebagai Admin/Superadmin. Hasilnya: **1 repo = 1 workspace**, board default `Sprint 1 - <nama repo>` dengan 4 status tetap (`To Do`, `In Progress`, `Review / Testing`, `Done`).

Catatan:
- Sinkronisasi bersifat idempoten; repo yang sudah punya workspace akan diperbarui, bukan diduplikasi.
- Workspace yang repo-nya hilang akan di-*prune* hanya bila **semua** organisasi berhasil dibaca — bila API Gitea gagal, penghapusan dibatalkan (data aman).
- Jika akun bersama belum terhubung atau organisasi belum dipilih, `POST /api/workspaces/sync-gitea` mengembalikan hasil kosong (`0` workspace) tanpa error.

### 5. Webhook Gitea (auto & manual)
Saat repo dihubungkan/disinkronkan, Sprintly mencoba mendaftarkan webhook otomatis ke:
```
<BACKEND_URL>/api/gitea/webhook
```
Dengan konfigurasi: method `POST`, content type `application/json`, secret `GITEA_WEBHOOK_SECRET`, event `issues`, `issue_comment`, `pull_request`, `push`.

Webhook otomatis hanya berhasil bila akun Gitea bersama punya **izin admin repo**. Jika tidak, daftarkan manual:
1. Buka repo di Gitea → **Settings → Webhooks → Add Webhook → Gitea**.
2. Isi:
   - **Target URL**: `<BACKEND_URL>/api/gitea/webhook` (contoh `https://sprintly.domainanda.id/api/gitea/webhook`, tanpa garis miring di akhir)
   - **HTTP Method**: `POST`
   - **POST Content Type**: `application/json`
   - **Secret**: sama dengan `GITEA_WEBHOOK_SECRET` di `.env`
   - **Trigger On**: Issues, Issue Comments, Pull Requests, Push (minimal **Issues** dan **Push** untuk auto-import & riwayat commit)
   - Centang **Active**.
3. Uji dengan **Test Delivery** di halaman webhook Gitea, lalu buat issue baru di repo. Issue dengan event `opened` harus otomatis muncul sebagai card di status **To Do** (duplikat dicegah lewat tabel `gitea_links`). Push harus muncul di aktivitas/riwayat commit dan notifikasi terkait.

Catatan keamanan:
- Verifikasi signature memakai header `X-Gitea-Signature` atau `X-Hub-Signature-256` (HMAC SHA-256 dari body mentah). Signature hanya dicek bila `GITEA_WEBHOOK_SECRET` diisi **dan** webhook Gitea juga diberi secret yang sama. Tanpa keduanya, webhook bisa dipalsukan.
- Endpoint `/api/gitea/webhook` harus bisa dijangkau dari server Gitea (domain publik, HTTPS, firewall/port benar).

### 6. Login/registrasi pengguna via Gitea
- Di halaman **Login** tersedia tombol **Masuk dengan Gitea**; di **Daftar** tersedia **Daftar dengan Gitea** (akun baru dibuat dari profil Gitea).
- Alur OAuth memakai callback `GITEA_OAUTH_REDIRECT_URI` → setelah sukses diarahkan ke `<FRONTEND_URL>/auth/gitea/callback?token=...`.
- Akun Gitea tanpa password harus masuk lewat tombol Gitea; login email/password tetap bisa dipakai bila `ALLOW_PASSWORD_LOGIN=true`.

### 7. Agar gate review `Review / Testing` berfungsi
Gate review membutuhkan data dari Gitea:
1. Repo memiliki **CI** yang mempublikasikan **commit status** pada commit PR (mis. Gitea Actions/Drone/CI lain yang memanggil API status Gitea).
2. PR memiliki minimal **satu reviewer** dan status review (`APPROVED` / `REQUEST_CHANGES`).
3. **Tidak ada polling periodik.** Status CI/review ditarik **saat detail card `Review / Testing` dibuka** (dengan cooldown 60 detik agar Gitea tidak dipanggil berulang saat halaman di-refresh). Tombol **Cek ulang Gitea** dan perintah manual tersedia bila perlu:
   ```bash
   php artisan app:sync-review-states --card=<cardId>
   ```
4. Aturan kartu: check CI sukses/warning + semua reviewer menyetujui, **atau** semua assignee Sprintly setuju tanpa kegagalan CI → boleh `Done`; ada check gagal/perubahan diminta/assignee menolak → kembali `In Progress`; menunggu → tetap `Review / Testing`.
5. Bila **tidak ada data Gitea sama sekali** (repo belum tersambung data CI/PR), perpindahan manual ke `Done` dapat dilakukan dan dicatat sebagai **bypass**; Owner/Admin juga bisa melakukan **override** dengan alasan minimal 5 karakter.

### 8. Verifikasi end-to-end
- [ ] `curl -fsS https://gitea.agsatu.net/api/v1/version` dari container web berhasil.
- [ ] Tombol **Masuk dengan Gitea** mengarah ke Gitea lalu kembali ke Sprintly tanpa error `redirect_uri`.
- [ ] Superadmin Settings menampilkan **Terhubung** `@username` dan daftar organisasi muncul.
- [ ] Organisasi tersimpan, sinkronisasi menghasilkan workspace + board `Sprint 1 - <repo>` + 4 status.
- [ ] Repo Gitea memiliki webhook aktif dengan secret yang sama; test delivery 2xx.
- [ ] Issue baru (`opened`) → card **To Do**; push → riwayat commit/aktivitas.
- [ ] Card di `Review / Testing` mengikuti hasil CI + review saat detail card dibuka (tombol **Cek ulang Gitea** memaksa sinkron manual).

### 9. Troubleshooting
| Gejala | Penyebab & solusi |
| --- | --- |
| `Login Gitea belum dikonfigurasi di server (...)` | `GITEA_OAUTH_CLIENT_ID`, `CLIENT_SECRET`, atau `REDIRECT_URI` kosong / belum terbaca. Isi `.env`, lalu `php artisan config:clear` / redeploy. |
| Gitea menolak `redirect_uri` / halaman error OAuth | `GITEA_OAUTH_REDIRECT_URI` tidak sama persis dengan Redirect URI di OAuth app Gitea (skema, domain, port, path `/api/gitea/callback`). |
| `State OAuth tidak valid atau sudah kedaluwarsa` | State disimpan 5 menit di cache; pastikan `CACHE_STORE` persisten (database/redis), bukan `array`; ulangi login. |
| `PAT_ENCRYPTION_KEY must be ... bytes hex` | Key bukan 64 karakter hex. Generate ulang dengan perintah langkah 2, isi tanpa spasi/kutip, lalu clear config. |
| `Akun Gitea Superadmin belum terhubung` | Hubungkan akun lewat Settings → Akun Gitea organisasi sebelum menyimpan organisasi/sync. |
| Daftar organisasi kosong | Akun Gitea bersama bukan anggota/owner organisasi atau token tidak punya izin baca organisasi. Tambahkan akun ke organisasi Gitea lalu connect ulang. |
| Webhook 401 `Invalid webhook signature` | Secret di `.env` (`GITEA_WEBHOOK_SECRET`) beda dengan secret di webhook Gitea, atau signature tidak dikirim. Samakan nilai keduanya (dan biarkan secret terisi di produksi). |
| Webhook tidak pernah masuk / timeout | Gitea tidak bisa menjangkau `BACKEND_URL` (masih `localhost`/`127.0.0.1` di container, firewall, HTTP bukan HTTPS, atau domain salah). Pastikan `<BACKEND_URL>/api/health` (mis. `https://sprintly.domainanda.id/api/health`) bisa diakses dari jaringan Gitea. |
| Webhook otomatis tidak dibuat saat connect repo | Akun bersama bukan admin repo (tidak boleh membuat hook lewat API). Beri izin admin repo atau buat webhook manual (langkah 5). |
| Issue tidak menjadi card To Do | Event webhook harus `opened`; webhook harus aktif dengan event Issues; workspace untuk repo tersebut harus sudah ada (jalankan sync); cek `storage/logs/laravel.log`. |
| Workspace hilang setelah sinkronisasi | Prune hanya berjalan jika semua organisasi terbaca; periksa apakah repo memang dihapus/dipindahkan dari organisasi atau organisasi belum dipilih di Settings. |
| Container produksi gagal konek Gitea / `SQLiteDatabaseDoesNotExistException` | `GITEA_BASE_URL`/`DB_*` belum terbaca. Isi env yang benar di service web (bukan hanya di Docker Compose build), lalu redeploy; jangan pakai `127.0.0.1` dari dalam container. |

---

## Email (Gmail SMTP)

Aplikasi mengirim email untuk **verifikasi akun**, **reset password**, dan **pengingat tenggat**. Untuk produksi gunakan **Gmail SMTP** dengan **App Password** (bukan password akun Google biasa).

### Langkah membuat App Password Gmail

1. Masuk ke [Google Account](https://myaccount.google.com/) dengan akun Gmail yang akan dipakai mengirim email.
2. Buka **Security → 2-Step Verification** dan aktifkan verifikasi 2 langkah (wajib agar menu App Password tersedia).
3. Buka <https://myaccount.google.com/apppasswords> (atau **Security → App passwords**).
4. Beri nama aplikasi, mis. `Sprintly`, lalu klik **Create**.
5. Salin **16 karakter** App Password yang ditampilkan (tanpa spasi) ke `MAIL_PASSWORD`.
6. Tempel ke `.env`:

```dotenv
MAIL_MAILER=smtp
MAIL_SCHEME=smtp
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=alamatanda@gmail.com
MAIL_PASSWORD=16-karakter-app-password
MAIL_FROM_ADDRESS=alamatanda@gmail.com
MAIL_FROM_NAME="Sprintly AGSATU"
```

- Port **587** memakai `MAIL_SCHEME=smtp` (STARTTLS). Alternatif port **465** dengan `MAIL_SCHEME=smtps`.
- `MAIL_USERNAME` sebaiknya sama dengan `MAIL_FROM_ADDRESS` (Gmail menolak pengirim yang bukan akun terautentikasi).
- Setelah mengubah `.env`, jalankan `php artisan config:clear` (lalu `php artisan config:cache` di produksi).
- Cek konfigurasi terbaca: `php artisan config:show mail`.

Verifikasi pengiriman:

```bash
php artisan app:test-mail tujuan@example.com   # kirim email uji lewat SMTP
```

- Cek **Inbox** dan folder **Spam** tujuan.
- `535 BadCredentials` / `Username and Password not accepted`: pastikan memakai **App Password** (bukan password Gmail biasa), 2FA aktif, tanpa spasi, dan `MAIL_USERNAME` = alamat Gmail.
- `Connection refused`: cek `MAIL_HOST=smtp.gmail.com`, `MAIL_PORT=587`, `MAIL_SCHEME=smtp` (atau 465/smtps).
- Jangan commit `.env`. Bila App Password pernah bocor, revoke di halaman App passwords lalu buat yang baru.

Superadmin juga bisa melihat status SMTP dan mengirim email uji dari **Settings → Email (SMTP)** (`/api/super-admin/mail/status`, `/api/super-admin/mail/test`). Tanpa SMTP, `MAIL_MAILER=log` dipakai (email hanya ditulis ke log).

## Monitoring (Laravel Pulse)

Dashboard monitoring memakai **Laravel Pulse v1.12** di `/pulse`. Data disimpan pada tabel `pulse_*` di database utama (PostgreSQL untuk produksi).

### Akses
- Dashboard hanya untuk **Superadmin** dengan **HTTP Basic Auth** (email + password akun Superadmin). Ini karena login aplikasi memakai JWT di localStorage, sedangkan Pulse memakai session Laravel.
- Buka `https://<domain>/pulse`; browser akan meminta username/password → isi **email** dan **password** Superadmin.
- Akun Superadmin hasil `app:create-superadmin` sudah punya password. Jika akun hanya login lewat Gitea (tanpa password), atur/reset password terlebih dahulu atau gunakan akun superadmin yang memiliki password.
- Gate `viewPulse` ada di `AppServiceProvider`; ubah di sana bila ingin memberi akses ke role `admin` juga.

### Setup
1. Jalankan migrasi (sekali):
   ```bash
   php artisan migrate
   ```
   Di deployment dengan `RUN_MIGRATIONS=true`, tabel `pulse_*` ikut dibuat otomatis saat container start.
2. Pastikan `.env` berisi:
   ```dotenv
   PULSE_ENABLED=true
   ```
   Opsional: `PULSE_STORAGE_KEEP=7 days`, `PULSE_SERVER_NAME=<nama-server>`, dan pengaturan sampling/threshold di `config/pulse.php`.
3. Buka `/pulse` dan login Basic Auth.

> **Laravel 13:** `config/cache.php` sudah memuat allow-list `serializable_classes` (`Illuminate\Support\Collection`, `Carbon\CarbonImmutable`, `stdClass`) karena Pulse menyimpan hasil query kartu di cache. Tanpa allow-list, Livewire dapat menampilkan error _incomplete object_. Jangan set `serializable_classes` kembali ke `false`.

### Card Servers (CPU/RAM/disk)
Card **Servers** membutuhkan daemon:
```bash
php artisan pulse:check
```
Jalankan sebagai service/container terpisah (Supervisor atau Application tambahan di Dokploy dengan image & env yang sama, tanpa domain dan tanpa `RUN_MIGRATIONS`). Setelah deploy, jalankan:
```bash
php artisan pulse:restart
```
Default ingest memakai `storage` (tanpa `pulse:work`). `php artisan pulse:work` hanya diperlukan bila `PULSE_INGEST_DRIVER=redis`; saat itu gunakan koneksi Redis terpisah dari queue.

### Keamanan
- Wajib HTTPS di produksi; Basic Auth tanpa TLS tidak aman.
- Jangan aktifkan akses publik tanpa gate. Saat ini hanya `super_admin` yang diizinkan.
- Pulse dapat menampilkan query, exception, dan data pengguna — batasi akses ke admin platform tepercaya.

### Verifikasi
```bash
curl -I https://<domain>/pulse          # tanpa kredensial → 401
php artisan pulse:check                  # biarkan berjalan untuk card Servers
```
Setelah ada trafik, dashboard akan menampilkan request, slow request/query, exception, cache, queue, dan pemakaian server.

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

## Deployment di Dokploy

[Dokploy](https://dokploy.com) adalah platform self-hosted berbasis Docker + Traefik. Project ini sudah menyediakan `Dockerfile` multi-stage (PHP 8.5 + FrankenPHP, build aset dengan Node 22, port container `8080`, healthcheck `/api/health`) serta image GHCR `ghcr.io/mdafftfa/sprintly` yang dibangun `.github/workflows/ghcr.yml`.

### 1. Siapkan database PostgreSQL

1. Buat project di Dokploy, lalu tambahkan database **PostgreSQL** (atau gunakan PostgreSQL eksternal).
2. Catat host internal, port (`5432`), nama database, username, dan password untuk variabel `DB_*` di bawah.

### 2. Buat Application web

Pilih salah satu sumber:

- **Git repository (disarankan agar deploy otomatis setiap push):**
  - Hubungkan repository GitHub `mdafftfa/sprintly` (branch `master`) atau Gitea Anda.
  - **Build Type: Dockerfile**, Dockerfile path: `Dockerfile`, Docker Context path: `.`.
  - **Port container: `8080`**.
- **Docker Image GHCR:**
  - **Build Type: Docker Image** → `ghcr.io/mdafftfa/sprintly:latest`.
  - Jika package GHCR private, tambahkan credential registry di Dokploy (username GitHub + Personal Access Token dengan scope `read:packages`).
  - Jika Anda hanya push ke Gitea, image GHCR tidak ikut terbarui; aktifkan push mirror Gitea → GitHub atau gunakan sumber Git repository.

### 3. Environment variables

Buka tab **Environment** aplikasi lalu isi (sesuaikan domain, database, dan secret):

```dotenv
APP_NAME=Sprintly
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...
APP_URL=https://sprintly.agsatu.net
FRONTEND_URL=https://sprintly.agsatu.net
BACKEND_URL=https://sprintly.agsatu.net
APP_TIMEZONE=Asia/Jakarta
LOG_CHANNEL=stderr
LOG_LEVEL=warning

DB_CONNECTION=pgsql
DB_HOST=<host-postgres-dokploy>
DB_PORT=5432
DB_DATABASE=sprintly
DB_USERNAME=<user>
DB_PASSWORD=<password>

SESSION_DRIVER=database
SESSION_SECURE_COOKIE=true
CACHE_STORE=database
QUEUE_CONNECTION=database

ALLOW_REGISTRATION=false
ALLOW_PASSWORD_LOGIN=true
JWT_SECRET=<string-acak-panjang>
JWT_EXPIRES_IN=7d
JWT_REMEMBER_DAYS=30
EMAIL_VERIFY_DAYS=7
PAT_ENCRYPTION_KEY=<64-karakter-hex>

GITEA_BASE_URL=https://gitea.agsatu.net
GITEA_OAUTH_CLIENT_ID=<client-id>
GITEA_OAUTH_CLIENT_SECRET=<client-secret>
GITEA_OAUTH_REDIRECT_URI=https://sprintly.agsatu.net/api/gitea/callback
GITEA_WEBHOOK_SECRET=<secret-yang-sama-dengan-gitea>

MAIL_MAILER=smtp
MAIL_SCHEME=smtp
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=<gmail>
MAIL_PASSWORD=<app-password>
MAIL_FROM_ADDRESS=<gmail>
MAIL_FROM_NAME="Sprintly AGSATU"

TRUSTED_PROXIES=*
PULSE_ENABLED=true
RUN_MIGRATIONS=true
OPTIMIZE=true
```

Catatan:
- `TRUSTED_PROXIES=*` diperlukan karena aplikasi di belakang Traefik Dokploy agar deteksi HTTPS, URL, dan cookie aman bekerja benar. Jangan buka port `8080` langsung ke publik; akses hanya lewat Domain Dokploy.
- `RUN_MIGRATIONS=true` membuat entrypoint menjalankan `php artisan migrate --force` saat start (aman untuk 1 replika; nonaktifkan bila memakai banyak replika). `OPTIMIZE=true` menjalankan `php artisan optimize`.
- Generate nilai rahasia:
  ```bash
  php -r 'echo "APP_KEY=base64:", base64_encode(random_bytes(32)), PHP_EOL;'
  php -r 'echo "PAT_ENCRYPTION_KEY=", bin2hex(random_bytes(32)), PHP_EOL;'
  ```
- Jika log container menampilkan `SQLiteDatabaseDoesNotExistException` untuk `/app/database/database.sqlite`, berarti env database belum terbaca sehingga Laravel memakai koneksi SQLite default. Pastikan `DB_CONNECTION=pgsql` beserta `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` sudah terisi di service web Dokploy, lalu redeploy dan cek `https://<domain>/api/health`.

### 4. Volume, domain, dan deploy

1. Tab **Volumes** — tambahkan mount persisten:
   - `/app/storage`
   - `/app/public/uploads`
2. Tab **Domains** — tambahkan domain (mis. `sprintly.agsatu.net`), arahkan ke port container `8080`, aktifkan HTTPS (Let's Encrypt) dari Traefik Dokploy. CORS hanya mengizinkan `FRONTEND_URL`/`APP_URL` (`config/cors.php`).
3. Klik **Deploy** (aktifkan Auto Deploy bila memakai Git repository).

### 5. Setelah deploy

1. Buat Super Admin pertama lewat Terminal aplikasi Dokploy (atau `docker exec -it <container> php artisan app:create-superadmin`):
   ```bash
   php artisan app:create-superadmin
   ```
   Jangan jalankan `php artisan db:seed` di produksi.
2. Cek kesehatan: `https://sprintly.agsatu.net/api/health` harus `200` dengan `"status":"ok"`.
3. Uji email: `php artisan app:test-mail email@domain.id` (juga tersedia di Settings → Email portal superadmin).
4. Daftarkan di Gitea:
   - OAuth callback: `https://sprintly.agsatu.net/api/gitea/callback`
   - Webhook: `https://sprintly.agsatu.net/api/gitea/webhook` dengan secret sama seperti `GITEA_WEBHOOK_SECRET`
   - Pastikan repo memiliki CI + reviewer agar gate review berjalan penuh.

### 6. Scheduler & queue worker

Aplikasi membutuhkan scheduler untuk `app:send-due-reminders` (01.00) dan `app:prune-archives` (hari terakhir setiap bulan, 02.00). Gate review Gitea **tidak** dijadwalkan periodik — status ditarik saat detail card `Review / Testing` dibuka, sehingga tidak ada polling yang membuang CPU saat aplikasi menganggur.

- **Scheduler** — gunakan fitur **Schedules/Cron** Dokploy pada aplikasi web dengan command `php artisan schedule:run` setiap menit (`* * * * *`). Alternatif: buat Application tambahan dari image yang sama tanpa domain dengan start command `php artisan schedule:work`.
- **Queue worker** — buat Application tambahan dari image yang sama (tanpa domain, tanpa `RUN_MIGRATIONS`), env sama dengan web, volume sama, dengan start command `php artisan queue:work --tries=3`. Saat ini email dikirim sinkron; worker diperlukan bila job antrean ditambahkan.
- **Pulse daemon** — untuk card **Servers** (CPU/RAM/disk), buat Application tambahan dari image yang sama (tanpa domain, tanpa `RUN_MIGRATIONS`) dengan start command `php artisan pulse:check`. Setelah setiap deploy, jalankan `php artisan pulse:restart` (atau restart service).
- Jika memakai **Dokploy Compose**, definisikan service terpisah untuk web (default command image), scheduler (`command: php artisan schedule:work`), worker (`command: php artisan queue:work --tries=3`), dan Pulse (`command: php artisan pulse:check`); hanya service web yang diberi Domain dan `RUN_MIGRATIONS=true`.

### 7. Update aplikasi

Push ke branch `master` di GitHub:
- `.github/workflows/ci.yml` menjalankan build, `tsc`, Pest, Vitest, dan Playwright.
- `.github/workflows/ghcr.yml` build + push image `ghcr.io/mdafftfa/sprintly:latest` lalu prune versi lama (simpan 10 terbaru).
- Dokploy dengan Auto Deploy / sumber Docker Image akan menarik image terbaru saat redeploy. Untuk pin versi gunakan tag `sha-xxxx` dari daftar tag GHCR.

Checklist produksi tetap: backup database + volume `/app/storage` + `/app/public/uploads`, monitoring uptime `/api/health`, dan rotasi secret berkala.

## Arsitektur

```mermaid
flowchart TD
    U[Browser] -->|Inertia + React| W[Laravel Web]
    W --> API[REST API /api - JWT]
    API --> S[Service Layer]
    S --> DB[(PostgreSQL)]
    S -->|REST + Webhook| G[Gitea]
    SCH[Scheduler] -->|send-due-reminders 01:00| S
    SCH -->|prune-archives akhir bulan 02:00| S
    U -->|buka detail card Review| S
```

Lapisan service utama: `CardService`, `BoardService`, `WorkspaceService`, `GiteaService`, `GiteaReviewService`, `CardApprovalService`, `ArchiveService`, `NotificationService`, `PermissionService`.

---

## Perintah Harian

```bash
php artisan serve                 # server
npm run dev                       # vite dev
php artisan migrate --seed        # reset + akun seeder (workspace kosong)

php artisan app:sync-review-states        # tarik status CI & review Gitea (manual/opsional)
php artisan app:prune-archives            # pangkas arsip > 90 hari
php artisan app:send-due-reminders        # reminder tenggat
php artisan app:remove-cards-without-creator --dry-run
php artisan app:create-superadmin         # buat Super Admin pertama (produksi)
```

## Testing & Pemeriksaan

```bash
composer test            # Pint + PHPStan (level 7) + Pest (backend)
npm run test:unit        # Vitest + React Testing Library (frontend, 22 tes)
npx tsc --noEmit         # cek tipe TypeScript
npm run build            # build produksi frontend
npx playwright install chromium   # sekali, jika browser belum tersedia
npm run test:e2e         # Playwright E2E (21 tes)
```

Status saat ini: **Pint bersih, PHPStan 0 error, Pest 159 lulus (1045 assertion), Vitest 22 lulus, Playwright E2E 21 lulus**, `tsc` bersih, `build` sukses.

E2E mencakup landing page, autentikasi, lupa & reset password, alur status member (To Do → In Progress → Review / Testing, reject assignee → kembali In Progress), persetujuan assignee sampai Done (member + admin), notifikasi, arsip/pemulihan board, manajemen pengguna Superadmin (buat & nonaktifkan), wiki (buat/edit/cari/hapus dokumen), pengaturan (panel platform & email uji SMTP superadmin, logout member), timer via UI (Mulai Timer di halaman card → widget sidebar → hentikan, tambah/hapus entry manual), filter board (judul/prioritas/label/assignee/tenggat), avatar & nama pembuat/pengerja card, filter workspace (Organisasi/Tahun/Bulan), tampilan mobile (menu navigasi), serta akses per peran (member vs admin).

E2E memakai database SQLite terpisah `database/e2e.sqlite` dan server di `http://127.0.0.1:8899`; perintah webServer di `playwright.config.ts` otomatis menjalankan `migrate:fresh --seed` dengan `SEED_DEMO_WORKSPACE=true` pada database khusus itu sehingga database pengembangan (PostgreSQL) tidak tersentuh.

CI GitHub Actions (`.github/workflows/ci.yml`) menjalankan `npm run build`, `npx tsc --noEmit`, `composer test`, `npm run test:unit`, dan `npm run test:e2e` pada setiap push/PR ke `master`.

---

## Route Utama

| Path | Kegunaan |
| --- | --- |
| `/` | Landing page |
| `/login`, `/register` | Login (email/password & Gitea) |
| `/superadmin/dashboard`, `/admin/dashboard`, `/member/dashboard` | Dashboard sesuai role |
| `/superadmin/settings`, `/admin/settings`, `/member/settings` | Pengaturan per role (sama dengan `/settings`) |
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
| `/pulse` | Dashboard monitoring Laravel Pulse (Superadmin, Basic Auth) |
| `POST /api/gitea/webhook` | Webhook publik Gitea (verifikasi HMAC) |
| `/api/health` | Health check |

---

## Kesiapan Produksi

Untuk **produksi penuh**, item berikut masih perlu disiapkan (sebagian butuh akses/infra):

- [ ] **Deploy** — tersedia `Dockerfile` + workflow GHCR; panduan lengkap ada di [Deployment di Dokploy](#deployment-di-dokploy). Untuk server manual: root web ke `public/`.
- [x] **CI/CD GitHub Actions** — `.github/workflows/ci.yml` menjalankan build, tsc, Pest, Vitest, Playwright E2E; `.github/workflows/ghcr.yml` build/push/prune image GHCR saat push ke `master`.
- [x] **Docker image** — `Dockerfile` multi-stage (FrankenPHP PHP 8.5, Node 22 build, ekstensi PostgreSQL/GD/Intl/Zip), healthcheck `/api/health`, `docker/entrypoint.sh` (`RUN_MIGRATIONS`, `OPTIMIZE`).
- [ ] **Env produksi**: `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` HTTPS, `FRONTEND_URL`, `BACKEND_URL`, `DB_CONNECTION=pgsql`, `SESSION_SECURE_COOKIE=true`, `LOG_STACK=daily`, `LOG_LEVEL=warning`, `APP_KEY`, `JWT_SECRET`, `PAT_ENCRYPTION_KEY`, `ALLOW_REGISTRATION=false`. CORS hanya mengizinkan origin `FRONTEND_URL` dan `APP_URL` (`config/cors.php`).
- [ ] Di belakang reverse proxy: isi `TRUSTED_PROXIES` (mis. IP nginx/load balancer atau `*` bila proxy internal), lalu `php artisan config:cache`.
- [ ] **Buat Super Admin pertama**: `php artisan app:create-superadmin` (role bawaan otomatis disiapkan). Jangan jalankan `db:seed` di produksi.
- [ ] **Scheduler** via cron (`* * * * * php artisan schedule:run`) dan **queue worker** via supervisor (saat ini email dikirim sinkron; worker belum wajib). Untuk metrik server Pulse, jalankan juga daemon `php artisan pulse:check` (Supervisor/service terpisah).
- [ ] **Gmail SMTP** (sudah tersedia & teruji) + rotasi App Password secara berkala.
- [ ] **Deploy asset & migrasi**: `composer install --no-dev --optimize-autoloader`, `npm ci && npm run build`, `php artisan migrate --force`, `php artisan optimize`.
- [ ] **Backup** database + `public/uploads` + `storage/app` terjadwal & uji restore. Rotasi secret bila pernah bocor.
- [ ] **Gitea**: `GITEA_*` env, callback OAuth, webhook (`BACKEND_URL/api/gitea/webhook` + secret sama), dan repo dengan **CI + reviewer aktif** untuk gate review.
- [x] **Monitoring aplikasi** — Laravel Pulse di `/pulse` (Superadmin, Basic Auth) untuk request/latensi, slow query, exception, cache, queue, dan metrik server. Sisa: error tracker (Sentry/Flare) + uptime check eksternal ke `/api/health`.
- [x] **Tes otomatis** — Pest 159/159, Vitest 22/22, Playwright E2E 21/21 (landing, auth, lupa/reset password, alur status card termasuk reject, persetujuan assignee, notifikasi, arsip/pulihkan, manajemen pengguna superadmin, wiki, pengaturan/logout, pelacakan waktu via UI, filter board, avatar pembuat/pengerja, filter workspace, tampilan mobile, akses per peran) berjalan di CI.
- [ ] Perluas cakupan E2E (koneksi Gitea nyata, audit aksesibilitas) dan hardening opsional: blokir eksekusi PHP di `/uploads` pada reverse proxy, serta error tracker (Sentry/Flare).

---

## Lisensi

Internal AGSATU.
