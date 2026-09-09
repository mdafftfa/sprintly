# Backend - AGSATU Task Manager

REST API dengan Express + Prisma + PostgreSQL.

 ## Setup

```bash
npm install
cp .env.example .env
# Edit .env dengan kredensial yang benar
npx prisma migrate dev --name init
npm run db:seed
npm run dev
```

Server berjalan di `http://localhost:5000`.

## Struktur Folder

```
src/
├── index.js            # Entry point
├── config/             # Konfigurasi (env, prisma client)
├── routes/             # Route definitions
├── controllers/        # Request handlers
├── services/           # Business logic
├── middlewares/        # Auth, error handler, validation
├── validators/         # Request validation schemas
└── utils/              # Helpers (crypto, gitea client)
prisma/
├── schema.prisma       # Database schema
└── seed.js             # Seed data
```

## API Endpoints

| Method | Path                             | Deskripsi                             |
| ------ | -------------------------------- | ------------------------------------- |
| POST   | /api/auth/register               | Register user baru                    |
| POST   | /api/auth/login                  | Login                                 |
| GET    | /api/auth/me                     | Get current user                      |
| PATCH  | /api/auth/gitea                  | Update Gitea PAT                      |
| GET    | /api/workspaces                  | List workspace user                   |
| POST   | /api/workspaces                  | Buat workspace                        |
| GET    | /api/workspaces/:id              | Detail workspace                      |
| PATCH  | /api/workspaces/:id              | Update workspace                      |
| DELETE | /api/workspaces/:id              | Hapus workspace                       |
| GET    | /api/boards?workspaceId=         | List board                            |
| POST   | /api/boards                      | Buat board                            |
| GET    | /api/boards/:id                  | Detail board (dengan lists & cards)   |
| PATCH  | /api/boards/:id                  | Update board                          |
| DELETE | /api/boards/:id                  | Hapus board                           |
| POST   | /api/lists                       | Buat list/kolom                       |
| PATCH  | /api/lists/:id                   | Update list (termasuk posisi)         |
| DELETE | /api/lists/:id                   | Hapus list                            |
| POST   | /api/cards                       | Buat card                             |
| GET    | /api/cards/:id                   | Detail card                           |
| PATCH  | /api/cards/:id                   | Update card (termasuk posisi/reorder) |
| DELETE | /api/cards/:id                   | Hapus card                            |
| POST   | /api/cards/:id/labels            | Tambah label ke card                  |
| DELETE | /api/cards/:id/labels/:labelId   | Hapus label dari card                 |
| POST   | /api/cards/:id/assignees         | Assign user ke card                   |
| DELETE | /api/cards/:id/assignees/:userId | Unassign user dari card               |
| POST   | /api/cards/:id/comments          | Tambah komentar                       |
| GET    | /api/cards/:id/comments          | List komentar                         |
| POST   | /api/cards/:id/gitea/link        | Link card ke Gitea issue              |
| GET    | /api/cards/:id/gitea             | Get Gitea info untuk card             |
| DELETE | /api/cards/:id/gitea             | Unlink Gitea                          |
| POST   | /api/gitea/webhook               | Webhook endpoint dari Gitea           |
| GET    | /api/labels?boardId=             | List label per board                  |
| POST   | /api/labels                      | Buat label                            |
| PATCH  | /api/labels/:id                  | Update label                          |
| DELETE | /api/labels/:id                  | Hapus label                           |
