# AGSATU Task Manager

Aplikasi task manager mirip Trello/ClickUp dengan integrasi Gitea internal perusahaan. Dibuat sebagai deliverable Kerja Praktik (KP) magang di AGSATU.

> 📖 **Cara memakai aplikasinya** (untuk pengguna): lihat [USER_GUIDE.md](./USER_GUIDE.md) — panduan board, card, checklist, dan integrasi Gitea.
>
> 🔍 **Status fitur & celah yang diketahui** (untuk pengembang): lihat [FEATURE_AUDIT.md](./FEATURE_AUDIT.md) — mana yang sudah jalan, mana yang cuma ada di API, dan mana yang belum ada.

## Tech Stack

| Layer     | Technology                                             |
| --------- | ------------------------------------------------------ |
| Frontend  | React 18 + Vite + Tailwind CSS + @dnd-kit              |
| Backend   | Node.js + Express + Prisma ORM                         |
| Database  | PostgreSQL 14+                                         |
| Auth      | JWT + bcrypt, plus OAuth2 Gitea untuk login/register   |
| Integrasi | Gitea REST API (https://gitea.agsatu.net)              |
| Email     | Nodemailer — kalau SMTP kosong, email cuma di-log      |
| Testing   | Jest + Supertest (backend)                             |
| Aset UI   | IBM Plex Sans & Mono (@fontsource), ikon lucide-react  |

## Struktur Proyek (monorepo npm workspaces)

Satu repository, satu `package.json` root, dua workspace (`backend` + `frontend`).
Dependency di-install **sekali dari root** lalu di-hoist ke `node_modules` root —
tidak ada lagi `npm install` terpisah di tiap folder, dan hanya ada satu
`package-lock.json` untuk seluruh repo.

```
agsatu-task-manager/
├── package.json      # Workspace root: daftar workspace + script orkestrasi
├── package-lock.json # Satu lockfile untuk seluruh repo
├── docker-compose.yml
├── README.md         # Dokumen ini
├── USER_GUIDE.md     # Panduan pemakaian untuk pengguna
├── FEATURE_AUDIT.md  # Audit fitur (apa yang jalan, apa yang cuma di API)
├── scripts/          # Harness uji (toggle-test.sh)
├── backend/          # workspace: Express REST API + Prisma
│   ├── prisma/       # Schema, migrasi & seed
│   ├── src/          # Routes, controllers, services, middlewares
│   ├── tests/        # Jest + Supertest (+ helper database test)
│   ├── uploads/      # Avatar user (di-gitignore, dibuat otomatis)
│   └── Dockerfile    # Build context-nya root monorepo, bukan backend/
├── frontend/         # workspace: React + Vite + Tailwind
│   ├── public/       # favicon.png
│   └── src/          # Components, pages, contexts, services, assets
└── graphify-out/     # Artefak knowledge graph (generate, di-gitignore)
```

### Perintah dari root

| Perintah                                   | Fungsi                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------- |
| `npm install`                              | Install dependency semua workspace sekaligus                               |
| `npm run setup`                            | `npm install` + generate Prisma Client (jalankan setelah clone)            |
| `npm run dev`                              | Frontend (Vite) di `:5173`                                                 |
| `npm run server`                           | Backend (nodemon) di `:5000`                                               |
| `npm run dev:all`                          | Backend + frontend sekaligus dalam satu terminal                           |
| `npm run dev:backend` / `dev:frontend`     | Alias lama: sama dengan `server` / `dev`                                   |
| `npm run start`                            | Backend tanpa nodemon (dipakai di lingkungan produksi/Docker)              |
| `npm run build`                            | Build frontend ke `frontend/dist`                                          |
| `npm test`                                 | Test backend (Jest + Supertest) — butuh PostgreSQL                         |
| `npm run test:toggle`                      | Uji UI toggle board di headless Chrome (butuh `google-chrome-stable`)      |
| `npm run db:seed` / `db:reset`             | Seed / reset database backend                                              |
| `npm run prisma:migrate` / `prisma:studio` | Migrasi / Prisma Studio di workspace backend                               |
| `npm run prisma:migrate:deploy`            | Terapkan migrasi yang sudah ada tanpa bikin migrasi baru (dipakai Docker)  |

Perintah menyasar satu workspace langsung juga bisa, mis. `npm run dev -w backend`.
Script di dalam folder workspace (`cd backend && npm run dev`) tetap jalan seperti
biasa, tapi perintah root lebih disarankan supaya konsisten.

## Quick Start (dari nol)

### Prasyarat

- Node.js 18+
- npm 8+ (repo ini memakai npm workspaces, jadi jangan pakai yarn/pnpm)
- PostgreSQL 14+ berjalan lokal

### 1. Masuk ke folder repo

```bash
cd agsatu-task-manager
```

### 2. Install dependency (sekali untuk semua workspace)

```bash
npm run setup      # npm install + generate Prisma Client
```

Semua dependency masuk ke `node_modules` root dan dipakai bareng kedua workspace,
jadi tidak perlu `npm install` lagi di dalam `backend/` atau `frontend/`.

### 3. Konfigurasi environment

```bash
cp backend/.env.example backend/.env     # isi DATABASE_URL, JWT_SECRET, PAT_ENCRYPTION_KEY
cp frontend/.env.example frontend/.env   # VITE_API_URL (default sudah benar untuk dev)
```

### 4. Siapkan database

```bash
npm run prisma:migrate   # terapkan semua migrasi yang ada
npm run db:seed          # data awal (opsional)
```

Kalau sedang membuat migrasi **baru**, jalankan dari folder workspace-nya:
`cd backend && npx prisma migrate dev --name <nama-migrasi>`.

### 5. Jalankan aplikasi

Dua terminal, dijalankan dari root repo:

```bash
npm run server   # terminal 1 — backend  http://localhost:5000
npm run dev      # terminal 2 — frontend http://localhost:5173
```

Mau satu terminal saja? `npm run dev:all` menjalankan keduanya sekaligus
(output diberi prefix `[backend]` dan `[frontend]`).

### 6. Login

Gunakan akun seed:

- **Email:** `alice@agsatu.net` / **Password:** `password123` (Owner)
- **Email:** `bob@agsatu.net` / **Password:** `password123` (Admin)
- **Email:** `charlie@agsatu.net` / **Password:** `password123` (Member)

## Menjalankan Test

Test backend memakai Jest + Supertest dan **selalu** menyasar database terpisah
dari database development:

```bash
npm test                 # dari root (menyasar workspace backend)
npm test -w backend      # bentuk eksplisit
```

Cara kerjanya:

- Nama database test diturunkan dari `DATABASE_URL` dengan menambah akhiran `_test`
  (`agsatu_taskmanager` → `agsatu_taskmanager_test`), atau diisi manual lewat
  `TEST_DATABASE_URL`.
- Kalau nama database hasilnya **tidak** berakhiran `_test`, test dibatalkan
  sebelum jalan — jadi database development tidak akan tersentuh.
- Skema database test disiapkan otomatis lewat `prisma db push` sebelum test
  pertama berjalan, jadi database-nya harus bisa diakses (PostgreSQL hidup) tapi
  tidak perlu diisi data manual.

## Menjalankan dengan Docker (opsional)

Cara tercepat menjalankan PostgreSQL + backend tanpa install Postgres manual.
Tiga perintah, dijalankan dari **root repo**:

```bash
cp backend/.env.example backend/.env && $EDITOR backend/.env  # isi minimal DATABASE_URL, JWT_SECRET, PAT_ENCRYPTION_KEY
docker compose up --build
curl http://localhost:5000/api/health
```

Frontend tetap dijalankan manual di host (`npm run dev`) supaya hot-reload cepat.
Detail lengkapnya (kenapa build context ada di root, kenapa Postgres container
dipublish ke `:5433`, dsb) ada di [backend/README.md](./backend/README.md).

## Environment Variables

### Backend (`backend/.env`)

| Variable                                                    | Deskripsi                                | Contoh                                                                               |
| ----------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------ |
| `PORT`                                                      | Port server                              | `5000`                                                                               |
| `NODE_ENV`                                                  | Environment                              | `development`                                                                        |
| `TRUST_PROXY`                                               | Jumlah hop reverse proxy                 | `1` (di belakang nginx)                                                              |
| `BACKEND_URL`                                               | URL publik backend (dipakai webhook Gitea) | `https://api.agsatu.net`                                                             |
| `DATABASE_URL`                                              | URL koneksi PostgreSQL                   | `postgresql://user:pass@localhost:5432/agsatu_taskmanager?schema=public`             |
| `JWT_SECRET`                                                | Secret key untuk JWT                     | Random string 32+ chars                                                              |
| `JWT_EXPIRES_IN`                                            | Expired token                            | `7d`                                                                                 |
| `GITEA_BASE_URL`                                            | URL instance Gitea                       | `https://gitea.agsatu.net`                                                           |
| `GITEA_WEBHOOK_SECRET`                                      | Secret untuk verifikasi webhook          | Random string                                                                        |
| `GITEA_OAUTH_CLIENT_ID` / `_SECRET` / `_REDIRECT_URI`       | Login/register via akun Gitea            | Lihat backend/README.md                                                              |
| `SMTP_HOST` / `_PORT` / `_USER` / `_PASS` / `_FROM`         | Kirim email reset password               | Kosong = link reset cuma muncul di console log                                       |
| `PAT_ENCRYPTION_KEY`                                        | Key enkripsi PAT (32 bytes hex)          | Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `FRONTEND_URL`                                              | URL frontend untuk CORS & link email     | `http://localhost:5173`                                                              |

Variable **wajib** supaya server bisa nyala: `DATABASE_URL`, `JWT_SECRET`,
`PAT_ENCRYPTION_KEY`. Keterangan lengkap per variable (termasuk mana yang wajib
untuk fitur Gitea) ada di [backend/README.md](./backend/README.md).

### Frontend (`frontend/.env`)

| Variable       | Deskripsi       | Contoh                      |
| -------------- | --------------- | --------------------------- |
| `VITE_API_URL` | URL backend API | `http://localhost:5000/api` |

## Identitas Visual

Tampilan frontend mengikuti logo AGSATU yang baru: minimal, flat, kalem.

| Warna             | Nilai     | Dipakai untuk                                              |
| ----------------- | --------- | ---------------------------------------------------------- |
| Navy              | `#092055` | Teks/ink utama dan tombol primary (`slate-900`)            |
| Blue              | `#2790FC` | Aksen utama (`brand-500`): link, fokus, status berjalan     |
| Hijau             | `#48CD96` | Aksen kecil saja (`accent-green`): dot status "selesai"     |
| Oranye            | `#FCAB3E` | Aksen kecil saja (`accent-orange`): dot status "menunggu"   |

- Aset logo: `frontend/src/assets/logo-mark.png` (header & halaman auth),
  `logo-full.png`, dan favicon `frontend/public/favicon.png`
  (plus `theme-color` `#092055` di `frontend/index.html`).
- Arah desain: no gradient (logo PNG satu-satunya sumber warna bertingkat), no glow,
  no blur, no bayangan berwarna, no emoji/ilustrasi dekoratif.
- Penyimpangan yang **masih ada** di kode (hasil pemeriksaan `frontend/src`): fade tepi
  kanan board di `frontend/src/pages/BoardPage.jsx:481` (`bg-gradient-to-l`, khusus
  mobile) dan ikon emoji ⚠️ di `frontend/src/pages/DashboardPage.jsx:399`. Selebihnya
  bersih: tidak ada `backdrop-blur`/`blur-*`, tidak ada `shadow-[...]`, dan bayangan
  yang dipakai cuma `shadow-pop`/`shadow-modal` dari `tailwind.config.js`. Lihat
  `FEATURE_AUDIT.md` untuk daftar pekerjaan perapian.
- Font: IBM Plex Sans & IBM Plex Mono.
- Definisi palet lengkap ada di `frontend/tailwind.config.js`.

## Fitur Checklist

Aplikasi punya dua jenis checklist:

- **Checklist Card** — sub-tugas di dalam satu card. Checklist ini dikelola dari detail card dan tidak terhubung ke Gitea.
- **Checklist Kolom** — kriteria selesai untuk satu kolom/list. Checklist ini dikelola dari bagian bawah kolom dan dapat ditautkan ke issue Gitea.

Card yang tertaut ke issue tersebut otomatis ditandai selesai saat commit atau pull request menyebut nomor issue-nya. Commit repo workspace bisa dilihat di panel **Riwayat commit** pada halaman board.

### Backend

- [x] Struktur folder (routes, controllers, services, middlewares, validators)
- [x] Koneksi PostgreSQL via Prisma ORM
- [x] Skema database lengkap (users, workspaces, boards, lists, cards, labels, comments, gitea_links, activity_log, checklist, notifications, push_events, docs, time_entries)
- [x] Auth: register, login, JWT, bcrypt
- [x] Auth: login/register via Gitea OAuth2
- [x] Lupa & reset password (link email; SMTP opsional dengan fallback log)
- [x] Middleware auth + role-based permission (owner/admin/member)
- [x] Rate limiting di endpoint sensitif (login/register/reset/oauth)
- [x] CRUD Workspace
- [x] CRUD Board
- [x] CRUD List/Kolom (dengan posisi)
- [x] CRUD Card (dengan reorder/drag-drop position)
- [x] CRUD Label
- [x] CRUD Comment
- [x] Card Assignment (assign/unassign user)
- [x] Label Assignment ke Card
- [x] Checklist card dan checklist kolom
- [x] Activity Log per card
- [x] Notifikasi in-app + browser (undangan, event Gitea, assign card, komentar card, reminder tenggat)
- [x] Reminder tenggat otomatis: job in-process tiap 15 menit mengirim notifikasi sekali saat card jatuh tempo dan sekali saat lewat (assignee + owner/admin), anti-duplikat lewat `dedupeKey`
- [x] Undangan workspace (cari user, accept/decline, keluarkan member + bersihkan assignment-nya)
- [x] Ringkasan dampak sebelum hapus (workspace/board/putus PAT Gitea)
- [x] Arsip (soft delete) board & card: `DELETE` mengarsipkan, `POST /:id/restore` memulihkan, `?permanent=true` menghapus permanen
- [x] Wiki internal per workspace (tree, editor markdown, pencarian, soft delete)
- [x] Integrasi Gitea: simpan PAT terenkripsi (AES-256-GCM)
- [x] Integrasi Gitea: connect workspace ↔ repo + auto-register webhook
- [x] Integrasi Gitea: link card ke issue, sync status, dan unlink issue
- [x] Integrasi Gitea: import banyak issue jadi card
- [x] Integrasi Gitea: webhook handler (push, issues, PR events) + riwayat commit board
- [x] Integrasi Gitea: push dokumen wiki internal ke Gitea Wiki
- [x] Upload avatar (crop di frontend, file disimpan backend)
- [x] Validasi request (express-validator)
- [x] Error handling middleware
- [x] Test otomatis (Jest + Supertest): urutan card & endpoint auth
- [x] Seed data
- [x] Docker (PostgreSQL + backend via `docker compose`)

### Frontend

- [x] Halaman Login, Register, Lupa Password, Reset Password
- [x] Halaman callback OAuth Gitea
- [x] Auth Context + Protected Routes
- [x] Dashboard Workspace & Board list
- [x] Buat Workspace baru
- [x] Buat Board baru
- [x] Board view ala Trello (kolom + card)
- [x] Drag-and-drop card antar kolom (@dnd-kit)
- [x] Buat List baru
- [x] Buat Card baru
- [x] Modal detail card (deskripsi, assignee, label, due date, priority, komentar, timeline aktivitas, panel Gitea)
- [x] Edit judul & deskripsi card
- [x] Modal **Arsip** per workspace: pulihkan atau hapus permanen board/card yang dihapus
- [x] Tambah/hapus label di card
- [x] Tambah komentar
- [x] Checklist kolom + riwayat commit Gitea
- [x] Import issue Gitea jadi card
- [x] Panel Gitea di card (link/sync/unlink issue)
- [x] Halaman Wiki per workspace
- [x] Halaman Settings (connect/disconnect Gitea, upload avatar dengan crop)
- [x] Notifikasi in-app + undangan masuk
- [x] Search & filter card di board (debounced) — judul, priority, tenggat (lewat / hari ini / 7 hari), label, assignee
- [x] Badge tenggat di card: merah **LEWAT** untuk yang lewat tenggat, kuning **HARI INI** (card selesai dikecualikan)
- [x] Reminder tenggat masuk ke lonceng notifikasi (tidak perlu refresh manual — feed di-poll)
- [x] Rename & hapus kolom dari header kolom (desktop hover / menu ⋯ di mobile)
- [x] Kelola label board (buat/ubah/hapus) lewat modal **Kelola label**
- [x] Responsive design
- [x] Toast notifications
- [x] Tema mengikuti palet logo (lihat bagian Identitas Visual)

### Ada di API, tapi belum ada UI-nya

Bagian ini jujur mencatat fitur yang endpoint-nya sudah jalan tapi belum
disambungkan ke antarmuka (detail bukti per file ada di [FEATURE_AUDIT.md](./FEATURE_AUDIT.md)):

- Time tracking (timer, entri manual, laporan) — semua endpoint dan modelnya ada
- Restore dokumen wiki yang sudah dihapus

### Belum ada

- Attachment file di card (upload yang ada baru avatar)
- Ubah role anggota / transfer ownership, verifikasi email, penutupan registrasi publik
- Notifikasi email untuk undangan/penugasan (email hanya dipakai untuk reset password)
- Reminder tenggat lewat email (yang berjalan baru notifikasi in-app)
- Real-time update (WebSocket) — perubahan dari user lain masih perlu refresh
- CI, Dockerfile frontend, runbook backup/restore database

## Asumsi & Catatan

1. **ORM Choice:** Dipilih **Prisma** karena type-safety, migrasi otomatis, dan DX yang lebih baik dibanding Sequelize/pg raw.

2. **Gitea API Endpoints** — Endpoint yang digunakan mengikuti standar Gitea REST API v1:
   - `GET /api/v1/repos/{owner}/{repo}/issues/{index}`
   - `POST /api/v1/repos/{owner}/{repo}/issues`
   - `GET /api/v1/repos/{owner}/{repo}/commits`
   - `GET /api/v1/repos/{owner}/{repo}/branches`
   - `GET /api/v1/repos/{owner}/{repo}/pulls`

   **[perlu verifikasi ke dokumentasi Gitea]** — Pastikan instance Gitea di `gitea.agsatu.net` menggunakan API path yang sama (`/api/v1`). Jika berbeda, sesuaikan di `giteaService.js`.

3. **PAT Encryption** — Menggunakan AES-256-GCM dengan key 32 bytes. Key harus di-generate dan disimpan aman di `.env`.

4. **Webhook** — Endpoint `POST /api/gitea/webhook` harus di-expose ke internet (via ngrok/cloudflared) agar Gitea bisa mengirim event. `BACKEND_URL` di `.env` harus menunjuk ke URL publik itu.

5. **Drag-and-drop** — Menggunakan `@dnd-kit` (modern, accessible, aktif maintenance) dibanding `react-beautiful-dnd` (deprecated).

6. **Database test** — Test selalu menyasar database bernama `*_test`, terpisah dari database development (lihat bagian Menjalankan Test).

## API Endpoints

Daftar lengkap endpoint per resource ada di [backend/README.md](./backend/README.md).

## Lisensi

Internal AGSATU — untuk keperluan Kerja Praktik.
