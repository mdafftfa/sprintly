# backend/Dockerfile
# Image development-only untuk backend AGSATU Task Manager (Express + Prisma).
# Bukan untuk production: dependency dev ikut terinstall karena perintah
# `prisma` (CLI, devDependency) dipakai untuk `prisma migrate deploy` saat start.
#
# PENTING: build context-nya ROOT monorepo, bukan folder ini (lihat
# docker-compose.yml). Dependency di-install lewat npm workspaces dari satu
# lockfile di root, jadi manifest root harus ikut ter-copy.

FROM node:20-alpine

WORKDIR /app

# Prisma engine butuh openssl di Alpine
RUN apk add --no-cache openssl

# Salin manifest dulu supaya layer `npm ci` ter-cache selama dependency tidak berubah.
# `npm ci` memvalidasi lockfile root terhadap semua workspace, jadi manifest tiap
# workspace ikut di-copy (ukurannya kecil, isinya tidak).
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json

# Hanya dependency backend yang di-install — frontend tidak di-containerize.
RUN npm ci --workspace backend

# Skema Prisma disalin sebelum generate supaya client bisa di-generate
COPY backend/prisma ./backend/prisma
RUN npm run prisma:generate --workspace backend

COPY backend/src ./backend/src

# Folder upload dipakai Multer untuk avatar (di-mount volume dari host)
RUN mkdir -p backend/uploads

ENV NODE_ENV=development
EXPOSE 5000

# Perintah dijalankan dari folder workspace backend supaya .env, schema Prisma,
# dan folder uploads terbaca dari path yang benar.
WORKDIR /app/backend

# Default: jalankan server saja.
# docker-compose.yml menambahkan `prisma migrate deploy` sebelum ini via `command`.
CMD ["npm", "start"]
