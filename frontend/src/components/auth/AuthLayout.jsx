// src/components/auth/AuthLayout.jsx
import logoMark from "../../assets/logo-mark.png";

const EXAMPLES = [
  { id: "#128", title: "Perbaiki redirect login", status: "selesai" },
  { id: "#131", title: "Tambah filter di board", status: "berjalan" },
  { id: "#134", title: "Rapikan halaman pengaturan", status: "menunggu" },
];

// Warna dot kecil di depan status (aksen saja, bukan blok warna).
const STATUS_DOT = {
  selesai: "bg-accent-green",
  berjalan: "bg-brand-500",
  menunggu: "bg-accent-orange",
};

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
      <aside className="hidden w-1/2 flex-col justify-between bg-slate-900 p-12 lg:flex">
        <div className="flex items-center gap-3">
          <img src={logoMark} alt="Logo AGSATU" className="h-10 w-10 shrink-0" />
          <span className="text-lg font-semibold text-white">
            AGSATU Task Manager
          </span>
        </div>

        <div>
          <h2 className="max-w-sm text-2xl font-semibold tracking-tight text-white">
            Task board yang tersambung ke repo Gitea tim kamu.
          </h2>
          <ul className="mt-8">
            {EXAMPLES.map((row, index) => (
              <li
                key={row.id}
                className={`flex items-baseline justify-between gap-4 py-3 font-mono text-sm tabular-nums text-slate-300 ${
                  index > 0 ? "border-t border-white/10" : ""
                }`}
              >
                <span>{row.id}</span>
                <span className="flex-1 truncate">{row.title}</span>
                {/* Dot-nya inline (bukan flex) supaya baseline teks status tetap
                    sejajar dengan kolom id/judul di baris yang sama. */}
                <span>
                  <span
                    className={`mr-1.5 inline-block h-2 w-2 rounded-full align-middle ${STATUS_DOT[row.status]}`}
                  />
                  {row.status}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-slate-300">
          © {new Date().getFullYear()} AGSATU
        </p>
      </aside>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className={`w-full ${maxWidth} animate-fade-in-up`}>
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <img src={logoMark} alt="Logo AGSATU" className="h-9 w-9 shrink-0" />
            <span className="text-sm font-semibold text-slate-700">
              AGSATU Task Manager
            </span>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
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
