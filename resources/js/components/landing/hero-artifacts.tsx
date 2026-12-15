import {
  Check,
  Clock3,
  GitBranch,
  GitCommit,
  NotebookPen,
} from "lucide-react";

import { cn } from "@/lib/utils";

const heroCommits = [
  { hash: "4821c7", message: "feat(board): issue Gitea" },
  { hash: "9af30d", message: "fix(notifikasi): tenggat" },
];

const heroAvatars = [
  { initials: "RA", tone: "bg-brand-100 text-brand-700" },
  { initials: "NS", tone: "bg-plum-100 text-plum-700" },
  { initials: "AP", tone: "bg-amber-100 text-amber-800" },
];

function MiniCard({
  label,
  tone,
  title,
}: {
  label: string;
  tone: string;
  title: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-white p-2.5">
      <span
        className={cn(
          "inline-block rounded-full px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset",
          tone,
        )}
      >
        {label}
      </span>
      <p className="mt-1.5 text-[11.5px] leading-4 font-medium text-slate-700">
        {title}
      </p>
    </div>
  );
}

function BoardColumn() {
  return (
    <div className="rounded-xl border border-border bg-paper p-3 shadow-[0_20px_44px_-26px_rgba(0,0,0,0.65)]">
      <div className="flex items-center gap-1.5">
        <span className="size-1.5 rounded-full bg-ember" aria-hidden="true" />
        <span className="text-[11px] font-semibold text-slate-700">
          In Progress
        </span>
        <span className="ml-auto text-[11px] text-slate-500">2</span>
      </div>
      <div className="mt-2.5 space-y-2">
        <MiniCard
          label="Panduan"
          tone="bg-amber-50 text-amber-800 ring-amber-200"
          title="Rapikan onboarding anggota"
        />
        <MiniCard
          label="Notifikasi"
          tone="bg-slate-100 text-slate-600 ring-slate-200"
          title="Migrasi pengingat tenggat"
        />
      </div>
    </div>
  );
}

function WikiPage() {
  return (
    <div className="rounded-xl border border-plum-200/60 bg-plum-50 p-3.5 shadow-[0_20px_44px_-26px_rgba(0,0,0,0.65)]">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-plum-700">
        <NotebookPen size={11} aria-hidden="true" />
        wiki / rilis-1.4
        <span className="ml-auto rounded-full bg-brand-50 px-1.5 py-0.5 text-[9px] font-medium text-brand-700 ring-1 ring-brand-200 ring-inset">
          Terbit
        </span>
      </div>
      <p className="mt-2 font-display text-[15px] font-semibold text-slate-900">
        Rilis 1.4
      </p>
      <p className="mt-1 text-[11px] leading-4 text-slate-600">
        Sinkronisasi issue dan pengingat tenggat.
      </p>
    </div>
  );
}

function CommitStrip() {
  return (
    <div className="rounded-lg border border-white/20 bg-[#0f1411] p-3 shadow-[0_20px_44px_-20px_rgba(0,0,0,0.85)] ring-1 ring-white/5">
      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
        <GitBranch size={10} className="text-emerald-300" aria-hidden="true" />
        agsatu/web
      </div>
      <div className="mt-2 space-y-1.5">
        {heroCommits.map((commit) => (
          <div
            key={commit.hash}
            className="flex items-center gap-2 font-mono text-[10px]"
          >
            <span className="text-emerald-300">{commit.hash}</span>
            <span className="truncate text-slate-300">{commit.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function FrontCard() {
  const checklist = [
    { label: "Panel riwayat commit", done: true },
    { label: "Sinkron status issue", done: true },
    { label: "Uji callback OAuth", done: false },
  ];

  return (
    <div className="rounded-xl border border-border bg-white p-4 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.45)] sm:shadow-[0_30px_64px_-26px_rgba(0,0,0,0.7)]">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] text-slate-500">AGS-28</span>
        <span className="rounded-full bg-plum-50 px-2 py-0.5 text-[10px] font-medium text-plum-700 ring-1 ring-plum-200 ring-inset">
          Gitea
        </span>
      </div>
      <p className="mt-2 font-display text-[17px] leading-snug font-semibold text-slate-900">
        Sambungkan issue ke kartu board
      </p>
      <ul className="mt-3 space-y-1.5">
        {checklist.map((item) => (
          <li key={item.label} className="flex items-center gap-2 text-[11.5px]">
            <span
              className={cn(
                "grid size-4 shrink-0 place-items-center rounded-[3px] border",
                item.done
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-300 bg-white",
              )}
            >
              {item.done ? <Check size={8} strokeWidth={3} /> : null}
            </span>
            <span
              className={item.done ? "text-slate-400 line-through" : "text-slate-600"}
            >
              {item.label}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-emerald-300">
        <span className="flex items-center gap-1">
          <GitCommit size={9} aria-hidden="true" /> 4821c7
        </span>
        <span className="text-slate-400">main</span>
      </div>
      <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
        <span className="flex items-center gap-1">
          <Clock3 size={9} aria-hidden="true" /> 12 Des
        </span>
        <span className="flex -space-x-1">
          <span className="grid size-5 place-items-center rounded-full bg-brand-100 text-[8px] font-semibold text-brand-700 ring-2 ring-white">
            RA
          </span>
          <span className="grid size-5 place-items-center rounded-full bg-amber-100 text-[8px] font-semibold text-amber-800 ring-2 ring-white">
            AP
          </span>
        </span>
      </div>
    </div>
  );
}

export function HeroArtifacts() {
  return (
    <div className="relative mx-auto w-full max-w-[34rem] xl:max-w-none">
      <div
        role="img"
        aria-label="Komposisi kartu tugas AGS-28, riwayat commit Gitea, dan halaman wiki rilis 1.4 yang memakai referensi yang sama."
        className="relative overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-[0_30px_70px_-40px_rgba(0,0,0,0.45)]"
      >
        {/* Header kartu: putih. */}
        <div className="relative flex items-center gap-2.5 border-b border-border/60 bg-card px-5 py-4 sm:px-7">
          <span className="size-2 rounded-full bg-ember" aria-hidden="true" />
          <p className="font-mono text-[11px] text-slate-900">
            ruang-kerja / produk
          </p>
          <span className="ml-auto flex -space-x-1.5">
            {heroAvatars.map((avatar) => (
              <span
                key={avatar.initials}
                className={cn(
                  "grid size-6 place-items-center rounded-full text-[9px] font-semibold ring-2 ring-white",
                  avatar.tone,
                )}
              >
                {avatar.initials}
              </span>
            ))}
          </span>
        </div>

        {/* Body kartu: putih gading, sedikit lebih gelap dari header/footer. */}
        <div className="relative bg-paper px-5 py-6 sm:px-7">
          {/* Komposisi berlapis untuk layar lebar. */}
          <div className="relative hidden h-[28rem] xl:block">
            <div className="landing-rise absolute top-10 left-0 w-[12rem]">
              <BoardColumn />
            </div>
            <div
              className="landing-rise absolute top-0 right-0 w-[13.5rem]"
              style={{ animationDelay: "90ms" }}
            >
              <WikiPage />
            </div>
            <div
              className="landing-rise absolute bottom-0 left-0 w-[14rem]"
              style={{ animationDelay: "180ms" }}
            >
              <CommitStrip />
            </div>
            <div
              className="landing-rise absolute bottom-20 left-1/2 w-[17.5rem] -translate-x-1/2"
              style={{ animationDelay: "270ms" }}
            >
              <FrontCard />
            </div>
          </div>

          {/* Kartu ringkas untuk layar di bawah xl. */}
          <div className="xl:hidden">
            <div className="landing-rise">
              <FrontCard />
            </div>
          </div>
        </div>

        {/* Footer kartu: putih. */}
        <p className="relative border-t border-border/60 bg-card px-5 py-3.5 text-[11px] leading-4 text-slate-900 sm:px-7">
          Satu kartu, seluruh konteks.
        </p>
      </div>
    </div>
  );
}
