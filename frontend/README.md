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

Frontend berjalan di `http://localhost:5173`.

## Struktur Folder

```
src/
├── main.jsx           # Entry point
├── App.jsx            # Router & layout
├── index.css          # Tailwind + global styles
├── components/        # Reusable UI components
│   ├── ui/            # Button, Input, Modal, Avatar
│   ├── board/         # BoardView, Column, CardItem
│   └── card/          # CardModal, GiteaPanel
├── pages/             # Page-level components
│   ├── LoginPage.jsx
│   ├── RegisterPage.jsx
│   ├── DashboardPage.jsx
│   ├── BoardPage.jsx
│   └── SettingsPage.jsx
├── contexts/          # React contexts (AuthContext)
├── hooks/             # Custom hooks (useAuth, useApi)
├── services/          # Axios instance & API calls
└── utils/             # Formatters, constants
```
