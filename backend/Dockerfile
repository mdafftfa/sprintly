# backend/Dockerfile
# Image development-only untuk backend AGSATU Task Manager (Express + Prisma).
# Bukan untuk production: dependency dev ikut terinstall karena perintah
# `prisma` (CLI, devDependency) dipakai untuk `prisma migrate deploy` saat start.

FROM node:20-alpine

WORKDIR /app

# Prisma engine butuh openssl di Alpine
RUN apk add --no-cache openssl

# Salin manifest dulu supaya layer `npm ci` ter-cache selama dependency tidak berubah
COPY package.json package-lock.json ./
RUN npm ci

# Skema Prisma disalin sebelum generate supaya client bisa di-generate
COPY prisma ./prisma
RUN npx prisma generate

COPY src ./src

# Folder upload dipakai Multer untuk avatar (di-mount volume dari host)
RUN mkdir -p uploads

ENV NODE_ENV=development
EXPOSE 5000

# Default: jalankan server saja.
# docker-compose.yml menambahkan `prisma migrate deploy` sebelum ini via `command`.
CMD ["npm", "start"]
