import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const projectRoot = path.dirname(fileURLToPath(import.meta.url))

// `frontend/dist` bisa berubah jadi entry NTFS rusak (lstat EIO/EINVAL) kalau
// proses build terputus di mount ntfs-3g. Chokidar melakukan lstat ke SEMUA
// entry saat crawl awal — sebelum filter `ignored` diterapkan — jadi satu entry
// rusak langsung mematikan dev server ("Emitted 'error' event on FSWatcher").
//
// Entry seperti itu bukan hanya tidak terbaca: dari Linux juga tidak bisa
// di-rename, di-unlink, atau di-rmdir (ketiganya EIO, sudah diuji). Karena itu
// selama `dist` rusak:
//   - watcher Vite dimatikan supaya `npm run dev` tetap jalan, dan
//   - output build dialihkan ke `../.frontend-build` supaya tidak menabrak
//     entry rusak tersebut (Vite gagal saat mkdir/lstat di dalam `dist`).
// Perbaikan permanennya di level filesystem: `chkdsk /f <drive>` dari Windows.
// Begitu entry `dist` bisa dibaca/dihapus lagi, kedua workaround di bawah mati
// sendiri (build kembali ke `dist/`, HMR aktif lagi) tanpa mengubah file ini.
function distEntryIsUnreadable() {
  try {
    fs.lstatSync(path.join(projectRoot, 'dist'))
    return false
  } catch (err) {
    if (!err || typeof err !== 'object') return false
    // `dist` belum pernah dibuat: itu kondisi normal, bukan kerusakan.
    if (err.code === 'ENOENT') return false

    return ['EINVAL', 'EIO', 'EACCES', 'EPERM', 'ENOTDIR'].includes(err.code)
  }
}

const distUnreadable = distEntryIsUnreadable()
if (distUnreadable) {
  console.warn(
    '[vite] frontend/dist tidak bisa dibaca (EIO/EINVAL) - watcher dimatikan dan output build dialihkan ke ../.frontend-build. ' +
      'Perbaiki entry NTFS-nya (chkdsk /f dari Windows) agar build kembali ke dist/ dan HMR aktif lagi.',
  )
}

export default defineConfig({
  plugins: [react()],
  // Monorepo npm workspaces: hanya boleh ada SATU node_modules, yaitu di root.
  // Default Vite menaruh cache dep-optimizer di <root project>/node_modules/.vite,
  // artinya `npm run dev` bikin folder frontend/node_modules berisi cache ~21MB
  // yang terlihat seperti dependency duplikat. Cache itu diarahkan ke node_modules
  // root (path relatif terhadap folder frontend ini).
  cacheDir: '../node_modules/.vite-frontend',
  build: {
    // Lihat catatan di atas: hanya dialihkan selama entry `dist` benar-benar
    // tidak terbaca, supaya rilis normal tetap menghasilkan `frontend/dist`.
    outDir: distUnreadable ? '../.frontend-build' : 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    host: true,
    ...(distUnreadable ? { watch: null } : {}),
  },
})
