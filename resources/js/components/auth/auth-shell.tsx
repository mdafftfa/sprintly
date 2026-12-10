import { GitBranch, LayoutGrid, NotebookPen } from "lucide-react";

import { BrandLogo } from "@/components/brand/brand-logo";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  /** Dipertahankan agar halaman lama yang mengirim prop ini tetap valid. */
  width?: string;
}) {
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="relative hidden w-[42%] max-w-[34rem] flex-col justify-between overflow-hidden bg-plum-700 p-10 text-white lg:flex">
        <div
          aria-hidden="true"
          className="landing-grid-light pointer-events-none absolute inset-0 opacity-50"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -bottom-32 size-80 rounded-full border border-white/20"
        />

        <div className="relative">
          <BrandLogo
            variant="horizontal"
            tone="dark"
            priority
            className="h-11 w-auto"
          />
        </div>

        <div className="relative max-w-sm">
          <span aria-hidden="true" className="mb-6 block h-px w-12 bg-ember" />
          <h2 className="font-display text-[2.5rem] leading-[1.1] font-semibold tracking-[-0.02em] text-white">
            Dari board, wiki, sampai commit — tetap satu alur.
          </h2>
          <p className="mt-4 text-[16px] leading-7 text-plum-100/85">
            Ruang kerja tim AGSATU: atur prioritas, bagi tugas, dan pantau
            pekerjaan tanpa berpindah alat.
          </p>

          <ul className="mt-9 space-y-4 border-t border-white/20 pt-7 text-[15px]">
            <li className="flex items-start gap-3">
              <LayoutGrid size={17} className="mt-0.5 text-plum-200" />
              <span className="text-plum-100/85">
                Board kanban dan workspace tim dalam satu tempat.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <GitBranch size={17} className="mt-0.5 text-plum-200" />
              <span className="text-plum-100/85">
                Issue dan commit Gitea menempel langsung di card.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <NotebookPen size={17} className="mt-0.5 text-plum-200" />
              <span className="text-plum-100/85">
                Catatan tim tersimpan sebagai wiki yang bisa dicari.
              </span>
            </li>
          </ul>
        </div>

        <p className="relative font-mono text-[11px] text-plum-200/70">
          Ruang kerja kolaborasi AGSATU
        </p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[25rem]">
          <div className="mb-8 lg:hidden">
            <BrandLogo
              variant="horizontal"
              tone="light"
              priority
              className="h-9 w-auto"
            />
          </div>

          <h1 className="font-display text-[2.25rem] leading-[1.1] font-semibold tracking-[-0.02em] text-slate-900">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-3 max-w-sm text-[15px] leading-7 text-slate-600">
              {subtitle}
            </p>
          ) : null}

          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}
