// src/components/auth/AuthLayout.jsx
import { LayoutGrid, GitBranch, Users } from "lucide-react";

const FEATURES = [
  {
    icon: LayoutGrid,
    title: "Board kanban",
    desc: "Pindahkan card antar list dengan drag-and-drop.",
  },
  {
    icon: GitBranch,
    title: "Integrasi Gitea",
    desc: "Sinkronkan issue dan aktivitas repo ke board.",
  },
  {
    icon: Users,
    title: "Kolaborasi tim",
    desc: "Undang member dan atur peran per workspace.",
  },
];

/**
 * Kerangka halaman autentikasi: panel brand di kiri (layar besar) dan panel
 * form di kanan. Dipakai bersama oleh Login/Register/Forgot/Reset/Gitea callback
 * supaya tampilannya konsisten.
 */
export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  maxWidth = "max-w-md",
}) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="relative hidden w-1/2 overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-brand-400/20 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-lg font-bold text-brand-700 shadow-lg">
            A
          </span>
          <span className="text-lg font-semibold text-white">
            AGSATU Task Manager
          </span>
        </div>

        <div className="relative">
          <h2 className="max-w-sm text-3xl font-bold leading-tight text-white">
            Satu tempat untuk mengelola tugas tim kamu.
          </h2>
          <ul className="mt-8 space-y-5">
            {FEATURES.map(({ icon: Icon, title: featureTitle, desc }) => (
              <li key={featureTitle} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white ring-1 ring-inset ring-white/20">
                  <Icon size={17} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">
                    {featureTitle}
                  </p>
                  <p className="text-sm text-white/70">{desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/60">
          © {new Date().getFullYear()} AGSATU
        </p>
      </aside>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className={`w-full ${maxWidth} animate-fade-in-up`}>
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white shadow-sm">
              A
            </span>
            <span className="text-sm font-semibold text-slate-700">
              AGSATU Task Manager
            </span>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
            )}
          </div>

          {children}

          {footer && <div className="mt-6">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
