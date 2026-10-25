# Frontend - AGSATU Task Manager

React + Vite + Tailwind CSS dengan drag-and-drop board.

> Folder ini adalah workspace dari monorepo di root repo. Dependency di-install
> dari root (`npm install` / `npm run setup`) dan di-hoist ke `node_modules`
> root — tidak perlu `npm install` di dalam folder ini.

## Setup

```bash
cd ..
npm run setup          # npm install + generate Prisma Client (sekali)
cp frontend/.env.example frontend/.env   # edit kalau API URL berbeda
npm run dev            # frontend di http://localhost:5173
# backend-nya jalan terpisah: `npm run server`
# atau `npm run dev:all` kalau mau keduanya dalam satu terminal
```

Frontend berjalan di `http://localhost:5173` (di-set di `vite.config.js`, `host: true`
supaya bisa dibuka dari HP di jaringan lokal). `VITE_API_URL` default-nya
`http://localhost:5000/api` (lihat `.env.example` dan `src/services/api.js`).

## Struktur Folder

```
frontend/
├── index.html             # Shell HTML: favicon + theme-color
├── tailwind.config.js     # Palet warna (brand/slate/accent), font, animasi
├── vite.config.js         # Port dev 5173; cache Vite diarahkan ke root node_modules
├── toggle-test.html       # Halaman harness uji toggle board (bukan bagian produk)
└── src/
    ├── main.jsx           # Entry point + import font IBM Plex
    ├── App.jsx            # Routing + ProtectedRoute/GuestRoute
    ├── index.css          # Tailwind + komponen global (.btn-*, .input, .card)
    ├── assets/            # logo-mark.png, logo-full.png
    ├── components/
    │   ├── Layout.jsx     # Header + nav + outlet halaman terproteksi
    │   ├── Notifications.jsx   # Dropdown notifikasi + undangan masuk
    │   ├── PendingInvites.jsx  # (tidak dipakai lagi — lihat Catatan)
    │   ├── ui/            # Button, Input, Modal, Avatar, Badge, Skeleton, Spinner
    │   ├── auth/          # AuthLayout (panel brand + form login/register)
    │   ├── board/         # BoardView, Column, CardItem, ListChecklist, ListPushTracker,
    │   │                  # GiteaActivityFeed, ImportIssuesModal, LabelManagerModal, BoardGuideModal
    │   ├── card/          # CardModal, ChecklistPanel, CommentList, ActivityTimeline,
    │   │                  # GiteaPanel, TimeTrackingPanel (belum dipakai)
    │   ├── time/          # TimerWidget (belum dipakai)
    │   └── upload/        # PhotoUploadWithCrop, ImageCropModal
    ├── pages/             # Login, Register, ForgotPassword, ResetPassword, GiteaCallback,
    │                      # Dashboard, Board, Wiki, Settings
    ├── contexts/          # AuthContext, ConfirmContext
    ├── hooks/             # useDebounce, useWorkspaceMembers, useTimer (belum dipakai)
    ├── services/          # api.js (instance axios + interceptor token)
    ├── utils/             # cropImage, joinCounts
    └── toggle-test/       # Entry point harness uji toggle
```

## Routing

| Path                      | Halaman               | Akses                                                          |
| ------------------------- | --------------------- | -------------------------------------------------------------- |
| `/login`                  | LoginPage             | tamu saja (`GuestRoute` — kalau sudah login dialihkan ke `/`)   |
| `/register`               | RegisterPage          | tamu saja                                                      |
| `/forgot-password`        | ForgotPasswordPage    | tamu saja                                                      |
| `/reset-password`         | ResetPasswordPage     | tamu saja                                                      |
| `/auth/gitea/callback`    | GiteaCallbackPage     | terbuka — halaman ini yang menyelesaikan login via Gitea        |
| `/`                       | DashboardPage         | login wajib (`ProtectedRoute` + `Layout`)                      |
| `/board/:boardId`         | BoardPage             | login wajib                                                    |
| `/settings`               | SettingsPage          | login wajib                                                    |
| `/wiki/:workspaceId`      | WikiPage              | di luar `ProtectedRoute` (halaman ini tidak mengecek login sendiri) |
| `*`                       | —                     | dialihkan ke `/`                                               |

## Identitas Visual & Tema

Tema mengikuti logo AGSATU: minimal, flat, kalem. Nilai lengkapnya ada di
`tailwind.config.js`.

| Token            | Nilai     | Dipakai untuk                                          |
| ---------------- | --------- | ------------------------------------------------------ |
| `slate-900`      | `#092055` | Navy — teks/ink utama, tombol primary (`.btn-primary`)  |
| `brand-500`      | `#2790FC` | Blue — aksen utama: link, ring fokus, status aktif      |
| `brand-600`      | `#1565D8` | Blue lebih tua — border/ring fokus input                |
| `accent-green`   | `#48CD96` | Aksen kecil saja: dot status "selesai"                  |
| `accent-orange`  | `#FCAB3E` | Aksen kecil saja: dot status "menunggu"                 |

Aturan yang dipakai di seluruh UI:

- **No gradient** (`bg-gradient-*`, `from-*`, `via-*`, `to-*`) — satu-satunya
  sumber warna bertingkat adalah gambar logo. Sisa yang belum dibereskan: fade tepi
  kanan board di `src/pages/BoardPage.jsx:481` (khusus mobile).
- No glow, no blur (tidak ada `backdrop-blur`/`blur-*`), no bayangan berwarna
  (bayangan yang dipakai cuma `shadow-pop`/`shadow-modal` dari
  `tailwind.config.js`), no ilustrasi dekoratif.
- No emoji — kecuali ikon ⚠️ di `src/pages/DashboardPage.jsx:399`.
- Hijau & oranye hanya untuk aksen kecil (dot/swatch/penanda), bukan blok warna.
- Font: **IBM Plex Sans** (400/500/600) dan **IBM Plex Mono** (400/500), diimpor
  di `src/main.jsx` dari paket `@fontsource`.

Aset:

- Logo header & halaman auth: `src/assets/logo-mark.png` (dipakai di
  `components/Layout.jsx` dan `components/auth/AuthLayout.jsx`).
- Favicon: `public/favicon.png`, dirujuk dari `index.html`
  (bersama `<meta name="theme-color" content="#092055" />`).

## Skrip

Script yang tersedia di workspace ini (`frontend/package.json`):

| Script (dari folder ini) | Versi dari root repo          | Fungsi                                           |
| ------------------------ | ----------------------------- | ------------------------------------------------ |
| `npm run dev`            | `npm run dev`                 | Dev server Vite di `:5173` (`host: true`)         |
| `npm run build`          | `npm run build`               | Build produksi ke `frontend/dist` (di-gitignore)  |
| `npm run preview`        | `npm run preview -w frontend` | Pratinjau hasil build secara lokal               |

Dua yang pertama juga tersedia sebagai script root (`npm run build` di root
memanggil workspace lewat `--workspaces`), sedangkan `preview` **hanya** ada di
workspace frontend — dari root harus pakai `-w frontend` atau dijalankan di
dalam folder ini.

## Uji UI (toggle-test)

Satu-satunya uji UI yang ada: harness drag/toggle board di headless Chrome.

```bash
npm run test:toggle      # dari root repo
```

Harness ini (`scripts/toggle-test.sh`) menyalakan Vite di port `5199`, membuka
`toggle-test.html` di headless Chrome, lalu memeriksa DOM hasilnya. Butuh
`google-chrome-stable` terpasang di host.

## Catatan & Batasan

- **Time tracking belum tersambung**: `components/card/TimeTrackingPanel.jsx`,
  `components/time/TimerWidget.jsx`, dan `hooks/useTimer.jsx` tidak diimpor di
  mana pun. Endpoint backend-nya sudah ada, tapi tidak ada UI yang memanggilnya.
- **`components/PendingInvites.jsx` tidak dipakai** — alur undangan masuk sudah
  ditangani `components/Notifications.jsx`.
- Belum ada unit test di frontend; `npm run test:toggle` adalah satu-satunya uji otomatis.
- `frontend/dist` dan cache Vite tidak di-commit; cache dev diarahkan ke
  `node_modules/.vite-frontend` di root supaya tidak muncul `node_modules`
  duplikat di folder ini.
- Kalau entry `frontend/dist` rusak di level NTFS (`lstat` gagal `EIO`/`EINVAL`,
  biasanya setelah proses build terputus di mount ntfs-3g), entry itu juga tidak
  bisa di-rename, di-unlink, atau di-rmdir dari Linux. Selama itu terjadi,
  `vite.config.js` mematikan file watcher dan mengalihkan output `npm run
  build` ke `.frontend-build/` di root repo (sudah di-gitignore). Perbaikan
  permanen: `chkdsk /f <drive>` dari Windows. Setelah entry `dist` pulih, build
  kembali normal ke `frontend/dist` dan HMR aktif lagi tanpa mengubah config.
- Daftar fitur yang endpoint-nya ada tapi belum punya UI (ubah/hapus kolom,
  kelola label, time tracking, restore wiki) ada di `FEATURE_AUDIT.md` di root.
