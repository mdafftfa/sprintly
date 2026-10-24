import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const projectRoot = path.dirname(fileURLToPath(import.meta.url))

// `frontend/dist` bisa berubah jadi entry NTFS rusak (lstat EINVAL) kalau proses
// build terputus di mount ntfs3. Chokidar melakukan lstat ke SEMUA entry saat
// crawl awal — sebelum filter `ignored` diterapkan — jadi satu entry rusak
// langsung mematikan dev server ("Emitted 'error' event on FSWatcher").
// Selama entry itu belum bisa dihapus (butuh reboot/remount, lalu chkdsk bila
// masih rusak), watcher dimatikan supaya server tetap jalan. Begitu folder dist
// bisa dibaca lagi, HMR otomatis aktif kembali tanpa mengubah file ini.
function distEntryIsUnreadable() {
  try {
    fs.lstatSync(path.join(projectRoot, 'dist'))
    return false
  } catch (err) {
    return err.code === 'EINVAL'
  }
}

const distUnreadable = distEntryIsUnreadable()
if (distUnreadable) {
  console.warn(
    '[vite] frontend/dist tidak bisa dibaca (EINVAL) - file watcher dimatikan agar dev server tetap jalan. ' +
      'Reboot/remount lalu hapus folder dist untuk mengaktifkan HMR kembali.',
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
  server: {
    port: 5173,
    host: true,
    ...(distUnreadable ? { watch: null } : {}),
  },
})
