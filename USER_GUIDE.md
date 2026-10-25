# Panduan Pengguna — AGSATU Task Manager

Panduan ini untuk **pengguna aplikasi** (tim developer & anggota workspace): cara memakai board, card, checklist, dan integrasi Gitea sehari-hari.

> Butuh cara memasang/menjalankan aplikasinya? Lihat [README.md](./README.md).

---

## Daftar Isi

1. [Masuk ke Aplikasi](#1-masuk-ke-aplikasi)
2. [Konsep Dasar](#2-konsep-dasar)
3. [Halaman Dashboard](#3-halaman-dashboard)
4. [Halaman Board](#4-halaman-board)
5. [Detail Card](#5-detail-card)
6. [Checklist Kolom & Push Tracker](#6-checklist-kolom--push-tracker)
7. [Menghubungkan Gitea](#7-menghubungkan-gitea)
8. [Peran & Hak Akses](#8-peran--hak-akses)
9. [Alur Kerja yang Disarankan](#9-alur-kerja-yang-disarankan)
10. [Troubleshooting](#10-troubleshooting)
11. [Daftar Istilah](#11-daftar-istilah)

---

## 1. Masuk ke Aplikasi

Buka aplikasi di browser, lalu pilih salah satu cara masuk:

| Cara                  | Langkah                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------- |
| **Email & password**  | Isi email dan password → klik **Masuk**                                                     |
| **Login Gitea (SSO)** | Klik **Masuk dengan Gitea** → setujui akses di halaman Gitea → otomatis kembali ke aplikasi |

Lupa password?

1. Klik **Lupa password?** di halaman login.
2. Masukkan email akunmu → klik **Kirim Link Reset**.
3. Buka link di email (cek juga folder spam) → isi password baru.

**Belum punya akun?**

- Klik **Daftar** untuk membuat akun baru (nama, email, password), atau **Daftar dengan Gitea**.
- Diundang ke workspace? Undangan hanya bisa dikirim ke **akun yang sudah terdaftar**, jadi buat akun dulu dengan email yang diundang.

> Di aplikasi, **klik dua kali** pada judul atau deskripsi card untuk mengeditnya. Ini berlaku di beberapa tempat lain juga.

---

## 2. Konsep Dasar

```
Workspace  ─  satu tim / unit kerja (mis. "Tim Frontend")
└── Board  ─  satu proyek atau sprint (mis. "Sprint 1")
    └── List / Kolom  ─  tahap pengerjaan (Backlog → In Progress → Review → Done)
        ├── Card  ─  satu pekerjaan (fitur, bug, task)
        │     ├── Checklist Card  ─  sub-tugas di dalam card itu saja
        │     ├── Komentar, Label, Assignee, Due Date, Priority
        │     └── Gitea  ─  tautan ke issue Gitea
        ├── Checklist Kolom  ─  kriteria selesai (Definition of Done) untuk tahap ini
        │     (ikon checklist di header kolom)
        └── Push Tracker  ─  commit/PR yang menyebut issue di checklist kolom
              (ikon GitCommit di header kolom)
```

| Istilah             | Artinya                                                                      |
| ------------------- | ---------------------------------------------------------------------------- |
| **Workspace**       | Wadah paling atas. Punya anggota, peran, dan **satu repo Gitea**.            |
| **Board**           | Papan kanban milik satu workspace. Biasanya satu board = satu sprint/proyek. |
| **List / Kolom**    | Tahap pengerjaan di dalam board. Card bergerak ke kanan seiring progres.     |
| **Card**            | Satu unit pekerjaan. Bisa di-drag antar kolom.                               |
| **Checklist Card**  | Sub-tugas milik satu card. Tidak berhubungan dengan Gitea.                   |
| **Checklist Kolom** | Kriteria selesai per tahap. Bisa ditautkan ke issue Gitea.                   |
| **Push Tracker**    | Daftar commit/PR yang menyebut issue di checklist kolom tersebut. Dibuka lewat ikon di header kolom. |

> **Penting:** checklist ada dua jenis dan beda tempatnya — _Checklist Card_ (di dalam card) dan _Checklist Kolom_ (di kolom). Lihat [bagian 6](#6-checklist-kolom--push-tracker) untuk bedanya.

---

## 3. Halaman Dashboard

Halaman pertama setelah login. Berisi ringkasan dan semua workspace yang kamu ikuti.

**Kartu statistik** di atas: jumlah Workspace, Board, Member, dan Repo Gitea yang sudah terhubung.

**Mencari sesuatu** — kotak pencarian menyaring workspace **dan** board sekaligus. Klik ikon ✕ di dalam kotak untuk menghapus pencarian.

**Membuat workspace baru**

1. Klik **Workspace Baru**.
2. Isi nama dan deskripsi (opsional) → **Buat**.
3. Kamu otomatis jadi **owner** workspace tersebut.

**Membuat board baru**

- Klik **Board** pada kartu workspace → isi judul dan pilih warna → **Buat**.

**Mengubah atau menghapus board** (admin & owner)

- Arahkan kursor ke kartu board, lalu klik ikon ✏️ untuk mengubah **judul/warna**, atau 🗑️ untuk **menghapus**.
- Warna board tampil sebagai garis dan inisial di kartu board pada Dashboard.
- Menghapus board memindahkannya ke **arsip** — kolom, card, dan riwayatnya tetap tersimpan dan bisa dipulihkan (lihat **Arsip** di bawah).
- Di layar sentuh, kedua ikon ini selalu terlihat (tidak perlu hover).
- Sebelum board diarsipkan, muncul dialog konfirmasi yang menyebutkan **jumlah kolom, card, dan tautan issue Gitea** yang ikut tersimpan di arsip — jadi kamu tahu persis dampaknya.

**Arsip: memulihkan board atau card yang terlanjur dihapus**

- Di kartu workspace ada tautan **Arsip** (di baris jumlah member/board). Klik untuk melihat daftar board dan card yang pernah dihapus.
- **Pulihkan** mengembalikan item ke posisi semula: board muncul lagi di Dashboard, card kembali ke kolom asalnya.
- **Hapus permanen** membuang item beserta isinya (muncul dialog konfirmasi lebih dulu) dan tidak bisa dibatalkan. Card yang dihapus dari detail card juga masuk arsip, bukan langsung hilang.
- Board hanya bisa dipulihkan/dihapus permanen oleh **admin atau owner**; card bisa dipulihkan oleh member mana pun di workspace itu.

**Mengelola anggota**

1. Klik **Member** pada kartu workspace (atau klik jumlah member).
2. Cari nama/email rekanmu (minimal 2 karakter) → pilih dari hasil pencarian → pilih peran (`Member` atau `Admin`) → **Undang**.
3. Rekanmu menerima undangan lewat ikon 🔔 di header aplikasi, lalu memilih **Terima** atau **Tolak**.
4. Untuk mengeluarkan orang: klik ikon ✕ di baris orang tersebut.

> Undangan berstatus _menunggu_ sampai diterima. Kamu juga bisa keluar dari workspace sendiri dengan cara yang sama (ikon ✕ di barismu).

**Menghubungkan repo Gitea** — klik nama repo pada kartu workspace. Lihat [bagian 7](#7-menghubungkan-gitea).

**Ubah / hapus workspace** — ikon ✏️ (admin & owner) dan 🗑️ (owner saja) ada di kanan kartu workspace. Dialog konfirmasinya menyebutkan jumlah **board, kolom, card, dan member** yang ikut terhapus.

> Ringkasnya, dari halaman Dashboard kamu bisa **membuat, melihat, mengubah, dan mengarsipkan board** — semuanya tanpa perlu membuka board-nya. Menghapus **workspace** tetap permanen (berbeda dari board/card yang masuk arsip).

---

## 4. Halaman Board

Klik salah satu board dari Dashboard.

### Bagian atas

| Bagian                      | Fungsi                                                                                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Judul board                 | Nama board, dengan garis warna sesuai warna board                                                                                                                                          |
| **Riwayat commit**          | Commit repo Gitea workspace (bisa pilih cabang). Tombol **Riwayat Gitea** di toolbar membuka panel ini. Panel punya area scroll sendiri, fokus pindah ke panel saat dibuka, dan bisa ditutup dengan tombol **Esc** atau **×**. |
| Bilah filter                | Pencarian judul card + filter Priority, Label, Assignee                                                                                                                                    |
| **Cara kerja**              | Panduan singkat alur board & integrasi Gitea (juga menjelaskan arti setiap badge)                                                                                                          |
| **Import dari Gitea**       | Menarik issue yang belum punya card menjadi card baru                                                                                                                                      |

### Mencari & memfilter

- **Cari judul card** — ketik di kotak pencarian; hasil muncul otomatis setelah berhenti mengetik sejenak.
- **Filter** Priority / Tenggat / Label / Assignee — bisa digabung.
- **Filter tenggat**: _Semua Tenggat_, _Lewat tenggat_ (belum selesai dan tanggalnya sudah lewat), _Hari ini_, _7 hari ke depan_, atau _Tanpa tenggat_.
- Kolom yang tidak punya card cocok akan menampilkan _"Tidak ada card yang cocok filter"_.
- Klik **Reset filter** untuk membersihkan semuanya.

> ⚠️ **Selama filter aktif, drag-and-drop dinonaktifkan.** Ini disengaja supaya urutan card tidak berubah tanpa sengaja saat sebagian card disembunyikan. Reset filter dulu kalau mau memindahkan card.

### Memindahkan card

Tahan lalu geser card ke kolom lain, atau geser ke atas/bawah untuk mengubah urutan.

- **Desktop:** drag mulai setelah mouse bergeser ±5px.
- **Mobile:** **tahan dulu ±0,25 detik** sebelum menggeser, supaya scroll kolom tetap bisa dilakukan.

Perubahan langsung tampil di layar, lalu disimpan ke server. Kalau gagal, muncul notifikasi dan posisi card dikembalikan.

### Menambah kolom (list)

Klik **+ Tambah List** di ujung kanan board → isi nama → **Tambah**.

### Menambah card

Di bawah kolom, klik **+ Tambah card** → tulis judul → tekan **Enter** untuk simpan (atau **Shift+Enter** untuk baris baru).

Angka di kanan nama kolom menunjukkan jumlah card di kolom tersebut. Jadi `0 card` berarti kolom masih kosong. Angka `2/5 card` muncul saat filter aktif: 2 card cocok dari total 5 card.

### Import issue dari Gitea

1. Klik **Import dari Gitea**.
2. Pilih kolom tujuan (**card baru akan dibuat di kolom ini**).
3. Centang issue yang mau di-import → **Import**.
4. Setiap issue jadi satu card, lengkap dengan tautan issue-nya.

Hanya issue **open** yang belum pernah di-import yang muncul di daftar.

---

## 5. Detail Card

Klik salah satu card untuk membukanya.

### Header

- **Judul** — klik dua kali untuk mengedit, **Enter** untuk simpan.
- 🗑️ menghapus card (beserta komentar & checklist-nya). Tindakan ini permanen.

### Isi utama

| Bagian             | Keterangan                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| **Label**          | Label yang menempel di card. Label dikelola di tingkat board.                                                            |
| **Deskripsi**      | Klik dua kali (atau ikon ✏️) untuk mengedit. Mendukung teks panjang.                                                     |
| **Checklist Card** | Sub-tugas card ini. Centang untuk menyelesaikan. Ada progress bar.                                                       |
| **Komentar**       | Diskusi seputar card. Kamu bisa menghapus komentarmu sendiri; admin/owner bisa menghapus komentar siapa pun.             |
| **Gitea**          | Menautkan card ke issue Gitea (lihat di bawah).                                                                          |
| **Aktivitas**      | Riwayat otomatis: card dibuat/dipindah, komentar, dan aktivitas Gitea (issue di-link, status issue berubah, push masuk). |

### Tab Gitea pada card

- **Link ke issue yang sudah ada** — pilih dari daftar issue open di repo workspace → **Link Issue**.
- **Buat issue baru** — tulis judul → **Buat & Link Issue**. Issue dibuat di Gitea sekaligus ditautkan.
- **Sinkronkan** (ikon 🔄) — memperbarui judul & status issue dari Gitea.
- **Putuskan tautan** (ikon ⚠️) — menghapus tautan; issue di Gitea **tidak** ikut terhapus.

### Panel kanan (sidebar)

| Field              | Keterangan                                                              |
| ------------------ | ----------------------------------------------------------------------- |
| **Due Date**       | Tenggat, tampil sebagai ikon kalender di card. Berubah **merah + label LEWAT** kalau tanggalnya sudah lewat dan card belum selesai, serta **kuning + label HARI INI** kalau jatuh tempo hari ini. |
| **Priority**       | `low` / `normal` / `high` / `urgent`. Menentukan warna garis kiri card. |
| **Assignees**      | Penanggung jawab. Pilih dari anggota workspace yang sudah bergabung.    |
| **Label Tersedia** | Klik label untuk memasang/melepas dari card.                            |

### Notifikasi saat kamu di-assign atau dikomentari

Ikon 🔔 di header menampilkan notifikasi yang belum dibaca:

| Jenis                  | Kapan muncul                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| **Assign card**        | Kamu ditambahkan sebagai assignee sebuah card (tidak muncul kalau kamu menugaskan dirimu sendiri). |
| **Komentar card**      | Ada komentar baru di card tempat kamu jadi assignee, kecuali komentar milikmu sendiri.             |
| **Push Gitea**         | Ada push ke repo Gitea yang terhubung ke workspace-mu.                                             |
| **Reminder tenggat**   | Card yang kamu kerjakan jatuh tempo hari ini, atau tenggatnya sudah lewat tapi card belum dicentang. |

Klik sebuah notifikasi untuk menandainya sudah dibaca. Angka merah di lonceng = jumlah notifikasi dan undangan yang belum dibaca.

### Reminder tenggat otomatis

Tidak perlu memasang apa pun: server memeriksa tenggat tiap 15 menit dan
mengirim notifikasi **sekali saat card jatuh tempo** dan **sekali lagi saat
sudah lewat** — tidak berulang tiap hari, jadi lonceng tidak dibanjiri.

| Yang perlu diketahui | Keterangan |
| --- | --- |
| **Siapa yang dikabari** | Assignee card, ditambah **owner & admin** workspace (supaya tenggat yang tidak punya assignee tetap terpantau). |
| **Yang dilewati** | Card yang sudah dicentang selesai, card/board yang diarsipkan, dan card tanpa due date. |
| **Bunyinya** | `Jatuh tempo hari ini: "Judul card"` atau `Tenggat lewat: "Judul card"`, dengan tanggal dan lokasi board · kolom di bawahnya. |
| **Kalau tenggat diubah** | Fase yang sudah dikirim tidak dikirim ulang. Menggeser tenggat ke tanggal lain membuat card itu dikabari lagi saat tanggal barunya tiba. |

Reminder hanya muncul di aplikasi (lonceng). Belum ada email/push ke HP.

---

## 6. Checklist Kolom & Push Tracker

Fitur ini menghubungkan **tahap di board** dengan **issue & commit di Gitea**, supaya progres tidak perlu dicentang manual.

### Bedanya dengan Checklist Card

|                         | Checklist Card     | Checklist Kolom                                            |
| ----------------------- | ------------------ | ---------------------------------------------------------- |
| **Nempel di**           | Satu card          | Satu kolom (list)                                          |
| **Isinya**              | Sub-tugas card itu | Kriteria selesai (Definition of Done) untuk tahap tersebut |
| **Terhubung Gitea**     | ❌ Tidak           | ✅ Bisa ditautkan ke issue                                 |
| **Otomatis tercentang** | ❌ Tidak           | ✅ Ya, dari commit/PR                                      |

> **Kapan pakai yang mana?** Butuh membagi satu pekerjaan jadi langkah-langkah kecil → _Checklist Card_. Butuh memastikan sebuah tahap benar-benar selesai sebelum card masuk kolom berikutnya → _Checklist Kolom_.

### Memakai Checklist Kolom

1. Di **header kolom**, klik **ikon checklist** (dengan panah kecil) untuk membuka panel Checklist Kolom di bawah card. Klik lagi untuk menutup.
2. Tulis item di kolom input → klik **+**. Contoh: _"Unit test lulus"_, _"Sudah di-review 1 orang"_.
3. (Opsional) Klik **Tautkan ke issue Gitea** → pilih issue → item tersimpan dengan tautan issue tersebut.
4. Centang item secara manual bila perlu.

Panel menampilkan ringkasan: progress bar dengan `2/5 selesai · 1 issue Gitea tertaut` di bagian atas.

> Panel checklist & push tracker dibuka-tutup dari ikon di header kolom. Panah kecil di ikon menunjukkan status: mengarah bawah = terbuka, mengarah samping = tertutup.

### Arti badge di item

| Tampilan     | Artinya                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `#12 · open` | Item ditautkan ke issue Gitea **#12**. `open`/`closed` = status issue saat terakhir disinkronkan. Klik untuk membuka issue di Gitea. |
| `⚡ auto`    | Item dicentang **otomatis** oleh commit/PR, bukan diklik manual.                                                                     |

### Auto-centang dari commit

Kalau sebuah item ditautkan ke issue #12, maka commit yang pesannya menyebut `#12` akan **otomatis mencentang item itu**.

```bash
git commit -m "feat: halaman login (closes #12)"
```

- Nomor issue boleh di mana saja dalam pesan commit.
- Berlaku juga untuk **judul/isi pull request**.
- Kalau issue-nya **ditutup** di Gitea, item yang bertaut juga otomatis tercentang.
- Referensi lintas repo seperti `owner/repo#99` sengaja **diabaikan** agar tidak salah cocok.

### Push Tracker

Di **header kolom**, klik **ikon commit** (GitCommit, dengan panah kecil) untuk membuka panel Push Tracker. Ikon ini muncul hanya kalau ada item checklist yang bertaut ke issue. Panel menampilkan commit/PR yang menyebut issue dari checklist kolom tersebut.

Setiap baris menampilkan:

- Jenis referensi: **commit** (dengan 7 karakter pertama SHA) atau **PR** (dengan nomornya)
- Nama branch
- Pesan commit
- Nomor issue terkait
- Item checklist yang ikut tercentang
- Penulis dan waktu
- Tautan **Lihat** ke Gitea

Klik ikon ⟳ untuk memuat ulang.

> Panel **Riwayat commit** di halaman board membaca commit langsung dari Gitea API, jadi akun Gitea-mu (PAT atau token dari login Gitea) harus punya akses ke repo workspace. Daftar push dari webhook tidak lagi ditampilkan di UI.

---

## 7. Menghubungkan Gitea

Integrasi butuh tiga langkah. Sekali saja untuk tiap workspace.

### Langkah 1 — Buat Personal Access Token (PAT) di Gitea

1. Buka <https://gitea.agsatu.net/user/settings/applications>.
2. Buat token baru. Beri izin minimal untuk **repo** (baca/tulis) dan **issue**.
3. Salin token-nya (hanya ditampilkan sekali).

### Langkah 2 — Hubungkan akunmu

1. Buka **Settings** di header aplikasi.
2. Isi **Gitea Personal Access Token** (dan **Username Gitea**, opsional) → **Hubungkan Gitea**.
3. Status berubah menjadi **Terhubung**.

> 🔒 PAT disimpan terenkripsi dengan **AES-256-GCM**. Aplikasi tidak pernah menampilkan token dalam bentuk aslinya. Kamu bisa memperbarui atau memutuskan koneksi kapan saja dari halaman ini — saat memutuskan, aplikasi menampilkan berapa tautan issue & item checklist kolom yang memakai akun tersebut.

### Langkah 3 — Hubungkan repo ke workspace

1. Di **Dashboard**, klik nama repo pada kartu workspace (atau _"Belum terhubung ke Gitea"_).
2. Pilih satu repo dari dropdown → **Hubungkan Repo**.
3. Webhook akan **didaftarkan otomatis** supaya event dari Gitea bisa masuk.

Setelah ini:

- Repo tersebut muncul sebagai teks hijau di kartu workspace.
- Semua board di workspace itu memakai issue dari repo tersebut (**1 workspace = 1 repo**).
- Tombol **Import dari Gitea**, tab **Gitea** pada card, dan **Checklist Kolom** siap dipakai.

> Untuk memutuskan: buka dialog repo yang sama → **Putuskan Koneksi**. Dialog konfirmasinya lebih dulu menghitung berapa **tautan issue di card** dan **item checklist kolom** yang masih bergantung pada repo itu, supaya kamu tahu dampaknya sebelum memutuskan. Tautan yang sudah ada tidak ikut dihapus.

---

## 8. Peran & Hak Akses

Setiap anggota punya satu peran per workspace.

### Arti setiap peran

- **Owner** — pemilik workspace. Owner punya akses penuh, termasuk menghapus workspace, mengelola anggota, dan menghubungkan repo Gitea. Setiap workspace memiliki satu owner.
- **Admin** — pengelola workspace. Admin dapat mengubah workspace, mengelola anggota, board, label, kolom, dan koneksi repo Gitea, tetapi tidak dapat menghapus workspace atau mengeluarkan owner.
- **Member** — anggota workspace. Member dapat melihat dan mengerjakan board, card, checklist, komentar, serta menautkan card ke issue Gitea. Member tidak dapat mengubah pengaturan workspace atau mengelola anggota.

| Aksi                                  | Member | Admin | Owner |
| ------------------------------------- | :----: | :---: | :---: |
| Melihat board & card                  |   ✅   |  ✅   |  ✅   |
| Membuat, mengubah & menghapus card    |   ✅   |  ✅   |  ✅   |
| Drag & drop card                      |   ✅   |  ✅   |  ✅   |
| Checklist Card & Checklist Kolom      |   ✅   |  ✅   |  ✅   |
| Menulis komentar                      |   ✅   |  ✅   |  ✅   |
| Menghapus komentar orang lain         |   ❌   |  ✅   |  ✅   |
| Menautkan card/item ke issue Gitea    |   ✅   |  ✅   |  ✅   |
| Membuat board & kolom (list)          |   ✅   |  ✅   |  ✅   |
| Mengubah judul/posisi kolom           |   ✅   |  ✅   |  ✅   |
| Menghapus kolom                       |   ❌   |  ✅   |  ✅   |
| Mengubah / menghapus board            |   ❌   |  ✅   |  ✅   |
| Mengelola label board                 |   ❌   |  ✅   |  ✅   |
| Mengubah nama/deskripsi workspace     |   ❌   |  ✅   |  ✅   |
| Mengundang & mengeluarkan member      |   ❌   |  ✅   |  ✅   |
| Menghubungkan / memutuskan repo Gitea |   ❌   |  ✅   |  ✅   |
| Menghapus workspace                   |   ❌   |  ❌   |  ✅   |
| Keluar dari workspace                 |   ✅   |  ✅   |   —   |

**Catatan**

- Owner **tidak bisa** dikeluarkan dari workspace.
- Admin/owner bisa mengeluarkan orang lain; seorang member bisa mengeluarkan dirinya sendiri (keluar).
- Menghapus workspace / board / kolom bersifat **permanen** dan ikut menghapus seluruh isinya.

---

## 9. Alur Kerja yang Disarankan

Contoh alur untuk satu sprint:

1. **Siapkan** — buat workspace, hubungkan ke repo Gitea, lalu buat board `Sprint 1` dengan kolom: `Backlog → Todo → In Progress → Review → Done`.
2. **Isi backlog** — klik **Import dari Gitea** untuk menarik issue yang sudah ada, atau tambah card manual.
3. **Tentukan Definition of Done per kolom** — contoh untuk kolom `Review`:
   - [ ] Sudah di-review minimal 1 orang
   - [ ] Semua komentar reviewer sudah dijawab
   - [ ] CI/pipeline hijau
4. **Kerjakan** — pindahkan card ke `In Progress`. Update status di deskripsi atau komentar.
5. **Hubungkan ke issue** — di card, buka tab **Gitea** → _Buat issue baru_ (atau _Link_ ke issue yang ada).
6. **Commit dengan nomor issue** — `fix: perbaiki validasi email (#12)`.
7. **Board update sendiri** — item checklist kolom yang bertaut ke `#12` tercentang otomatis, dan commit-nya muncul di **Push Tracker**.
8. **Selesaikan** — pindahkan card ke `Done`. Tutup issue di Gitea bila perlu; item bertaut ikut tercentang.

**Konvensi yang membantu**

- Selalu sebutkan nomor issue di pesan commit/PR — tanpa itu, tidak ada yang bisa dicocokkan otomatis.
- Buat item checklist kolom sesingkat mungkin dan pastikan bisa dijawab "ya/tidak".
- Pakai label & Priority supaya filter di board berguna saat card sudah banyak.

---

## 10. Troubleshooting

**"Workspace ini belum terhubung ke repo Gitea manapun"**
Hubungkan dulu repo di **Dashboard** (butuh peran admin/owner).

**Tombol "Tautkan ke issue Gitea" tidak muncul**
Itu tanda workspace belum terhubung ke repo Gitea. Selesaikan [langkah 3](#langkah-3--hubungkan-repo-ke-workspace).

**Item tidak tercentang otomatis padahal sudah commit**
Periksa berurutan:

1. Item benar-benar sudah ditautkan ke issue (ada badge `#12`)?
2. Nomor issue di pesan commit sama dengan nomor issue yang ditautkan?
3. Commit masuk ke repo yang **sama** dengan repo workspace?
4. Webhook terpasang di repo tersebut? Kalau saat menghubungkan repo muncul peringatan _"webhook gagal didaftarkan otomatis"_, PAT-mu mungkin tidak punya izin admin di repo itu — daftarkan webhook manual, atau pakai PAT dengan izin lebih tinggi.

**Tidak bisa drag card**
Filter sedang aktif — drag sengaja dinonaktifkan. Klik **Reset filter** dulu.

**Riwayat commit kosong padahal repo punya commit**
Pastikan workspace sudah terhubung ke repo Gitea dan akun Gitea-mu (PAT atau login Gitea) masih punya akses ke repo itu. Panel ini memanggil Gitea API langsung, jadi tidak memakai data push dari webhook.

Kalau **Muat lebih banyak** gagal (mis. Gitea sedang error), commit yang sudah tampil tetap di daftar dan pesan error muncul di bawah dengan tombol **Coba lagi** — daftar tidak dikosongkan.

**Gagal login / daftar dengan Gitea**
Pastikan akun Gitea-mu aktif dan bisa mengakses <https://gitea.agsatu.net>. Kalau masalah berlanjut, gunakan login email & password lalu hubungkan Gitea lewat **Settings**.

**Tidak menerima undangan workspace**
Undangan muncul di ikon 🔔 di header aplikasi dan hanya bisa dikirim ke email yang **sudah terdaftar**. Kalau emailmu berbeda, minta admin mengundang email yang benar.

**Card terasa "hilang"**
Cek filter yang masih aktif (Priority/Label/Assignee/pencarian), atau lihat apakah card berada di kolom lain. Filter yang aktif ditandai pesan _"card cocok"_ di bilah filter.

---

## 11. Daftar Istilah

| Istilah                | Arti                                                                     |
| ---------------------- | ------------------------------------------------------------------------ |
| **Workspace**          | Wadah anggota + board + satu repo Gitea                                  |
| **Board**              | Papan kanban (biasanya satu sprint/proyek)                               |
| **List / Kolom**       | Tahap pengerjaan di dalam board                                          |
| **Card**               | Satu pekerjaan                                                           |
| **Assignee**           | Anggota yang bertanggung jawab atas sebuah card                          |
| **Label**              | Penanda berwarna di card (dikelola per board)                            |
| **Priority**           | `low`, `normal`, `high`, `urgent`                                        |
| **Definition of Done** | Kriteria selesai sebuah tahap (dipakai di Checklist Kolom)               |
| **PAT**                | _Personal Access Token_ Gitea, kunci akses API milikmu                   |
| **Webhook**            | Pemberitahuan otomatis dari Gitea ke aplikasi saat ada push/issue baru   |
| **Push Tracker**       | Daftar commit/PR yang menyebut issue dari checklist sebuah kolom (dibuka dari header kolom) |
| **Auto-done**          | Item checklist yang tercentang otomatis karena commit/PR (badge ⚡ auto) |

---

_Dokumen ini menjelaskan pemakaian aplikasi. Untuk instalasi, konfigurasi environment, dan catatan pengembangan, lihat [README.md](./README.md)._
