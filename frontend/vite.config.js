import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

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
  },
})
