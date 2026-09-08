# Frontend - AGSATU Task Manager

React + Vite + Tailwind CSS dengan drag-and-drop board.

## Setup

```bash
npm install
cp .env.example .env
# Edit .env jika API URL berbeda
npm run dev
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
