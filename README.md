# AGSATU Task Manager

Aplikasi task manager mirip Trello/ClickUp dengan integrasi Gitea internal perusahaan. Dibuat sebagai deliverable Kerja Praktik (KP) magang di AGSATU.

> 📖 **Cara memakai aplikasinya** (untuk pengguna): lihat [USER_GUIDE.md](./USER_GUIDE.md) — panduan board, card, checklist, dan integrasi Gitea.

## Tech Stack

| Layer     | Technology                                |
| --------- | ----------------------------------------- |
| Frontend  | React 18 + Vite + Tailwind CSS + @dnd-kit |
| Backend   | Node.js + Express + Prisma ORM            |
| Database  | PostgreSQL 14+                            |
| Auth      | JWT + bcrypt                              |
| Integrasi | Gitea REST API (https://gitea.agsatu.net) |

## Struktur Proyek (monorepo npm workspaces)

Satu repository, satu `package.json` root, dua workspace (`backend` + `frontend`).
Dependency di-install **sekali dari root** lalu di-hoist ke `node_modules` root —
tidak ada lagi `npm install` terpisah di tiap folder, dan hanya ada satu
`package-lock.json` untuk seluruh repo.

```
proyek-kp/
├── package.json      # Workspace root: daftar workspace + script orkestrasi
├── package-lock.json # Satu lockfile untuk seluruh repo
├── docker-compose.yml
├── scripts/          # Harness uji (toggle-test.sh)
├── backend/          # workspace: Express REST API + Prisma
│   ├── prisma/       # Schema, migrasi & seed
│   └── src/          # Routes, controllers, services, middlewares
└── frontend/         # workspace: React + Vite + Tailwind
    └── src/          # Components, pages, contexts, services
```

### Perintah dari root

| Perintah                             | Fungsi                                                      |
| ------------------------------------ | ----------------------------------------------------------- |
| `npm install`                        | Install dependency semua workspace sekaligus                 |
| `npm run setup`                      | `npm install` + generate Prisma Client (jalankan setelah clone) |
| `npm run dev`                        | Frontend (Vite) di `:5173`                                   |
| `npm run server`                     | Backend (nodemon) di `:5000`                                 |
| `npm run dev:all`                    | Backend + frontend sekaligus dalam satu terminal             |
| `npm run dev:backend` / `dev:frontend` | Alias lama: sama dengan `server` / `dev`                    |
| `npm run build`                      | Build frontend ke `frontend/dist`                            |
| `npm test`                           | Test backend (Jest) — butuh PostgreSQL                       |
| `npm run test:toggle`                | Uji toggle board di headless Chrome                          |
| `npm run db:seed` / `db:reset`       | Seed / reset database backend                                |
| `npm run prisma:migrate` / `prisma:studio` | Migrasi / Prisma Studio di workspace backend          |

Perintah menyasar satu workspace langsung juga bisa, mis. `npm run dev -w backend`.
Script di dalam folder workspace (`cd backend && npm run dev`) tetap jalan seperti
biasa, tapi perintah root lebih disarankan supaya konsisten.

## Quick Start (dari nol)

### Prasyarat

- Node.js 18+
- npm 8+ (repo ini memakai npm workspaces, jadi jangan pakai yarn/pnpm)
- PostgreSQL 14+ berjalan lokal

### 1. Clone / Masuk ke folder proyek

```bash
cd proyek-kp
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

## Environment Variables

### Backend (`backend/.env`)

| Variable               | Deskripsi                       | Contoh                                                                               |
| ---------------------- | ------------------------------- | ------------------------------------------------------------------------------------ |
| `PORT`                 | Port server                     | `5000`                                                                               |
| `NODE_ENV`             | Environment                     | `development`                                                                        |
| `DATABASE_URL`         | URL koneksi PostgreSQL          | `postgresql://user:pass@localhost:5432/agsatu_taskmanager?schema=public`             |
| `JWT_SECRET`           | Secret key untuk JWT            | Random string 32+ chars                                                              |
| `JWT_EXPIRES_IN`       | Expired token                   | `7d`                                                                                 |
| `GITEA_BASE_URL`       | URL instance Gitea              | `https://gitea.agsatu.net`                                                           |
| `GITEA_WEBHOOK_SECRET` | Secret untuk verifikasi webhook | Random string                                                                        |
| `PAT_ENCRYPTION_KEY`   | Key enkripsi PAT (32 bytes hex) | Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `FRONTEND_URL`         | URL frontend untuk CORS         | `http://localhost:5173`                                                              |

### Frontend (`frontend/.env`)

| Variable       | Deskripsi       | Contoh                      |
| -------------- | --------------- | --------------------------- |
| `VITE_API_URL` | URL backend API | `http://localhost:5000/api` |

## Fitur Checklist

Aplikasi punya dua jenis checklist:

- **Checklist Card** — sub-tugas di dalam satu card. Checklist ini dikelola dari detail card dan tidak terhubung ke Gitea.
- **Checklist Kolom** — kriteria selesai untuk satu kolom/list. Checklist ini dikelola dari bagian bawah kolom dan dapat ditautkan ke issue Gitea.

Checklist Kolom bisa otomatis selesai saat commit atau pull request menyebut nomor issue yang tertaut. Aktivitas tersebut muncul di **Push Tracker**.

### Backend

- [x] Struktur folder (routes, controllers, services, middlewares, validators)
- [x] Koneksi PostgreSQL via Prisma ORM
- [x] Skema database lengkap (users, workspaces, boards, lists, cards, labels, comments, gitea_links, activity_log)
- [x] Auth: register, login, JWT, bcrypt
- [x] Middleware auth + role-based permission (owner/admin/member)
- [x] CRUD Workspace
- [x] CRUD Board
- [x] CRUD List/Kolom (dengan posisi)
- [x] CRUD Card (dengan reorder/drag-drop position)
- [x] CRUD Label
- [x] CRUD Comment
- [x] Card Assignment (assign/unassign user)
- [x] Label Assignment ke Card
- [x] Activity Log
- [x] Integrasi Gitea: simpan PAT terenkripsi (AES-256-GCM)
- [x] Integrasi Gitea: link card ke issue
- [x] Integrasi Gitea: sync status issue
- [x] Integrasi Gitea: unlink issue
- [x] Integrasi Gitea: webhook handler (push, issues, PR events)
- [x] Validasi request (express-validator)
- [x] Error handling middleware
- [x] Seed data

### Frontend

- [x] Halaman Login
- [x] Halaman Register
- [x] Auth Context + Protected Routes
- [x] Dashboard Workspace & Board list
- [x] Buat Workspace baru
- [x] Buat Board baru
- [x] Board view ala Trello (kolom + card)
- [x] Drag-and-drop card antar kolom (@dnd-kit)
- [x] Buat List baru
- [x] Buat Card baru
- [x] Modal detail card (deskripsi, assignee, label, due date, priority)
- [x] Edit judul & deskripsi card
- [x] Tambah/hapus label di card
- [x] Tambah komentar
- [x] Panel Gitea di card (link/sync/unlink issue)
- [x] Halaman Settings (connect/disconnect Gitea)
- [x] Responsive design
- [x] Toast notifications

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

4. **Webhook** — Endpoint `POST /api/gitea/webhook` harus di-expose ke internet (via ngrok/cloudflared) agar Gitea bisa mengirim event.

5. **Drag-and-drop** — Menggunakan `@dnd-kit` (modern, accessible, aktif maintenance) dibanding `react-beautiful-dnd` (deprecated).

## API Endpoints

Lihat [backend/README.md](./backend/README.md) untuk daftar lengkap endpoint.

## Lisensi

Internal AGSATU — untuk keperluan Kerja Praktik.
