import type { ReactNode } from "react";
import {
  Check,
  GitBranch,
  GitCommit,
  NotebookPen,
} from "lucide-react";

import { cn } from "@/lib/utils";

function PanelHeader({
  icon,
  title,
  meta,
  right,
}: {
  icon: ReactNode;
  title: string;
  meta?: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-border px-4 py-3">
      <span className="grid size-7 place-items-center rounded-md bg-brand-50 text-brand-700 ring-1 ring-brand-100">
        {icon}
      </span>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-[14px] font-semibold text-slate-900">
          {title}
        </p>
        {meta ? (
          <p className="truncate text-[12px] text-slate-600">{meta}</p>
        ) : null}
      </div>
      {right ? <div className="ml-auto shrink-0">{right}</div> : null}
    </div>
  );
}

export function WikiVisual() {
  return (
    <div
      role="img"
      aria-label="Halaman wiki rilis 1.4 dengan checklist dan blok perintah build."
      className="surface overflow-hidden rounded-2xl"
    >
      <PanelHeader
        icon={<NotebookPen size={13} />}
        title="Wiki, Rilis 1.4"
        meta="Disunting 2 jam lalu"
        right={
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 ring-1 ring-brand-200 ring-inset">
            Terbit
          </span>
        }
      />

      <div className="p-4">
        <p className="font-display text-[18px] font-semibold text-slate-900">
          Checklist rilis 1.4
        </p>
        <p className="mt-2 text-[14px] leading-6 text-slate-600">
          Rilis ini membawa sinkronisasi issue Gitea dan pengingat tenggat
          otomatis. Ikuti urutan di bawah sebelum menandai build stabil.
        </p>

        <ul className="mt-3 space-y-2 text-[14px] text-slate-700">
          {[
            "Bekukan branch rilis",
            "Jalankan build produksi",
            "Perbarui catatan rilis",
          ].map((item, index) => (
            <li key={item} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid size-[18px] place-items-center rounded-[4px] border",
                  index < 2
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-slate-300 bg-white",
                )}
              >
                {index < 2 ? <Check size={11} strokeWidth={3} /> : null}
              </span>
              <span className={index < 2 ? "text-slate-400" : ""}>
                {item}
              </span>
            </li>
          ))}
        </ul>

        <pre className="mt-3.5 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] leading-5 text-slate-100">
          <code>
            <span className="text-emerald-300">$</span> npm run build{"\n"}
            <span className="text-slate-500"># lalu tandai rilis</span>
          </code>
        </pre>
      </div>
    </div>
  );
}

const commits = [
  {
    hash: "4821c7",
    message: "feat(board): tampilkan issue Gitea",
    author: "Rani",
    time: "2 jam lalu",
    ref: "AGS-28",
  },
  {
    hash: "9af30d",
    message: "fix(notifikasi): kirim pengingat sekali",
    author: "Nadia",
    time: "5 jam lalu",
    ref: "AGS-31",
  },
  {
    hash: "b17e42",
    message: "docs(wiki): alur rilis 1.4",
    author: "Adit",
    time: "kemarin",
    ref: "AGS-19",
  },
  {
    hash: "d4f8a1",
    message: "chore(deps): perbarui paket",
    author: "Rani",
    time: "2 hari lalu",
    ref: "AGS-12",
  },
];

export function GiteaVisual() {
  return (
    <div
      role="img"
      aria-label="Daftar commit Gitea yang tertaut ke kartu board AGSATU."
      className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-[0_24px_60px_-40px_rgba(2,6,23,0.9)]"
    >
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
        <span className="grid size-7 place-items-center rounded-md bg-white/10 text-emerald-300">
          <GitBranch size={13} />
        </span>
        <div className="leading-tight">
          <p className="font-mono text-[13px] text-slate-100">agsatu/web</p>
          <p className="text-[12px] text-slate-400">Gitea, branch main</p>
        </div>
        <span className="ml-auto rounded-full bg-emerald-400/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-400/20 ring-inset">
          Tersambung
        </span>
      </div>

      <ul className="divide-y divide-white/5">
        {commits.map((commit) => (
          <li key={commit.hash} className="flex items-start gap-3 px-4 py-3">
            <span className="mt-0.5 font-mono text-[11px] text-emerald-300">
              {commit.hash}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] text-slate-100">
                {commit.message}
              </p>
              <p className="mt-0.5 text-[12px] text-slate-400">
                {commit.author}, {commit.time}
              </p>
            </div>
            <span className="shrink-0 rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-plum-200 ring-1 ring-white/10 ring-inset">
              {commit.ref}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-1.5 border-t border-white/10 px-4 py-2.5 text-[11px] text-slate-400">
        <GitCommit size={11} className="text-emerald-300" />
        Issue dan commit muncul langsung di kartu.
      </div>
    </div>
  );
}
