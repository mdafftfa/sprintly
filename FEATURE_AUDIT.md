# FEATURE_AUDIT — AGSATU Task Manager

Audit read-only berbasis kode (tanpa menjalankan server, migrasi, atau git). Semua temuan menyebut file; nomor baris dipakai bila terverifikasi.

## 1. Ringkasan

Aplikasi sudah menutup alur inti kanban + integrasi Gitea (workspace → board → list → card, checklist kolom, push tracker, wiki, notifikasi push). Celah terbesar ada di sisi operasional (backup/deploy, arsip data) dan beberapa fitur yang route-nya ada tetapi tidak punya UI (label, rename/hapus kolom, time tracking penuh). Ada pula 3 komponen mati dan ±21 endpoint tanpa pemanggil yang layak dibersihkan.

## 2. Inventaris fitur

| Fitur | Backend | Frontend | Bisa dijangkau user? |
|---|---|---|---|
| Register/login/reset password | `backend/src/routes/authRoutes.js` | `pages/LoginPage.jsx`, `RegisterPage.jsx`, `ForgotPasswordPage.jsx`, `ResetPasswordPage.jsx` | ya |
| Login via Gitea OAuth | `authRoutes.js` (`/gitea/authorize`, `/gitea/callback`) | `pages/LoginPage.jsx:57`, `GiteaCallbackPage.jsx` | ya |
| Profil + avatar | `authRoutes.js` (`/avatar`) | `pages/SettingsPage.jsx`, `components/upload/PhotoUploadWithCrop.jsx` | ya |
| Hubungkan/putuskan PAT Gitea | `authRoutes.js` (`/gitea`) | `pages/SettingsPage.jsx:51,83` | ya |
| Workspace CRUD + ringkasan dampak | `workspaceRoutes.js:16-32` | `pages/DashboardPage.jsx:241-260,309-336` | ya |
| Cari/undang/keluarkan anggota | `workspaceRoutes.js:34-37` | `DashboardPage.jsx:477,498,516` | ya |
| Undangan masuk (accept/decline) | `workspaceRoutes.js:20-22` | `components/Notifications.jsx:211,218` | ya |
| Notifikasi in-app + browser | `workspaceRoutes.js:23-24` | `Notifications.jsx` | ya |
| Board CRUD + impact | `boardRoutes.js` | `DashboardPage.jsx` | ya |
| Buat kolom/list | `listRoutes.js:16` | `components/board/BoardView.jsx:126` | ya |
| Ubah/hapus kolom | `listRoutes.js:36-37` | tidak ada pemanggil | **tidak** |
| Card CRUD + drag-drop | `cardRoutes.js`, `pages/BoardPage.jsx` | `BoardPage.jsx`, `components/card/CardModal.jsx` | ya |
| Checklist card | `cardRoutes.js` (`/:id/checklist`) | `components/card/ChecklistPanel.jsx` | ya |
| Checklist kolom + auto-done | `listRoutes.js:20-33` | `components/board/Column.jsx:63`, `ListChecklist.jsx` | ya |
| Push tracker kolom & feed board | `listRoutes.js:34`, `giteaRoutes.js:23` | `Column.jsx`, `GiteaActivityFeed.jsx`, `ListPushTracker.jsx` | ya |
| Komentar | `commentRoutes.js:12-13` | `CommentList.jsx` (baca ikut detail card) | ya |
| CRUD label | `labelRoutes.js:11-14` | hanya pasang label di `CardModal.jsx:161-167`; tidak ada UI buat/ubah | **tidak** |
| Link/sync/unlink issue + import issue | `giteaRoutes.js:15-25` | `components/card/GiteaPanel.jsx`, `board/ImportIssuesModal.jsx` | ya |
| Wiki: tree, editor, search, hapus | `docRoutes.js:12-24` | `pages/WikiPage.jsx` | ya |
| Restore doc terhapus | `docRoutes.js:25` | tidak ada daftar terhapus | **tidak** |
| Push doc ke Gitea Wiki | `docRoutes.js:26` | `WikiPage.jsx:139` | ya |
| Time tracking (timer/manual/report) | `timeTrackingRoutes.js:17-33` | `TimeTrackingPanel.jsx` & `TimerWidget.jsx` tidak diimpor siapa pun | **tidak** |
| Timeline aktivitas card | `cardRoutes.js` (`/:id/activity`) | `components/card/ActivityTimeline.jsx` | ya |

## 3. Fitur penting yang belum ada

| Fitur | Prioritas | Bukti | Alasan | Usaha |
|---|---|---|---|---|
| Backup PostgreSQL + runbook deploy/restore | Kritis | `docker-compose.yml:1-3` (dev only, frontend tidak di-container); `README.md` tidak punya bagian backup/deploy; tidak ada `.github/workflows` | Data harian tim hanya ada di satu DB tanpa prosedur restore | S |
| Arsip/restore card, board, list | Kritis | `schema.prisma:127-145` (Card tanpa `archivedAt`); delete cascade `schema.prisma` (Card→List, List→Board); konfirmasi hapus permanen `DashboardPage.jsx:241-260,309-336` | Hapus board/workspace menghilangkan card & riwayat permanen; tim harian butuh arsip | M |
| UI kelola label (buat/ubah/hapus) | Penting | `labelRoutes.js:11-14` tanpa pemanggil di `frontend/src`; label hanya dari seed `prisma/seed.js:78-88` | Tidak bisa membuat label baru → assign dan filter label praktis mati | M |
| Rename/hapus kolom | Penting | `listRoutes.js:36-37` tanpa pemanggil; UI hanya "Tambah List" (`BoardView.jsx:121-126`) | Salah ketik nama kolom atau kolom tak terpakai tidak bisa diperbaiki | S |
| Notifikasi assignment/komentar/mention | Penting | Notifikasi hanya dibuat di `workspaceService.js:312,343` (undangan) dan `notificationService.js` (push Gitea); `cardService.js` tidak membuat notifikasi | Assignee tidak tahu card-nya berubah tanpa membuka board | S-M |
| Email undangan/penugasan | Penting | `sendMail` hanya dipakai reset password (`authService.js:7,134`); `utils/mailer.js:24-33` hanya log bila SMTP kosong | Undangan hanya terlihat bila user kebetulan membuka aplikasi | S-M |
| Indikator overdue + reminder due date | Penting | `dueDate` ada (`schema.prisma:133`) dan tampil tanpa status di `CardItem.jsx:65-68`; tidak ada scheduler (`grep cron/schedule` hanya `middlewares/rateLimit.js:12`) | Tenggat tidak pernah "menegur"; risiko lewat deadline | S (overdue) / M (reminder) |
| Attachment file di card | Penting | Tidak ada model Attachment di `schema.prisma`; upload hanya avatar (`middlewares/upload.js:10,19`) | Spesifikasi/desain tidak bisa dilampirkan; tim harus pakai Gitea/chat | L |
| Audit trail level workspace | Penting | `ActivityLog` hanya per card (`schema.prisma:215-230`); tidak ada route feed workspace (`workspaceRoutes.js`) | Tidak bisa menjawab "siapa menghapus/ memindahkan apa" di level workspace | M |
| Ubah role / transfer ownership | Penting | Route anggota hanya list/search/invite/remove (`workspaceRoutes.js:34-37`); `ownerId` tidak bisa dipindah | Admin tidak bisa dipromosikan/diturunkan; owner tunggal jadi risiko | S-M |
| Tutup registrasi publik untuk tool internal | Penting | `authRoutes.js` `POST /register` publik (hanya rate limit 5/jam) | Siapa pun bisa membuat akun di aplikasi internal | S |
| Monitoring & log produksi | Penting | `index.js:40` morgan hanya saat `development`; error tak tertangani hanya `console.error` (`middlewares/errorHandler.js`) | Insiden produksi tidak terdeteksi/terlacak | S |
| CI + Dockerfile frontend + catatan deploy | Penting | Tidak ada `.github/workflows`; `frontend/Dockerfile` tidak ada; `docker-compose.yml` hanya db+backend | Build/deploy masih manual; tidak ada gerbang tes | S-M |
| Pencarian global card lintas board | Nice-to-have | Filter hanya client-side per board (`BoardPage.jsx:91`); search doc ada (`docRoutes.js:13`); tidak ada endpoint search card | Board banyak → sulit menemukan card lama | M |
| Keyboard shortcut | Nice-to-have | Hanya Escape di `components/ui/Modal.jsx:67` | Navigasi masih mouse-heavy | S |

## 4. Fitur yang tidak perlu

| Fitur | Tindakan | Bukti | Risiko jika dihapus |
|---|---|---|---|
| Time tracking end-to-end | Hapus (atau sembunyikan total) | `TimeTrackingPanel.jsx` & `TimerWidget.jsx` tidak diimpor (0 referensi); `useTimer` hanya dipakai keduanya + provider di `main.jsx:15,21`; 9 endpoint `timeTrackingRoutes.js:17-33`; model `TimeEntry` `schema.prisma:320-341` | Data `time_entries` lama hilang/orphan bila model dihapus; provider berhenti memanggil `/time-tracking/running`. Tidak ada UI yang rusak. |
| `PendingInvites.jsx` | Hapus | 0 impor; undangan sudah ditangani `Notifications.jsx` | Nol. |
| CRUD label tanpa UI | Sederhanakan (hapus route) **atau** lengkapi UI-nya | `labelRoutes.js:11-14` tanpa pemanggil; label hanya dari `prisma/seed.js:78-85` | `CardLabel` lama tetap; bila nanti UI label dibuat, route harus dihidupkan lagi. |
| `GET /comments/card/:cardId` | Hapus | `commentRoutes.js:11` tanpa pemanggil; komentar sudah ikut detail card (`cardService.js:53-58`) | Nol untuk UI. |
| `GET /lists/:id/checklist` | Hapus | `listRoutes.js:20` tanpa pemanggil; item dikirim lewat data board (`Column.jsx:63`) | Nol untuk UI. |
| `POST /docs/:id/restore` | Sembunyikan atau lengkapi UI "daftar terhapus" | `docRoutes.js:25` tanpa pemanggil; konfirmasi menjanjikan restore (`WikiPage.jsx:121`) | Fitur soft-delete tidak bisa dipakai; baris `deletedAt` menumpuk. |
| Endpoint Gitea/workspace tak terpakai | Hapus | `giteaRoutes.js:16` (repo issues), `:22` (card details), `workspaceRoutes.js:26` (`GET /:id`) | Nol untuk UI; hanya menghapus permukaan API yang tak dipakai. |
| `PATCH /time-tracking/:id`, `/report`, `/boards/:id/summary` | Hapus bersama time tracking | `timeTrackingRoutes.js:27,32,33`; tidak ada UI | Report/timer manual hilang (memang tidak terjangkau). |
| `TimeEntry.billable` | Hapus bersama time tracking | `schema.prisma:331-332` ("kalau nanti ada modul billing") | Over-build untuk tim tanpa billing. |
| Harness `toggle-test` | Pertahankan (rapikan lokasi) | `frontend/src/toggle-test/main.jsx`, `frontend/toggle-test.html`, `scripts/toggle-test.sh`, script root `package.json` (`test:toggle`) | Bukan produk, tetapi satu-satunya uji UI; menghapusnya menghilangkan regresi drag/toggle. |
| `frontend/dist` di disk | Biarkan (sudah di-ignore) | `frontend/.gitignore:4` (`dist/`); folder ada di disk | Nol. Status historis tracked [uncertain] karena pengecekan git tidak diizinkan di audit ini. |
| Checklist card vs checklist kolom | Pertahankan keduanya | `schema.prisma:248` vs `:265`; pemakaian terpisah di `ChecklistPanel.jsx` vs `Column.jsx:63` | Menghapus salah satu menghilangkan sub-task card atau auto-done per tahap. |
| `GiteaLink` vs link issue di checklist kolom | Pertahankan keduanya | `schema.prisma:198` vs `:265-283`; `GiteaPanel.jsx` vs `ListChecklist.jsx` | Dua konsep berbeda: card↔issue vs kriteria kolom; menggabung akan merusak auto-done. |
| Wiki internal vs Gitea Wiki | Pertahankan (satu arah) | `docRoutes.js:26`, `WikiPage.jsx:139`; tidak ada pull dari Gitea | Wiki internal punya tree/search/soft-delete; push satu arah mencegah konflik, tapi jangan dianggap dua arah. |

## 5. Urutan kerja yang disarankan

1. Siapkan backup PostgreSQL harian + runbook restore/deploy (S).
2. Tambah arsip (soft delete) untuk card/board + UI restore (M).
3. Lengkapi UI kelola label memakai route yang sudah ada (M).
4. Tambah rename/hapus kolom di UI (S).
5. Kirim notifikasi in-app saat card di-assign atau dikomentari (S-M).
6. Tampilkan badge overdue + reminder due date (S-M).
7. Tambah ubah role/transfer ownership dan tutup registrasi publik (S-M).
8. Bersihkan time tracking, `PendingInvites`, dan endpoint mati; tambah CI + Dockerfile frontend (M).

---

### Catatan metode & batasan

- Langkah 1-4 dijalankan dengan membaca schema, 10 file route, `App.jsx`, 9 page, dan seluruh komponen; pencocokan route↔pemanggil dilakukan dengan grep path di `frontend/src`.
- Tidak ada file yang diubah/dihapus; hanya file ini yang dibuat.
- Status tracked `frontend/dist` ditandai [uncertain] karena audit melarang perintah git.
