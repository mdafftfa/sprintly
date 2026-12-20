# PRD — Sprintly (AGSATU Task Manager) — Portal Superadmin / Admin / Member

> Dokumen ini adalah acuan tunggal (*single source of truth*) untuk melanjutkan project sampai **siap dipakai** di lingkungan CV AGSATU Kediri.
> **Ruang lingkup: halaman portal (Superadmin, Admin, Member). Halaman Landing Page TIDAK diubah / di luar lingkup.**

| Item | Keterangan |
|---|---|
| Nama Produk | Sprintly — AGSATU Task Manager |
| Pemilik Produk | CV AGSATU Kediri |
| Status Dokumen | Baseline (v1.1) — disusun dari kondisi kode saat ini |
| Terakhir diperbarui | 2026-12-16 |
| Basis kode | Laravel 13.46 (PHP 8.5) + Inertia v3 + React (TypeScript) + Tailwind v4 + PostgreSQL |
| Kualitas saat ini | `composer test` hijau (Pint + **PHPStan 0 error** + Pest **157/157**) · Vitest **22/22** · Playwright E2E **21/21** · `tsc --noEmit` bersih · `npm run build` sukses |

---

## 0. Cara Memakai Dokumen Ini

- **Product Owner / pemilik (CV AGSATU):** baca §1–§3, §14 (kriteria penerimaan), §15 (roadmap), §17 (go-live), §24 (metrik), §25 (pertanyaan terbuka).
- **Tech Lead / Backend:** baca §4, §7, §8, §13 (backlog), §22 (kontrak API), §27 (strategi rilis).
- **Frontend:** baca §5, §10, §21 (spesifikasi UI per halaman), §11.
- **QA:** baca §14, §18 (user stories), §23 (strategi pengujian), Lampiran D (peta uji).
- **DevOps:** baca §12, §27 (rilis), Lampiran A (perintah), Lampiran C (env).

**Konvensi ID (stabil, jangan diubah saat revisi; tambah di akhir):**
- `FR-xx` = functional requirement · `NFR-xx` = non-functional · `US-xx` = user story · `OQ-xx` = open question.
- Prioritas memakai **P0 / P1 / P2** (§13): P0 = blocker go-live, P1 = penting, P2 = pengembangan.
- **Baseline** = kondisi kode saat ini; **Target** = kondisi setelah P0/P1 selesai.

---

## 1. Latar Belakang & Tujuan

Sprintly adalah aplikasi manajemen proyek internal yang **menggabungkan board Kanban** (ala Trello/Jira) dengan **integrasi Gitea** (repo, issue, commit). Tujuannya:

1. Setiap **repo Gitea otomatis menjadi Workspace** di Sprintly (sinkron dua arah untuk nama, deskripsi, avatar/logo repo, dan URL).
2. Issue baru di Gitea **otomatis masuk** sebagai card di kolom **To Do**.
3. Tim AGSATU bisa mengelola pekerjaan (board, card, label, checklist, komentar, time tracking, wiki/doc) dalam satu portal.

**Definisi sukses:** tim AGSATU dapat login, melihat workspace yang tersinkron dari Gitea, mengerjakan card, dan seluruh data konsisten — tanpa perlu membuat workspace secara manual.

---

## 2. Ruang Lingkup

### ✅ In Scope (dikerjakan)
- Portal **Superadmin**: dashboard, **manajemen pengguna (buat/ubah role/nonaktifkan)**, konfigurasi organisasi Gitea, pengaturan akun, halaman notifikasi.
- Portal **Admin**: dashboard metrik, daftar workspace, board, card, wiki/doc, arsip, notifikasi, pengaturan.
- Portal **Member**: dashboard "tugas saya", workspace (lihat & kerjakan), board, card, wiki, arsip, notifikasi, pengaturan.
- Integrasi Gitea: OAuth, sinkronisasi repo → workspace, webhook (auto-import issue, status push/issue), tautan card↔issue, commit history, push Gitea Wiki.

### ❌ Out of Scope (JANGAN diubah)
- **Landing page** (`resources/js/pages/landing.tsx` dan komponen `components/landing/*`) — dibekukan.
- Fitur mobile native (bila ada) di luar repo ini.
- Penggantian stack/teknologi.

---

## 3. Peran & Hak Akses

Tiga role global (tabel `roles`) menentukan jenis dashboard; role di dalam workspace (tabel `workspace_members`) menentukan hak di workspace.

**Aturan resolusi peran workspace (`PermissionService::role()`) — deterministik:**
1. `workspace.owner_id == user` → **owner**.
2. Akun global ber-izin `workspaces.manage` (Superadmin/Admin) → **admin** untuk semua workspace.
3. Anggota eksplisit (`workspace_members`) → peran keanggotaannya (owner/admin/member).
4. Selain itu → **member**: tetap boleh melihat semua workspace & mengerjakan card/doc (workspace terbuka), tetapi **tidak boleh** aksi merusak (arsip/hapus board, hubungkan/putuskan repo, kelola label, hapus card).

| Role global | Label | Permission | Portal |
|---|---|---|---|
| `super_admin` | Super Admin | `*` (semua) | `/superadmin/*` |
| `admin` | Admin | `workspaces.manage`, `boards.manage`, `cards.manage`, `docs.manage`, `reports.view`, `gitea.manage` | `/admin/*` |
| `member` | Member | `cards.manage`, `docs.manage`, `reports.view` | `/member/*` |

**Role di workspace:** `owner` (pemilik repo/workspace), `admin`, `member`.

> **Istilah di UI:** role **global** tampil sebagai *Super Admin / Admin / Member*; peran **di dalam workspace** tampil sebagai **Owner / Admin / Member**. Jadi label "Owner" di kartu workspace BUKAN role global baru — itu status kepemilikan workspace (repo).

> **Kebijakan akses (DIPUTUSKAN FINAL — OQ-01):** workspace bersifat **terbuka** — semua pengguna terautentikasi dapat melihat dan mengerjakan workspace/board. Bukan anggota formal diperlakukan sebagai `admin` agar bisa mengelola board. Ini keputusan pemilik produk untuk pemakaian internal AGSATU. (Lihat Bagian 9.)

---

## 4. Arsitektur & Teknologi

| Lapisan | Teknologi |
|---|---|
| Backend | Laravel 13.46, PHP 8.5 |
| Frontend | Inertia v3, React + TypeScript, Tailwind CSS v4, Radix UI, lucide-react |
| Auth | JWT HS256 (bearer token), `AuthenticateJwt` middleware |
| Integrasi | Gitea OAuth 2.0 + Webhook (HMAC SHA-256), Gitea REST API |
| Database | PostgreSQL (produksi), SQLite in-memory (test) |
| Testing | Pest (Feature/API) |
| Build | Vite (`vp` / `npm run build`), Wayfinder untuk route TS |

**Pola backend:** Controller tipis → Service (`app/Services/*`) → Model → Resource (`app/Http/Resources/*`).
**Pola frontend:** `pages/*` (Inertia page) + `components/*` + `hooks/*` + `lib/api.ts`.

---

## 5. Peta Halaman Portal

| Halaman | Route Web | Akses | Komponen |
|---|---|---|---|
| Dashboard Superadmin | `/superadmin/dashboard` | super_admin | `dashboard.tsx` → `SuperAdminDashboard` |
| Pengguna (manajemen akun) | `/superadmin/users` | super_admin | `super-admin-users.tsx` |
| Workspace Superadmin | `/superadmin/workspace` | super_admin | `dashboard.tsx` → `WorkspaceDashboard` |
| Dashboard Admin | `/admin/dashboard` | admin | `dashboard.tsx` → `AdminDashboard` |
| Workspace Admin | `/admin/workspace` | admin | `dashboard.tsx` → `WorkspaceDashboard` |
| Dashboard Member | `/member/dashboard` | member | `dashboard.tsx` → `MemberDashboard` |
| Workspace Member | `/member/workspace` | member | `dashboard.tsx` → `WorkspaceDashboard` |
| Board | `/board/{boardId}` | semua login | `board.tsx` → `BoardScreen` |
| Card (halaman detail) | `/card/{cardId}` | semua login | `card.tsx` → `CardModal variant="page"` |
| Wiki / Doc | `/wiki/{workspaceId}` | semua login | `wiki.tsx` |
| Arsip Workspace | `/workspace/{id}/archive` | semua login | `workspace-archive.tsx` |
| Notifikasi | `/notifications` | semua login | `notifications.tsx` |
| Audit Trail | `/audit-log` | admin & superadmin | `audit-log.tsx` |
| Pengaturan | `/settings` (+ varian per role) | semua login | `settings.tsx` |
| Landing (frozen) | `/` | publik | `landing.tsx` |

**Legacy redirect:** `/superadmin` → `/superadmin/dashboard`, `/admin` → `/admin/dashboard`, `/member` → `/member/dashboard`.

---

## 6. Modul & Fitur

### 6.1 Superadmin
| Fitur | Detail | Endpoint |
|---|---|---|
| Ringkasan platform | Total workspace, board, pengguna, status Gitea | `GET /api/dashboard/super-admin` |
| Workspace | Daftar workspace (= repo Gitea), board di dalamnya, pintasan arsip & repo | `GET /api/workspaces`, `GET /api/boards?workspaceId=` |
| Manajemen pengguna | Buat akun (kirim email verifikasi), ubah nama/email/role, aktif/nonaktif, kirim ulang verifikasi, reset password | `GET/POST /api/super-admin/users`, `PATCH /api/super-admin/users/{id}`, `POST /api/super-admin/users/{id}/resend-verification` |
| Verifikasi email | Tautan email ke `/verify-email?token=...` untuk verifikasi + membuat password; login ditolak 403 sampai terverifikasi | `POST /api/auth/verify-email` |
| Ingat saya | Checkbox di login; token 30 hari (`JWT_REMEMBER_DAYS`, default 30) saat dicentang; localStorage vs sessionStorage | `POST /api/auth/login` (`remember`) |
| Organisasi Gitea | Pilih organisasi (multi), daftar repo — **dikelola di halaman Settings** | `GET/PUT/DELETE /api/dashboard/super-admin/gitea` |
| Status akun Gitea bersama | Connected/expired, username | `GET /api/dashboard/super-admin/gitea/status` |
| Sinkron repo → workspace | Tombol manual di Settings / otomatis saat Workspace & dashboard admin dibuka | `POST /api/workspaces/sync-gitea` |
| Pengaturan akun | Profil, foto, hubungkan/putuskan akun Gitea, pilih organisasi | `/settings`, `PATCH/DELETE /api/auth/gitea` |

### 6.2 Admin
| Fitur | Detail |
|---|---|
| Dashboard metrik | Card total/open/done/overdue, tabel Workspace/Board/Member (read-only) |
| Workspace | Kartu workspace (avatar repo, nama, deskripsi, chip Boards/Archives, link repo Gitea), tombol **Tambah Board**, tambah Board (judul+warna) |
| Board Kanban | Perubahan status lewat **halaman card** (submit), filter (cari, priority, label, assignee, tenggat), toggle selesai, progress per kolom |
| Card | Halaman detail: judul, deskripsi, priority, tenggat, label, assignee, komentar (bisa tag assignee), checklist (tiap item bisa ditautkan ke **satu atau beberapa** commit Gitea → item otomatis selesai); **tanpa** tab Gitea & Timer; tombol Hapus (arsip) hanya owner/admin, assignee/member hanya mengajukan perubahan status |
| Wiki/Doc | Tree doc, editor Markdown, sinkron ke Gitea Wiki |
| Arsip | Board & card terhapus → pulihkan / hapus permanen |
| Notifikasi | Push, assignment, komentar (undangan dihapus) |

### 6.3 Member
Sama seperti Admin untuk pekerjaan (board/card/wiki/time tracking/notifikasi), **plus**:
- Dashboard "tugas saya" — scope card yang **di-assign ke dirinya ATAU yang ia buat sendiri** (`created_by_id`), termasuk total/open/selesai/terlambat; berlaku juga untuk card baru yang ia buat dari board (langsung masuk "Tugas terdekat").
- Menu **Workspace** (`/member/workspace`) untuk melihat & mengerjakan workspace.
- **Tidak** mengelola pengguna/role; pengelolaan workspace terbatas pada pekerjaan.

### 6.4 Status Board (FIXED)
Setiap board baru otomatis punya **4 status tetap**: `To Do`, `In Progress`, `Review / Testing`, `Done` (posisi 0–3).
> Menambah/mengubah/menghapus status **sudah dihapus** dari FE & BE. Status lama "Review" sudah dimigrasikan → "Testing" → kini bernama **"Review / Testing"**.
- **Gate Done (Gitea):** card yang tertaut ke issue/PR Gitea hanya boleh masuk `Done` bila gate review lulus; jika check CI gagal/error atau reviewer meminta perubahan, card otomatis kembali ke `In Progress`. Detail di §7.7.

### 6.5 Card: sumber, pembuat, pengerja
- Kolom `cards.source`: `manual` | `gitea`.
- Kolom `cards.created_by_id` (pembuat) + `cards.creator_role` (`owner`/`admin`/`member`).
- Di board: card menampilkan **avatar + nama pembuat** (ring warna peran) atau badge **Gitea**; stack avatar pengerja di kanan.
- Di halaman card: detail lengkap (pembuat, role, sumber, assignee bernama).

### 6.6 Audit Trail
- Halaman `/audit-log` untuk **admin & superadmin** (`workspaces.manage`); member ditolak (403).
- Sumber data `activity_log` (card, komentar, timer, Gitea) dengan konteks card → board → workspace.
- Filter: workspace, aksi, rentang tanggal; paginasi 25/halaman; aksi tersedia dimuat dinamis.
- Endpoint: `GET /api/audit-log`; UI: tabel waktu/aktor/aksi/card/workspace + empty & error state.

---

## 7. Alur Bisnis Kunci

### 7.1 Sinkronisasi Repo Gitea → Workspace
- **Pemicu:** otomatis saat dashboard dibuka; atau `POST /api/workspaces/sync-gitea` (butuh `gitea.manage`).
- **Sumber repo:** organisasi yang dikonfigurasi Superadmin (`gitea_settings.organizations`), memakai akun Gitea bersama.
- **Aturan:** 1 repo = 1 workspace. Buat jika belum ada; perbarui `name`, `description`, `gitea_repo_url`, `gitea_repo_avatar_url` (avatar **repo**, bukan org).
- **Prune:** workspace yang repo-nya tidak ada lagi / tak terhubung / organisasinya tak dikonfigurasi akan **dihapus** pada sync — **hanya jika semua organisasi berhasil dibaca** (mencegah penghapusan massal saat API error).
- Setiap workspace baru otomatis mendapat board **"Sprint 1 - {nama repo}"** dengan 4 status.

### 7.2 Auto-import Issue Gitea → Card "To Do"
- **Pemicu:** Webhook Gitea event **issue `opened`** → `POST /api/gitea/webhook` (publik, verifikasi HMAC).
- **Aksi:** cari workspace dengan `repo_owner/repo_name` cocok → pada board aktif, buat card di status **To Do** (fallback status pertama).
- Card dibuat dengan `source = gitea`, `created_by_id = null`, plus `GiteaLink` dan `ActivityLog` (`gitea_imported`).
- **Anti-duplikat:** dicek lewat `gitea_links` (repo + issue number + board). Webhook berulang tidak menggandakan card.
- Event selain `opened` hanya memperbarui card yang sudah tertaut (state/judul).

### 7.3 Board & Card
- Buat board → 4 status otomatis. Buat card manual → `source=manual`, pembuat = user, role dicatat.
- Perubahan status **lewat halaman card** (tombol submit per tahap), bukan drag & drop.
- Toggle selesai → `is_done` + `completed_at` + ActivityLog.
- Filter board (search debounce 300ms, priority, label, assignee, due filter).
- **Branch default Gitea:** daftar commit (untuk tautan checklist) & sinkron memakai `default_branch` repo di Gitea (bukan hardcode `main`).
- **Submit ke `Done` diblokir** untuk card tertaut Gitea sampai gate review lulus (pesan error API ditampilkan di toast halaman card).

### 7.4 Arsip & Restore
- Hapus board/card = **arsip** (soft, `archived_at`). Halaman Arsip workspace: pulihkan atau hapus permanen (`?permanent=true`).
- Menghapus card dari halaman card → toast informatif + **kembali ke board**; card tersedia di Arsip untuk dipulihkan (bukan hilang permanen). Tombol **Kembali** di halaman card juga menuju board.
- Hapus permanen **card** dibatasi owner/admin workspace (`requireAdmin`); member tetap bisa memulihkan card. Tombol hapus permanen disembunyikan di UI untuk member.
- **Mengarsipkan card** (tombol Hapus di halaman card) juga hanya owner/admin workspace; assignee/member hanya mengajukan perubahan status (Mulai / Ajukan Review / dst.), tidak dapat menghapus.
- **Retensi (OQ-07 final):** arsip lebih lama dari `ARCHIVE_RETENTION_DAYS` (default **90 hari**) dihapus permanen otomatis oleh `app:prune-archives` — jadwal **hari terakhir setiap bulan pukul 02:00**; opsi `--days=` dan `--dry-run`.
- **Bersih-bersih card tanpa pembuat:** `app:remove-cards-without-creator` (default **arsip**, `--permanent` untuk hapus, `--board=` untuk satu board, `--include-gitea` bila card impor ikut; default card Gitea **dikecualikan**).

### 7.5 Time Tracking
- Start/stop timer per card, entri manual, ringkasan per board, laporan per user/board.
- **UI Timer & tab Time di halaman card dihapus** (atas permintaan pemilik produk); API time tracking tetap tersedia untuk laporan & kompatibilitas data lama.

### 7.6 Notifikasi
- Tipe: `gitea_push`, `card_assigned`, `card_comment`, `due_reminder`, `review_passed`, `review_failed`.
- Halaman `/notifications` (daftar + tandai dibaca). Badge jumlah di sidebar (polling 15 detik). Browser Notification API untuk `gitea_push`.
### 7.7 Gate Review Gitea (Review / Testing → Done)
- **Sumber kebenaran:** API Gitea (status commit/CI `/commits/{sha}/statuses` + review PR `/pulls/{index}/reviews`) **DAN** persetujuan assignee di dalam aplikasi (§7.8). PR dicari dari tautan langsung, atau dari **PR yang menyebut `#nomorIssue`** bila card tertaut ke issue.
- **Masuk Review / Testing bebas** (submit dari halaman card). Yang dibatasi adalah **keluar ke `Done`**.
- **Lulus (→ Done):** minimal 1 check ada dan semuanya `success`/`warning`, **semua** reviewer terakhir `APPROVED` (minimal 1), tidak ada `REQUEST_CHANGES`.
- **Gagal (→ In Progress):** ada check `failure`/`error` **atau** ada reviewer `REQUEST_CHANGES`; card otomatis dikembalikan, activity `review_failed`, notifikasi `review_failed`.
- **Menunggu:** check `pending`/belum ada hasil, atau belum ada approval → card tetap di `Review / Testing`.
- **Adaptif (OQ-09 final):** bila **tidak ada data Gitea sama sekali** — belum pernah tersinkron/di luar jangkauan, tidak ada PR, atau PR tanpa status CI & review — card **boleh dipindah ke Done manual** dan dicatat sebagai bypass (`activity_log.review_bypass`, alasan `no_gitea_data`/`sync_failed`).
- **Override owner/admin:** tombol "Paksa ke Done (override)" di panel card (owner/admin workspace) mewajibkan **alasan ≥5 karakter**, mencatat `activity_log.review_override` (alasan + verdict + checks/reviews state). UI menampilkan tombol hanya untuk owner/admin.
- Hasil disimpan di `card_review_states` (verdict, ringkasan check/review, `checked_at`); ditarik **saat detail card `Review / Testing` dibuka** (cooldown 60 detik, tanpa polling periodik) atau manual dari panel card ("Cek ulang Gitea").
- Card **tanpa** tautan Gitea tetap bisa dipindah ke Done secara manual setelah semua assignee setuju (§7.8).

### 7.8 Persetujuan Assignee (Review / Testing)
- Di halaman card tahap **Review / Testing** ada panel **Persetujuan Assignee**: tiap assignee memilih **Setuju** / **Tidak setuju** (opsional catatan) terhadap perubahan (screenshot/commit/pull request). Hanya **assignee** yang bisa vote (`POST /api/cards/{id}/approvals`).
- **Aturan gabungan (OR):** card **boleh masuk Done** bila **(semua assignee setuju) ATAU (CI/CD Gitea lulus)**; card **otomatis kembali ke In Progress** bila **(ada assignee tidak setuju) ATAU (CI/CD Gitea gagal)**. Reject menang atas lulus CI.
- Vote **Tidak setuju** saat card di Review / Testing **langsung mengembalikan** card ke In Progress (activity `review_vote_rejected`, notifikasi `review_failed`).
- Gate manual (`assertCanEnterDone`): reject → 422; CI gagal → 422; semua assignee setuju atau CI lulus → boleh; tanpa assignee → mengikuti gate Gitea saja. Override owner/admin tetap tersedia.
- Data disimpan di `card_review_votes` (unik per card+user); ringkasan & hak vote diekspos lewat `GET /api/cards/{id}/approvals`.
- **Reset persetujuan saat keluar Review / Testing:** begitu card berpindah dari status Review ke status lain (In Progress/To Do/Done), semua vote dihapus sehingga tidak ada approval basi saat card diajukan Review lagi.

---

## 8. Model Data (ringkas)

| Tabel | Kolom kunci | Catatan |
|---|---|---|
| `users` | id, name, email, avatar_url, role_id, **is_active**, password_hash, gitea_* | Gitea OAuth fields |
| `roles` | name, label, permissions (json) | super_admin/admin/member |
| `workspaces` | id, name, description, owner_id, gitea_repo_owner, gitea_repo_name, gitea_default_branch, gitea_repo_created_at, gitea_repo_url, gitea_repo_avatar_url | 1 per repo |
| `workspace_members` | workspace_id, user_id, role, status | peran & assignee (undangan dihapus) |
| `boards` | id, workspace_id, title, color, archived_at | |
| `statuses` | id, board_id, title, position | 4 status fix |
| `cards` | id, status_id, title, description, created_by_id, source, creator_role, position, priority, due_date, is_done, completed_at, archived_at | **baru:** created_by_id/source/creator_role |
| `card_assignees` | card_id, user_id | pengerja |
| `labels` / `card_labels` | board-level labels | |
| `comments` | card_id, user_id, content | |
| `checklist_items` | card_id, content, is_done, position | |
| `checklist_item_refs` | checklist_item_id, ref_key (sha), message, author, url, branch | tautan item↔commit Gitea (item otomatis selesai) |
| `card_review_votes` | card_id, user_id, vote (approve/reject), note | persetujuan assignee (unique card+user) |
| `docs` | workspace_id, parent_id, title, content | wiki |
| `notifications` | user_id, type, title, message, read_at, dedupe_key | |
| `activity_log` | card_id, user_id, action, metadata | audit card |
| `gitea_links` | card_id, gitea_issue_id, repo_owner, repo_name, state | tautan card↔issue |
| `gitea_push_events` | repo, branch, pusher, commits | histori push |
| `card_review_states` | card_id (unik), verdict, checks_state, reviews_state, approvals, change_requests, details(json), checked_at | gate review Gitea |
| `gitea_settings` | id=1, shared account, organizations | konfigurasi global |
| `time_entries` | card_id, user_id, started_at, ended_at, duration | |

> Migrasi relevan: `2026_12_14_042302_add_creator_and_source_to_cards_table`, `2026_12_14_050000_align_statuses_and_backfill_card_creators`, `2026_12_14_221043_rename_testing_status_to_review_testing`, `2026_12_14_222006_create_card_review_states_table`, `2026_12_14_232832_create_checklist_item_refs_table`, `2026_12_14_233316_add_gitea_default_branch_to_workspaces_table`, `2026_12_14_234829_create_card_review_votes_table`, `2026_12_15_003435_add_gitea_repo_created_at_to_workspaces_table`.

---

## 9. Keamanan & Akses

| Aspek | Implementasi |
|---|---|
| Autentikasi | JWT HS256 (klaim sub/email/iat/exp), middleware `jwt` |
| Rate limit | login 10/15m, register 5/60m, reset password, OAuth link, Gitea OAuth |
| Webhook | HMAC SHA-256 `X-Gitea-Signature` (wajib bila `GITEA_WEBHOOK_SECRET` diisi) |
| Token Gitea (PAT) | Dienkripsi AES-256-GCM (`PAT_ENCRYPTION_KEY`) |
| Otorisasi workspace | `PermissionService` (role owner/admin/member; non-anggota = admin karena workspace terbuka) |

> ✅ **Keputusan bisnis final (OQ-01, 2026-12-14):** workspace **tetap terbuka** untuk semua pengguna login — sesuai pemakaian internal CV AGSATU (satu tim, repo boleh dilihat semua staf). Pembatasan per klien/tim tidak dilakukan sekarang; bila suatu saat diperlukan, itu perubahan P2 yang **wajib** disertai pengembalian fitur kelola/undang member.

---

## 10. Desain & UI

- **Tema portal:** ungu (brand/plum) + hijau (CTA/aksen), konsisten dengan landing page **tanpa mengubah landing page**.
- **Font:** Montserrat (display), Geist Mono (mono/angka).
- **Layout:** sidebar global kiri (menu per role) + konten; mobile sidebar drawer; board toolbar bisa digeser horizontal di Android/tablet.
- **Komponen:** `Button` (default/success/outline/ghost/destructive), `Badge` (slate/red/green/blue/yellow/purple/orange), `Modal`, `ConfirmProvider`/`useConfirm` (dialog konfirmasi pengganti `window.confirm`), `Spinner`, `UserAvatar`.
- **Navigasi sidebar:** Superadmin (Dashboard, Workspace, Pengguna, Audit) · Admin (Dashboard, Workspace, Audit) · Member (Dashboard, Workspace) · Akun (Notifications, Settings). Konfigurasi Gitea (akun + organisasi + repo) berada di Settings superadmin.

---

## 11. Non-Functional Requirements

| Kategori | Target |
|---|---|
| Responsif | Mobile ≥360px, tablet, desktop; board bisa di-scroll horizontal |
| Performa | Sync Gitea idempoten; query board memakai eager loading; polling notifikasi 15s |
| Aksesibilitas | Label ARIA pada tombol ikon, `aria-current` navigasi, fokus ring |
| Bahasa | UI Bahasa Indonesia (+ istilah teknis Inggris: Owner, Admin, Member, Boards, Members, Archives, Review / Testing). Peran workspace tetap **Owner / Admin / Member**; role global **Super Admin / Admin / Member**. |
| Observabilitas | Log Laravel (`Log::warning` pada kegagalan Gitea non-fatal) — perlu ditambah monitoring (P1) |
| Audit | `activity_log` per card + halaman Audit Trail global (admin/superadmin) |

---

## 12. Kesiapan Produksi (Checklist Operasional)

Status saat ini: **kode & data konsisten**, tetapi butuh langkah ops berikut sebelum go-live. Item bertanda ✅ sudah selesai di sisi kode.

- [ ] `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` HTTPS, `FRONTEND_URL`, `BACKEND_URL` publik.
- [ ] Bila di belakang reverse proxy: isi `TRUSTED_PROXIES` (`config/trustedproxy.php`) dan `SESSION_SECURE_COOKIE=true`.
- [ ] Set variabel Gitea: `GITEA_BASE_URL`, `GITEA_OAUTH_CLIENT_ID`, `GITEA_OAUTH_CLIENT_SECRET`, `GITEA_OAUTH_REDIRECT_URI`, `GITEA_WEBHOOK_SECRET`, `PAT_ENCRYPTION_KEY`, `JWT_SECRET`.
- [x] **`.env.example`** dilengkapi key Sprintly/Gitea/JWT/PAT/registrasi.
- [ ] Jalankan **queue worker** (`php artisan queue:work`, `QUEUE_CONNECTION=database`) via supervisor.
- [x] **Command reminder tenggat** tersedia: `app:send-due-reminders` + jadwal harian 01:00 (`routes/console.php`).
- [x] **Prune arsip otomatis** — `app:prune-archives` (retensi `ARCHIVE_RETENTION_DAYS`, default 90 hari) + jadwal hari terakhir setiap bulan 02:00; diuji di `tests/Feature/Console/PruneArchivesTest.php`.
- [x] **Sync gate review Gitea** — ditarik saat detail card `Review / Testing` dibuka (`GiteaReviewService::syncCardIfStale`, cooldown 60 detik), plus tombol manual di halaman card; tanpa jadwal periodik.
- [ ] **Aktifkan CI & review di repo Gitea:** CI harus mempublikasikan commit status ke commit PR, dan PR memiliki reviewer (tanpa ini gate akan menunggu).
- [ ] Jalankan **scheduler** di server (`php artisan schedule:work` / cron `* * * * * php artisan schedule:run`).
- [ ] Konfigurasi **Gmail SMTP** (`MAIL_MAILER=smtp`, `MAIL_HOST=smtp.gmail.com`, `MAIL_PORT=587`, `MAIL_SCHEME=smtp`, `MAIL_USERNAME`, `MAIL_PASSWORD` = App Password, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME`) untuk verifikasi email & reset password. Uji via `php artisan app:test-mail` atau **Settings → Email (SMTP)** (superadmin).
- [ ] Pastikan **webhook Gitea** mengarah ke `BACKEND_URL/api/gitea/webhook` dan secret sama.
- [x] Health check `/api/health` (DB/cache/storage/queue) + log request lambat.
- [x] Zona waktu `APP_TIMEZONE=Asia/Jakarta` (WIB) — reminder & tanggal tidak meleset.
- [ ] Pasang **uptime monitor eksternal** yang menembak `/api/health` (dan alert saat 503).
- [ ] Migrasi: `php artisan migrate --force`; build asset: `npm ci && npm run build`.
- [ ] Backup database & storage terjadwal.
- [ ] Buat Super Admin pertama via `php artisan app:create-superadmin` (role bawaan otomatis disiapkan) dan jangan menjalankan seeder di produksi.

---

## 13. Backlog / Gap Analysis (Prioritas)

### P0 — Blocker Go-Live
1. **Konfigurasi produksi** (env, HTTPS, SMTP, queue, scheduler) — Bagian 12.
2. ✅ **Reminder tenggat otomatis** — `app:send-due-reminders` (`app/Console/Commands/SendDueReminders.php`), jadwal harian 01:00 di `routes/console.php`, dedupe per user/card/hari; diuji di `tests/Feature/Console/SendDueRemindersTest.php`.
3. ✅ **`.env.example`** dilengkapi key `GITEA_*`, `JWT_SECRET`, `PAT_ENCRYPTION_KEY`, `BACKEND_URL`, `FRONTEND_URL`, `ALLOW_REGISTRATION`, `ALLOW_PASSWORD_LOGIN`.
4. ✅ **Gate review Gitea** — card di Review / Testing kembali ke In Progress bila check CI gagal/error atau reviewer minta perubahan; naik ke Done hanya bila semua check sukses & semua reviewer menyetujui; ditarik saat detail card dibuka (cooldown 60 detik) + tombol manual; manual Done diblok 422 (§7.7, `GiteaReviewGateTest`).

### P1 — Penting (stabilisasi operasional)
5. ✅ **PHPStan bersih (0 error)** — `composer test` kini hijau. Perbaikan: anotasi `@property`/generik relasi di seluruh model, tipe hasil list Gitea, Resource bertipe benar, FormRequest `payload()` bertipe, Middleware `whereKey()->first()`, dan pengetatan null-safety.
6. ✅ **Endpoint import manual Gitea dihapus** (`/api/gitea/boards/{id}/import`, `importable-issues`) — issue kini hanya masuk otomatis lewat webhook.
7. ✅ **Undangan member (legacy) dihapus total** — endpoint, service, komponen, dan tipe FE dihapus; tabel `workspace_members` tetap untuk peran/assignee.
8. ✅ **E2E (Playwright)** — landing page, error login, lupa & reset password, alur status member (To Do → In Progress → Review / Testing, reject assignee → kembali In Progress), persetujuan assignee (member + admin → Done), notifikasi (komentar → tandai dibaca), arsip/pemulihan board, manajemen pengguna Superadmin (buat & nonaktifkan), wiki (buat/edit/cari/hapus dokumen), pengaturan (platform + email uji SMTP superadmin, logout member), pelacakan waktu via UI (Mulai Timer → widget sidebar → hentikan, tambah/hapus entry manual), filter board (judul/prioritas/label/assignee/tenggat), avatar & nama pembuat/pengerja card, filter workspace (Organisasi/Tahun/Bulan), tampilan mobile, serta akses per peran (member vs admin) di `tests/e2e/`.
9. 🟡 **Monitoring** — ✅ `/api/health` (cek DB/cache/storage/queue, 200/503) + log request lambat (`LogSlowRequests`, `SLOW_REQUEST_MS`). ✅ **Laravel Pulse** di `/pulse` (khusus Superadmin via HTTP Basic Auth; request/latensi, slow query, exception, cache, queue, metrik server). ⏳ Error tracker (Sentry/Flare) & uptime eksternal butuh dependency/akun.
10. ✅ **Kebijakan akses workspace — diputuskan final: terbuka** (OQ-01, pemakaian internal AGSATU). Pembatasan per klien/tim dipindah ke P2.
11. ✅ **Audit trail UI** — halaman `/audit-log` (filter workspace/aksi/tanggal, paginasi 25) + `GET /api/audit-log`; diuji di `tests/Feature/Api/AuditLogTest.php`.

### P2 — Pengembangan lanjutan
12. RBAC granular per workspace (akses per klien/tim) — **butuh** pengembalian fitur kelola/undang member (dihapus di P1 #7) + perubahan `PermissionService`; jalankan hanya bila OQ-01 dibuka ulang.
13. Multi-akun Gitea / multi-instance Gitea.
14. Laporan & ekspor (CSV/PDF) time tracking & produktivitas.
15. Notifikasi real-time (broadcast/WebSocket) menggantikan polling.
16. Dark mode, i18n (id/en), onboarding tour.
17. Backfill logo/avatar & metadata lain jika skema Gitea berubah.

---

## 14. Kriteria Penerimaan (per Modul)

| Modul | Kriteria Lulus |
|---|---|
| Auth | Login/logout, JWT valid, rate limit bekerja, reset password via email |
| Workspace sync | Repo baru → workspace + board "Sprint 1 - {repo}" + 4 status; repo hilang → workspace terhapus; API error tidak menghapus apa pun |
| Auto-import | Issue `opened` → card di To Do + tautan Gitea; webhook berulang tidak duplikat |
| Board | 4 status fix; perubahan status dari halaman card tersimpan; board tanpa drag & drop; filter & progress akurat |
| Card | Simpan/judul/deskripsi/priority/tenggat/label/assignee/checklist/komentar; pembuat & sumber tampil |
| Arsip | Hapus → arsip; pulihkan; hapus permanen board & card hanya owner/admin (member 403); arsip > 90 hari dipangkas otomatis |
| Notifikasi | Muncul di halaman & badge; tandai dibaca; push browser untuk Gitea |
| Audit | Admin/superadmin melihat log aktivitas dengan filter workspace/aksi/tanggal; member 403 |
| Review gate | Card tertaut Gitea: check gagal/error atau reviewer minta perubahan → otomatis In Progress; semua check sukses + semua reviewer APPROVED → Done; submit manual ke Done diblok 422 kecuali tidak ada data Gitea (adaptif) atau owner/admin override beralasan (audit). **Persetujuan assignee:** semua assignee setuju ATAU CI/CD lulus → boleh Done; ada assignee tidak setuju / CI gagal → otomatis In Progress; hanya assignee bisa vote |
| Time tracking | Start/stop, entri manual, laporan board |
| Keamanan | Endpoint tanpa token 401; webhook tanpa signature valid ditolak (bila secret diset) |
| Pengguna | Superadmin membuat akun; nonaktifkan → login & token lama 403; tidak bisa menonaktifkan diri/last superadmin |

---

## 15. Roadmap

| Milestone | Isi | Definisi Selesai |
|---|---|---|
| **M1 — Stabilisasi (sekarang)** | P0 selesai: env produksi, queue/scheduler, reminder command, .env.example | UAT internal lulus |
| **M2 — Go-Live Internal** | Deploy server, SMTP, backup, monitoring, PHPStan hijau, E2E test dasar | Dipakai harian tim AGSATU |
| **M3 — Penyempurnaan** | P1 (E2E test, monitoring) | Tidak ada fitur "dead code" |
| **M4 — Skala** | P2 (multi-org, laporan, realtime, i18n) | Siap untuk klien eksternal |

---

## 16. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Gangguan API Gitea saat sync | Workspace terhapus massal | Guard: prune hanya jika semua organisasi berhasil dibaca |
| Webhook publik terekspos | Card palsu/spam | Verifikasi HMAC + secret kuat |
| Workspace terbuka | Data antar-tim terlihat | **Diputuskan final terbuka** (OQ-01, internal AGSATU); RBAC per workspace tersedia sebagai opsi P2 (butuh kelola member) |
| Reminder tidak jalan | Deadline terlewat | Implement command + scheduler (P0) |
| Regresi UI | Lolos tanpa terdeteksi | Tes komponen Vitest + E2E Playwright (landing, auth, reset password, alur card, persetujuan, notifikasi, arsip, pengguna, wiki, timer, filter workspace, akses peran) di CI |
| Migrasi data legacy | Status "Review" → "Review / Testing"/card tanpa pembuat | Sudah dimigrasikan; verifikasi ulang saat deploy |

---

## 17. Definisi "100% Siap Dipakai" (Go-Live Checklist)

Sistem boleh disebut **siap dipakai** bila:
- [ ] Semua **P0** selesai (sisa: env produksi, SMTP, queue/scheduler di server, backup).
- [x] `composer test` hijau — Pint + PHPStan 0 error + Pest 157/157.
- [x] Tes frontend (Vitest 22/22) dan E2E Playwright (21/21) hijau.
- [x] `phpstan analyse` hijau (tanpa baseline) dan `npm run build` terverifikasi lokal.
- [ ] Build asset terpasang di server.
- [ ] Webhook Gitea terverifikasi (buat issue uji → card muncul di To Do).
- [ ] Sync repo berjalan (repo uji → workspace + board + status).
- [ ] Backup & restore teruji.
- [ ] Akun demo diganti, SMTP teruji (reset password).
- [ ] Monitoring `/api/health` aktif.

---

## 18. User Stories & Use Case

| ID | Role | User Story | Kriteria Terima |
|---|---|---|---|
| US-01 | Superadmin | Sebagai superadmin, saya ingin melihat ringkasan platform (user, workspace, board, card) agar tahu kondisi sistem. | Angka tampil di `/superadmin/dashboard`; sesuai `GET /api/dashboard/super-admin`. |
| US-02 | Superadmin | Saya ingin memilih organisasi Gitea dan melihat repo-nya agar dapat menyinkronkan workspace. | Pilih org → daftar repo terpaginasi muncul; tersimpan di `gitea_settings.organizations`. |
| US-03 | Superadmin | Saya ingin repo Gitea otomatis menjadi workspace tanpa input manual. | Buka dashboard / trigger sync → workspace baru muncul; repo yang hilang → workspace hilang; API error tidak menghapus apa pun. |
| US-04 | Superadmin | Saya ingin mengatur akun Gitea bersama/platform. | Status connected/expired tampil; putus akun → fitur Gitea berhenti. |
| US-05 | Admin | Saya ingin melihat metrik pekerjaan & tabel workspace/board/member. | `/admin/dashboard` menampilkan kartu metrik + tabel read-only. |
| US-06 | Admin | Saya ingin menambah board di workspace. | Tombol **Tambah Board** → board baru + 4 status fix otomatis. |
| US-07 | Admin | Saya ingin mengelola board (edit/arsip/pulihkan). | Edit judul/warna; arsip memindahkan ke Arsip; pulihkan mengembalikan. |
| US-08 | Member | Saya ingin melihat daftar tugas saya. | `/member/dashboard` hanya card yang di-assign ke saya + statistik scoped. |
| US-09 | Member | Saya ingin membuka workspace dan mengerjakan board. | `/member/workspace` menampilkan workspace; board bisa dibuka & card digeser. |
| US-10 | Semua | Saya ingin memindahkan card antar kolom. | Submit status dari halaman card menyimpan status; board tidak drag & drop; gate Gitea tetap berlaku. |
| US-11 | Semua | Saya ingin membuka detail pekerjaan. | Klik card → halaman `/card/{id}` menampilkan detail lengkap. |
| US-12 | Semua | Saya ingin tahu siapa pembuat & pengerja card. | Di board: avatar + nama pembuat / badge Gitea + avatar pengerja; di halaman card: nama lengkap. |
| US-13 | Semua | Saya ingin issue Gitea baru otomatis jadi pekerjaan. | Issue `opened` → card di **To Do** + tautan; berulang tidak duplikat. |
| US-14 | Semua | Saya ingin mencari & memfilter board. | Filter judul/priority/label/assignee/tenggat; indikator hasil per kolom. |
| US-15 | Semua | Saya ingin berdiskusi & checklist pada card. | Komentar bertambah; checklist bisa dicentang; aktivitas tercatat. |
| US-16 | Semua | Saya ingin mencatat waktu kerja. | Start/stop timer; entri manual; ringkasan board; laporan. |
| US-17 | Semua | Saya ingin menulis dokumentasi (wiki). | Tree doc, editor Markdown, sinkron ke Gitea Wiki. |
| US-18 | Semua | Saya ingin memulihkan yang terhapus. | Halaman Arsip: pulihkan; hapus permanen sesuai hak. |
| US-19 | Semua | Saya ingin mendapat notifikasi. | Halaman `/notifications` + badge sidebar; tandai dibaca; push browser utk Gitea. |
| US-20 | Semua | Saya ingin mengubah profil & koneksi Gitea. | Halaman Settings: profil/foto, hubungkan/putuskan Gitea. |

---

## 19. Functional Requirements (FR)

| ID | Modul | Requirement | Prioritas |
|---|---|---|---|
| FR-01 | Auth | Register, login (JWT), logout, `GET /auth/me`, rate limit. | P0 |
| FR-02 | Auth | Reset password via email; validasi token kedaluwarsa. | P0 |
| FR-03 | Auth | OAuth Gitea (login/register) + tautkan akun via OAuth. | P0 |
| FR-04 | Superadmin | Dashboard ringkasan + daftar user per role. | P0 |
| FR-05 | Superadmin | Konfigurasi akun Gitea bersama + organisasi (simpan, ubah, putus). | P0 |
| FR-06 | Workspace | Sinkron repo→workspace (buat/update/prune) + board default "Sprint 1 - {repo}". | P0 |
| FR-07 | Workspace | Daftar workspace (semua user), chip Boards/Archives, link repo Gitea. | P0 |
| FR-08 | Board | Board Kanban 4 status fix + progress per kolom; perubahan status via halaman card (tanpa drag & drop). | P0 |
| FR-09 | Board | Filter board (search, priority, label, assignee, tenggat). | P1 |
| FR-10 | Card | CRUD card, priority, tenggat, toggle selesai, pindah status. | P0 |
| FR-11 | Card | Pembuat (`created_by_id`), sumber (`source`), role pembuat; tampil di board & halaman. | P0 |
| FR-12 | Card | Label, assignee, checklist, komentar, activity log. | P0 |
| FR-13 | Card | Halaman detail `/card/{id}` (bukan modal). | P0 |
| FR-14 | Gitea | Auto-import issue `opened` → card To Do + `gitea_link` (anti-duplikat). | P0 |
| FR-15 | Gitea | Tautkan/putuskan card↔issue, sinkron state, riwayat commit/push, push Wiki. | P1 |
| FR-16 | Arsip | Arsip & pulihkan board/card; hapus permanen board/card (owner/admin). | P0 |
| FR-17 | Wiki | Tree doc, editor Markdown, cari, soft-delete/restore. | P1 |
| FR-18 | Time | Timer start/stop, entri manual, ringkasan board, laporan. | P1 |
| FR-19 | Notifikasi | Daftar notifikasi, tandai dibaca, badge sidebar, push browser. | P0 |
| FR-20 | Settings | Profil/foto, hubungkan/putuskan Gitea, info role. | P0 |
| FR-21 | Status | Status board **tidak bisa** ditambah/ubah/hapus (fix 4). | P0 |
| FR-22 | Akses | Workspace terbuka untuk semua user login (non-anggota = `admin`) — **final, OQ-01**. | P0 |
| FR-23 | Pengguna | Superadmin kelola pengguna: buat akun, ubah role, nonaktifkan (token lama ditolak), reset password; jaga minimal 1 superadmin aktif. | P0 |
| FR-24 | Audit | Halaman `/audit-log` (admin/superadmin): daftar `activity_log` + konteks card/board/workspace, filter workspace/aksi/tanggal, paginasi; member 403. | P1 |
| FR-25 | Arsip | Retensi arsip 90 hari (`ARCHIVE_RETENTION_DAYS`); `app:prune-archives` hari terakhir setiap bulan 02:00 + `--dry-run`. | P1 |
| FR-26 | Review | Gate Gitea otomatis: check CI + review PR (PR langsung atau PR yang menyebut issue); gagal → In Progress, lulus → Done; manual Done diblok 422 dengan pengecualian adaptif (tanpa data Gitea) dan override owner/admin beralasan (audit). | P0 |

---

## 20. Matriks Hak Akses (per Aksi)

| Aksi | Owner | Admin (workspace owner-appointed / global admin) | Member (anggota & non-anggota — workspace terbuka) |
|---|---|---|---|
| Lihat workspace/board/card | ✅ | ✅ | ✅ |
| Buat board | ✅ | ✅ | ✅ (`requireMembership`) |
| Edit/arsip/hapus/pulihkan board | ✅ | ✅ | ❌ (`requireAdmin`) |
| CRUD card, pindah status, checklist/komentar/assignee (per card) | ✅ | ✅ | ✅ |
| Hapus komentar | ✅ (atau penulis) | ✅ (atau penulis) | Penulis saja |
| Kelola label board | ✅ | ✅ | ❌ |
| Hubungkan/putuskan repo Gitea workspace | ✅ | ✅ | ❌ |
| Arsip: pulihkan/hapus permanen board | ✅ | ✅ | ❌ |
| Arsip: pulihkan card | ✅ | ✅ | ✅ |
| Arsip: hapus permanen card | ✅ | ✅ | ❌ (`requireAdmin`) |
| Persetujuan assignee (Setuju/Tidak setuju) | hanya jika assignee | hanya jika assignee | hanya jika assignee |
| Wiki/doc (buat/edit/hapus/restore) | ✅ | ✅ | ✅ |
| Time tracking | ✅ | ✅ | ✅ |
| Sinkron Gitea global | superadmin/admin (`gitea.manage`) | superadmin/admin (`gitea.manage`) | ❌ |
| Kelola pengguna & role global | khusus superadmin | ❌ | ❌ |
| Lihat audit trail | ✅ (`workspaces.manage`) | ✅ (`workspaces.manage`) | ❌ | ❌ |
| Trigger cek gate review Gitea | ✅ | ✅ | ✅ | ✅ |
| Paksa ke Done (override gate) | ✅ owner/admin | ✅ owner/admin | ❌ | ✅ (non-anggota = admin) |

> ✅ **OQ-03 selesai:** hapus permanen card kini `requireAdmin` (member 403) dan tombolnya hanya tampil untuk owner/admin di UI.

---

## 21. Spesifikasi UI per Halaman

| Halaman | Layout | Komponen utama | State | Mobile |
|---|---|---|---|---|
| Dashboard Superadmin | AppShell + konten | Kartu metrik platform + tabel pengguna per role | loading spinner, empty state, toast error | 1 kolom; tabel scroll-x |
| Dashboard Admin | AppShell + konten | Tabel Workspace (Boards/Archives/Members), daftar Board per workspace, panel Tim | skeleton/spinner, empty | tabel → card list |
| Workspace (Superadmin/Admin/Member) | AppShell + konten | Grid kartu workspace (avatar repo, nama + **chip branch default repo Gitea** menggantikan badge peran, deskripsi, chips Boards/Archives/repo), tombol Tambah Board; **filter**: cari (nama workspace, deskripsi, repo, board) + organisasi + tahun + bulan (**berdasarkan tanggal repo Gitea dibuat**), chip ringkasan filter aktif, hitungan hasil, reset yang membersihkan semuanya | empty state "belum ada board" | grid 1 kolom |
| Dashboard Member | AppShell + konten | 4 metrik + daftar tugas (ditugaskan atau dibuat sendiri; link ke board) | skeleton | list |
| Board | Header (breadcrumb Workspace + judul) + toolbar + kolom | 4 kolom full-width/height; card: judul, meta (tenggat/komentar/checklist), footer pembuat+pengerja (**tanpa checkbox done** — penyelesaian hanya lewat status di halaman card); toolbar: label, riwayat, **Tambah fitur (tombol hijau)**; tanpa drag & drop; tanpa hint teks | scroll-x kolom min 17.5rem; loading board | toolbar scroll-x, kolom geser |
| Card | Breadcrumb board + panel | Layout **lembar kerja** selebar halaman lain (`page-shell`, tanpa batas max-width): band judul dengan chip status + pembuat/sumber, aksi Hapus (arsip, hanya owner/admin) & Kembali; stepper tahap di atas; **aksi status berupa tombol saja di bagian bawah konten utama** (Mulai / Ajukan Review / Kembalikan / Selesaikan / Buka kembali, tanpa teks pengantar; tombol sekunder di kiri, hijau di kanan, ukuran `lg`); setelah submit status berhasil → langsung kembali ke halaman board; konten utama + rail properti sticky (Jadwal, Prioritas, Pengerja, Label); ringkasan selesai di Done; panel **Review & Testing (Gitea)** + override owner/admin di tahap Review; panel **Persetujuan Assignee** (Setuju / Tidak setuju + catatan) di tahap Review / Testing. Tab **Komentar** (bisa tag assignee) & **Aktivitas**; Tiap item checklist bisa ditautkan ke **satu atau beberapa** commit Gitea terbaru (branch default repo) → item otomatis selesai. Satu URL `/card/{id}`. | loading, error "tugas tidak ditemukan" | single column (rail turun ke bawah) |
| Wiki | Sidebar tree + editor | Cari doc, tree, tombol Doc baru, MD editor/preview, sinkron Gitea | empty "belum ada doc" | sidebar di atas |
| Arsip | Breadcrumb workspace + panel | Daftar board & card arsip, aksi pulihkan/hapus permanen | empty "arsip kosong" | list |
| Notifikasi | Konten | Daftar notifikasi, tandai semua dibaca | loading, empty | list |
| Audit Trail | AppShell + konten | Filter (workspace, aksi, tanggal), tabel waktu/aktor/aksi/card/workspace, paginasi | skeleton, empty "tidak ada aktivitas", error | tabel scroll-x |
| Settings | Konten | Panel akses (SectionCard + role badge), Profil, koneksi akun Gitea, organisasi & repository Gitea (superadmin), info role | loading status Gitea | 1 kolom |

**Panduan visual:** ungu (brand) + hijau (CTA), font Montserrat (display) & Geist Mono (angka), radius 2xl, shadow lembut, dialog konfirmasi kustom (`useConfirm`) — bukan `window.confirm`.

---

## 22. Kontrak API (Ringkas)

> Semua endpoint di bawah `/api` dan butuh header `Authorization: Bearer <JWT>` kecuali yang ditandai **publik**.

| Grup | Method & Path | Keterangan |
|---|---|---|
| Health | `GET /health` | **publik** — status ok |
| Auth | `POST /auth/register`, `POST /auth/login` | rate limited |
| Auth | `GET /auth/me`, `PATCH /auth/gitea`, `DELETE /auth/gitea` | profil & koneksi |
| Auth | `POST /auth/forgot-password`, `POST /auth/reset-password` | reset via email |
| Auth | `GET /auth/gitea/authorize`, `POST /auth/gitea/link/authorize`, `POST /auth/gitea/link/callback`, `GET /gitea/callback` | OAuth |
| Dashboard | `GET /dashboard/super-admin`, `GET /dashboard/admin`, `GET /dashboard/member` | per role |
| Pengguna | `GET/POST /super-admin/users`, `PATCH /super-admin/users/{id}` | khusus superadmin |
| Audit | `GET /audit-log` | admin & superadmin (`workspaces.manage`); filter `workspaceId`/`action`/`from`/`to`; paginasi 25 |
| Review | `GET /cards/{id}/review-state`, `POST /cards/{id}/review-state/sync`, `POST /cards/{id}/review-state/override` | gate review Gitea + tarik ulang + override owner/admin (alasan wajib, audit) |
| Persetujuan | `GET /cards/{id}/approvals`, `POST /cards/{id}/approvals` | persetujuan assignee (approve/reject + catatan) pada Review / Testing |
| Dashboard | `GET/PUT/DELETE /dashboard/super-admin/gitea`, `GET /dashboard/super-admin/gitea/status` | Gitea global |
| Workspace | `GET /workspaces`, `GET /workspaces/{id}`, `POST /workspaces/sync-gitea` | list/detail/sync |
| Workspace | `GET /workspaces/{id}/members`, `GET /workspaces/{id}/impact`, `GET /workspaces/{id}/archive` | read-only |
| Workspace | `PATCH/DELETE /workspaces/{id}/gitea-repo` | hubungkan/putus repo |
| Notifikasi | `GET /workspaces/notifications/mine`, `POST /workspaces/notifications/{id}/read` | notifikasi |
| Undangan | — (dihapus; tidak ada endpoint) | fitur undangan dihilangkan |
| Board | `GET/POST /boards`, `GET/PATCH/DELETE /boards/{id}`, `POST /boards/{id}/restore`, `GET /boards/{id}/impact` | board |
| Card | `POST /cards`, `GET/PATCH/DELETE /cards/{id}`, `POST /cards/{id}/restore` | card |
| Card | `POST/DELETE /cards/{id}/labels`, `POST/DELETE /cards/{id}/assignees`, `GET /cards/{id}/activity` | relasi |
| Card | `POST /cards/{id}/checklist`, `PATCH/DELETE /cards/{id}/checklist/{itemId}` | checklist |
| Label | `GET/POST /labels`, `PATCH/DELETE /labels/{id}` | label board |
| Komentar | `GET/POST /comments/card/{cardId}`, `DELETE /comments/{id}` | komentar |
| Time | `GET /time-tracking/running`, `POST /time-tracking/stop`, `GET /time-tracking/report`, `POST /time-tracking/cards/{id}/start` dan `/manual`, `GET /time-tracking/cards/{id}`, `GET /time-tracking/boards/{id}/summary`, `PATCH`/`DELETE /time-tracking/{id}` | time tracking |
| Docs | `GET/POST /workspaces/{id}/docs`, `GET /workspaces/{id}/docs/search`, `GET/PATCH/DELETE /docs/{id}`, `POST /docs/{id}/restore`, `POST /docs/{id}/push-to-gitea` | wiki |
| Gitea | `POST /gitea/webhook` | **publik** — verifikasi HMAC |
| Gitea | `GET /gitea/repos`, `GET /gitea/repos/{owner}/{repo}/issues`, `GET /gitea/cards/{id}/repo-issues` | read |
| Gitea | `GET /gitea/boards/{id}/commits`, `/branches`, `/push-events` | read |
| Gitea | `POST /gitea/cards/{id}/link` dan `/sync`, `DELETE /gitea/cards/{id}/link/{linkId}` | tautan |

**Format error** (legacy shape): `{ "error": "...", "details": [{ "field": "...", "message": "..." }] }`.

---

## 23. Strategi Pengujian

**Piramida saat ini:** mayoritas Feature/API test (Pest), ditambah unit/component frontend (Vitest + React Testing Library) dan E2E browser (Playwright).

| Lapis | Alat | Cakupan |
|---|---|---|
| Unit (frontend) | Vitest + React Testing Library | `task-stage`, `due-date`, `BoardPreview`, `WorkflowStrip`, `TextField`, `CardItem` (22 tes) |
| Unit | Pest | Minim (util terbatas) |
| Feature/API | Pest + SQLite in-memory | Auth, role, board/card, Gitea sync/auto-import, dashboard, arsip, render page |
| E2E (Playwright) | Playwright | Landing, auth, lupa/reset password, alur status member (termasuk reject → In Progress), persetujuan assignee → Done, notifikasi, arsip/pulihkan board, manajemen pengguna Superadmin, wiki, pengaturan/logout, pelacakan waktu via UI (Mulai Timer → widget sidebar → hentikan, entry manual), filter board (judul/prioritas/label/assignee/tenggat), avatar & nama pembuat/pengerja, filter workspace (Organisasi/Tahun/Bulan), tampilan mobile, akses per peran (21 tes) |

**Data uji:** factory (`User`, `Role`, `Workspace`, `Board`, ...) dan helper provisioning di test.

**Perintah:** `composer test`, `npm run test:unit`, `npm run test:e2e`, `php artisan test --compact tests/Feature/Api/WorkspaceSyncTest.php`.

**Definition of Done tiap perubahan:** `composer test` hijau (Pint + PHPStan + Pest) → `npm run test:unit` → `npx tsc --noEmit` → `npm run build` → `npm run test:e2e`.

---

## 24. Metrik Keberhasilan (KPI)

| Metrik | Definisi | Target awal |
|---|---|---|
| Adopsi harian | User aktif harian / total user | ≥ 60% |
| Akurasi sinkron | Sync sukses / total sync | ≥ 99% |
| Latensi auto-import | Waktu issue dibuka → card muncul | < 60 detik |
| Work in Progress | Rata-rata card aktif per orang | ≤ 5 |
| Overdue rate | Card lewat tenggat / card open | < 15% |
| Waktu siklus | Rata-rata To Do → Done | Menurun tiap sprint |
| Duplikasi card Gitea | Card ganda per issue | 0 |

**Event yang layak dicatat (P2):** workspace_viewed, board_viewed, card_moved, gitea_import, notification_opened, timer_started.

---

## 25. Pertanyaan Terbuka & Log Keputusan

| ID | Pertanyaan | Dampak | Default sementara |
|---|---|---|---|
| OQ-01 | ~~Workspace terbuka untuk semua user atau dibatasi per tim/klien?~~ **Diputuskan final: tetap terbuka** (internal AGSATU). Pembatasan per klien/tim = P2 + wajib kelola member. | Keamanan data | Selesai |
| OQ-02 | ~~Undangan member (legacy) dihapus total atau diaktifkan kembali?~~ **Diputuskan: dihapus total.** | Fitur kolaborasi | Selesai |
| OQ-03 | ~~Hapus permanen card: samakan ke `requireAdmin`?~~ **Diputuskan: ya — `requireAdmin`**, UI menyembunyikan tombol untuk member. | Konsistensi hak | Selesai |
| OQ-04 | ~~Endpoint import manual Gitea: hapus atau pertahankan?~~ **Diputuskan: dihapus.** | Kebersihan kode | Selesai |
| OQ-05 | ~~Reminder tenggat: jam berapa & berapa kali?~~ **Diputuskan: 1×/hari pukul 01:00 WIB** (sudah berjalan). | UX notifikasi | Selesai |
| OQ-06 | ~~Level PHPStan target: naikkan ke hijau atau turunkan level?~~ **Diputuskan: hijau tanpa baseline (0 error).** | CI/CD | Selesai |
| OQ-07 | ~~Kebijakan retensi data arsip & backup~~ **Diputuskan: arsip disimpan 90 hari** — `app:prune-archives` hari terakhir setiap bulan 02:00; backup server tetap tanggung jawab ops. | Kepatuhan | Selesai |
| OQ-08 | ~~Multi-akun/multi-instance Gitea?~~ **Diputuskan: satu instance** (satu `GITEA_BASE_URL` + satu akun Gitea bersama superadmin). | Arsitektur | Selesai |
| OQ-09 | Gate Review / Testing: voting manual atau otomatis? **Diputuskan: otomatis dari Gitea** — check CI + review PR; gagal → In Progress, lulus → Done; ditarik saat detail card dibuka (cooldown 60 detik). | Alur kerja | Selesai |

> Setiap keputusan final ditulis sebagai baris baru (jangan ubah ID).

---

## 26. Glosarium

| Istilah | Arti |
|---|---|
| Workspace | Representasi satu repo Gitea di Sprintly |
| Peran workspace | `owner` = **Owner**, `admin` = **Admin**, `member` = **Member** (berbeda dari role global) |
| Board | Papan Kanban dalam workspace |
| Status/Kolom | 4 kolom fix: To Do, In Progress, Review / Testing, Done |
| Card | Item pekerjaan di kolom |
| Sumber (source) | `manual` (dibuat user) / `gitea` (dari issue) |
| Creator role | Peran pembuat di workspace saat membuat card |
| Assignee | Pengerja card |
| Arsip | Data terhapus (soft delete) yang bisa dipulihkan |
| Auto-import | Pembuatan card otomatis dari issue Gitea `opened` |
| Prune | Penghapusan workspace yang repo-nya tidak ada lagi |
| HMAC | Tanda tangan webhook (`X-Gitea-Signature`) |
| PAT | Personal Access Token Gitea (dienkripsi) |
| JWT | Token autentikasi bearer |
| Wayfinder | Generator route TypeScript dari route Laravel |

---

## 27. Strategi Rilis & Versioning

**Branching:** trunk-based (`master` sebagai utama) + branch fitur `fix/*` atau `feat/*`; merge via PR.

**Semver aplikasi:** `MAJOR.MINOR.PATCH`
- MAJOR: perubahan breaking (API/skema).
- MINOR: fitur baru tanpa breaking.
- PATCH: perbaikan bug.

**Migrasi DB:** pola *expand–contract* (tambah kolom → isi/backfill → kode ganda → hapus kolom lama). Migrasi data harus **idempoten & lintas-driver** (diuji di SQLite + PostgreSQL).

**Urutan deploy:**
1. `git pull` → `composer install --no-dev -o`
2. `php artisan migrate --force`
3. `npm ci && npm run build`
4. `php artisan config:cache route:cache view:cache`
5. Restart PHP-FPM + `queue:restart`

**Rollback:** simpan rilis terakhir (symlink) + backup DB sebelum migrasi; migrasi tidak boleh memutus kompatibilitas dua arah.

**Lingkungan:** Local (sekarang) → Staging (uji UAT) → Production.

---

## 28. Seed & Migrasi Data

| Aspek | Aturan |
|---|---|
| Seeder | `RoleSeeder` + `DatabaseSeeder` (3 akun demo; workspace kosong default — `SEED_DEMO_WORKSPACE=true` untuk workspace demo) — **jangan** jalankan di produksi |
| Factory | Wajib untuk data uji; jangan hardcode id |
| Backfill | Contoh sudah ada: `align_statuses_and_backfill_card_creators` |
| Rename data | Lakukan via migrasi data (bukan manual SQL di server) |
| Verifikasi | Setelah migrasi, cek: status tiap board, card tanpa pembuat, workspace tersinkron |

---

## Lampiran A — Perintah Harian

```bash
# Setup awal
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --force
npm ci && npm run build

# Development
composer run dev            # menjalankan server + vite (php artisan dev)
php artisan serve

# Kualitas
php artisan test --compact
npm run types:check         # tsc --noEmit
npm run lint                # oxlint
vendor/bin/pint --dirty

# Operasional produksi
php artisan queue:work --tries=3
php artisan schedule:run    # via cron tiap menit
php artisan app:send-due-reminders   # uji manual pengingat tenggat
php artisan app:prune-archives --dry-run   # cek arsip yang akan dipangkas (retensi 90 hari)
php artisan app:remove-cards-without-creator --dry-run   # cek card tanpa pembuat (default arsip)
php artisan app:sync-review-states                 # tarik status CI & review Gitea (manual)
curl -s http://localhost:8000/api/health   # cek kesehatan dependensi
```

## Lampiran B — Akun Demo (Seeder)

| Email | Nama | Role | Password |
|---|---|---|---|
| superadmin@agsatu.net | Superadmin | super_admin | `Superadmin#2026` |
| admin@agsatu.net | Admin | admin | `Admin#2026` |
| member@agsatu.net | Member | member | `Member#2026` |

> **Wajib diganti sebelum produksi.**

Seeder default hanya membuat akun role; workspace kosong. Setelah Gitea dihubungkan, 1 repo menjadi 1 workspace dengan board `Sprint 1 - <repo>` + 4 status, dan board otomatis berisi card awal di To Do, In Progress, Review / Testing, dan Done. Untuk workspace demo (E2E), jalankan dengan `SEED_DEMO_WORKSPACE=true`.

## Lampiran C — Environment Variables Kunci

```
APP_ENV, APP_DEBUG, APP_URL, APP_KEY, APP_TIMEZONE
JWT_SECRET, JWT_EXPIRES_IN, JWT_REMEMBER_DAYS
EMAIL_VERIFY_DAYS
PAT_ENCRYPTION_KEY
ALLOW_REGISTRATION, ALLOW_PASSWORD_LOGIN
SEED_DEMO_WORKSPACE (opsional, default false)
BACKEND_URL, FRONTEND_URL
GITEA_BASE_URL, GITEA_OAUTH_CLIENT_ID, GITEA_OAUTH_CLIENT_SECRET,
GITEA_OAUTH_REDIRECT_URI, GITEA_WEBHOOK_SECRET
DB_*, SESSION_DRIVER, QUEUE_CONNECTION, CACHE_STORE, MAIL_*
SLOW_REQUEST_MS, ARCHIVE_RETENTION_DAYS
```

---

## Lampiran D — Peta Uji (Test Inventory)

| File Test | Cakupan |
|---|---|
| `Feature/Api/AuthenticationTest.php` | Register, login, me, JWT wajib, Gitea OAuth status, reset password, validasi |
| `Feature/Api/RoleTest.php` | Role & permission |
| `Feature/Api/DashboardTest.php` | Dashboard superadmin/admin/member, scoping, card buatan sendiri masuk tugas member, Gitea repos, org switch |
| `Feature/Api/AdminDashboardTest.php` | Tabel admin (workspace/board/member) |
| `Feature/Api/TaskManagerApiTest.php` | Board/status/card/komentar/checklist/label, akses terbuka, webhook push |
| `Feature/Api/NewFeaturesTest.php` | Time tracking, notifikasi, arsip/restore, wiki doc, hak arsip/hapus card hanya owner/admin |
| `Feature/Api/ChecklistCommitLinkTest.php` | Tautan item checklist ↔ commit Gitea (item otomatis selesai), link **beberapa commit sekaligus**, unlink, tolak item card lain, branch default repo |
| `Feature/Api/CardApprovalTest.php` | Persetujuan assignee: hanya assignee bisa vote, reject → card kembali ke In Progress, semua approve → boleh Done, belum semua approve → Done diblok 422, reset saat keluar Review |
| `Feature/Api/WorkspacePermissionTest.php` | Resolusi peran: owner boleh arsip board, non-member (member) 403, admin global boleh arsip semua, member tetap bisa kerja (pindah status card) tapi bukan hapus card |
| `Feature/Api/BoardDefaultStatusesTest.php` | 4 status default + posisi |
| `Feature/Api/WorkspaceSyncTest.php` | Sync repo→workspace, idempotensi, prune, board default, kegagalan API |
| `Feature/Api/WorkspaceArchiveCountTest.php` | `_count.archivedBoards/archivedCards` |
| `Feature/Api/GiteaAutoImportTest.php` | Auto-import issue `opened` → To Do + anti-duplikat, event lain tidak membuat card |
| `Feature/Api/HealthTest.php` | Health check `/api/health` (DB/cache/storage/queue), termasuk respons 503 saat DB tidak tersedia |
| `Feature/PulseAccessTest.php` | Dashboard Pulse: Basic Auth, hanya superadmin, menolak akun nonaktif/password salah, serialisasi cache Pulse (allow-list Laravel 13) |
| `Feature/Api/SuperAdminUserTest.php` | Manajemen pengguna: buat, ubah role/status, guard self & last superadmin, akun nonaktif ditolak, buat akun menunggu verifikasi email + kirim ulang verifikasi, verify-email |
| `Feature/Api/SuperAdminMailTest.php` | Status SMTP (log vs smtp), kirim email uji superadmin, 403 non-superadmin, command `app:test-mail` |
| `Feature/Api/AuditLogTest.php` | Audit trail: 401/403, konteks card+workspace, filter workspace/aksi/tanggal, paginasi |
| `Feature/Console/SendDueRemindersTest.php` | Command reminder tenggat: due today, overdue, dedupe harian, abaikan done/arsip/belum jatuh tempo |
| `Feature/Console/PruneArchivesTest.php` | Prune arsip: hapus > retensi (board+card), `--dry-run` tidak menghapus, `--days=` override |
| `Feature/Api/GiteaReviewGateTest.php` | Gate review Gitea: check gagal → In Progress, request changes → In Progress, sukses + semua approve → Done, PR terpisah yang mereferensikan issue, pending tetap + blokir 422, adaptif tanpa data → Done + bypass, override owner beralasan → Done + audit, card tanpa link bebas |
| `Feature/Console/RemoveCardsWithoutCreatorTest.php` | Card tanpa pembuat: arsip default (Gitea dikecualikan), `--permanent`, `--include-gitea`, `--board=` scoping, `--dry-run` |
| `Feature/GiteaOAuthTest.php` | Alur OAuth Gitea |
| `Feature/PageRenderTest.php` | Render semua halaman Inertia (login, dashboard per role, workspace, board, card, wiki, settings, notifikasi, audit trail, pengguna, 404) |
| `Unit/ExampleTest.php` | Placeholder |

**Total saat ini: 157 test Pest (1034 assertion) + 22 test Vitest + 21 test Playwright E2E lulus.**

Suite frontend berada di `tests/frontend/` (Vitest) dan `tests/e2e/` (Playwright).

---

## Lampiran E — Traceability FR → Test

| FR | Test utama |
|---|---|
| FR-01, FR-02, FR-03 | `AuthenticationTest`, `GiteaOAuthTest` |
| FR-04, FR-05 | `DashboardTest` |
| FR-06, FR-07, FR-22 | `WorkspaceSyncTest`, `DashboardTest`, `TaskManagerApiTest` |
| FR-08 | `BoardDefaultStatusesTest`, `TaskManagerApiTest` |
| FR-09 | `board-filters.spec.ts` (E2E) |
| FR-10, FR-12, FR-13 | `TaskManagerApiTest`, `NewFeaturesTest`, `PageRenderTest` |
| FR-11 | `board-filters.spec.ts` (E2E), `tests/frontend/components/board/card-item.test.tsx` (Vitest) |
| FR-14, FR-15 | `GiteaAutoImportTest`, `TaskManagerApiTest` (webhook push), `DashboardTest` (repo) |
| FR-16 | `NewFeaturesTest`, `WorkspaceArchiveCountTest` |
| FR-17 | `NewFeaturesTest` (doc CRUD/restore) |
| FR-18 | `NewFeaturesTest` (time tracking) |
| FR-19 | `NewFeaturesTest` (notifikasi), `SendDueRemindersTest` (reminder tenggat) |
| FR-20 | `AuthenticationTest`, `PageRenderTest` |
| FR-23 | `SuperAdminUserTest` |
| FR-24 | `AuditLogTest` |
| FR-25 | `PruneArchivesTest` |
| FR-26 | `GiteaReviewGateTest` |
| FR-21 | `BoardDefaultStatusesTest` |

> Seluruh FR inti kini tercakup otomatis: FR-09 (filter board), FR-11 (avatar/nama pembuat & pengerja), serta pelacakan waktu via UI ditambahkan di E2E Playwright + unit `CardItem`. Sisa yang belum otomatis: integrasi Gitea nyata (butuh server/kredensial) dan audit aksesibilitas.

---

## Lampiran F — Dependensi, Lisensi & Kepemilikan Kredensial

### Dependensi utama
| Sisi | Paket kunci |
|---|---|
| Backend | `laravel/framework`, `inertiajs/inertia-laravel`, `barryvdh/laravel-ide-helper`, `pestphp/pest` + plugin PHPStan |
| Frontend | `@inertiajs/react`, `react`, `@dnd-kit/*`, `tailwindcss`, `lucide-react`, `sonner`, `date-fns`, `@uiw/react-md-editor`, `react-markdown`, `rehype-highlight`, `remark-gfm` |
| Tooling | Vite (`vp`), Wayfinder, Oxlint, Pint, PHPStan |

- [ ] **Audit lisensi** (composer/npm) sebelum distribusi komersial.
- [ ] Catat versi terpasang (`composer.lock`, `package-lock.json`) di rilis.

### Kepemilikan kredensial (isi oleh CV AGSATU)
| Kredensial | Pemegang | Lokasi penyimpanan |
|---|---|---|
| OAuth App Gitea (client id/secret) | _TBD_ | _password manager_ |
| Akun Gitea bersama (PAT) | _TBD_ | DB terenkripsi (`PAT_ENCRYPTION_KEY`) |
| `GITEA_WEBHOOK_SECRET` | _TBD_ | env server |
| SMTP kredensial | _TBD_ | env server |
| Akses server & DB | _TBD_ | _password manager_ |

> Jangan simpan rahasia di repo/dokumen ini. Gunakan password manager + env server.

---

*Dokumen ini fokus pada portal Superadmin/Admin/Member. Landing page dinyatakan beku dan tidak termasuk pekerjaan lanjutan.*
