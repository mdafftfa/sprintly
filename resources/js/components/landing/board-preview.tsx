import {
  Check,
  Clock3,
  GitCommit,
  MessageSquare,
} from "lucide-react";

import { BrandLogo } from "@/components/brand/brand-logo";
import { cn } from "@/lib/utils";

type LabelTone = "amber" | "plum" | "green" | "slate";

const labelTones: Record<LabelTone, string> = {
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  plum: "bg-plum-50 text-plum-700 ring-plum-200",
  green: "bg-brand-50 text-brand-700 ring-brand-200",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
};

type PreviewCard = {
  ref: string;
  label: string;
  tone: LabelTone;
  title: string;
  comments?: number;
  commit?: string;
  done?: boolean;
  avatar: string;
  avatarTone: string;
  highlight?: boolean;
};

const columns: {
  name: string;
  dot: string;
  cards: PreviewCard[];
  className?: string;
}[] = [
  {
    name: "Antrian",
    dot: "bg-slate-300",
    cards: [
      {
        ref: "AGS-24",
        label: "Panduan",
        tone: "amber",
        title: "Rapikan onboarding anggota baru",
        comments: 3,
        avatar: "RA",
        avatarTone: "bg-brand-100 text-brand-700",
      },
      {
        ref: "AGS-31",
        label: "Notifikasi",
        tone: "slate",
        title: "Migrasi pengingat tenggat",
        comments: 1,
        avatar: "NS",
        avatarTone: "bg-plum-100 text-plum-700",
      },
    ],
  },
  {
    name: "Dikerjakan",
    dot: "bg-ember",
    cards: [
      {
        ref: "AGS-28",
        label: "Gitea",
        tone: "plum",
        title: "Sambungkan issue ke kartu board",
        commit: "4821c7",
        avatar: "AP",
        avatarTone: "bg-amber-100 text-amber-800",
        highlight: true,
      },
    ],
  },
  {
    name: "Selesai",
    dot: "bg-brand-500",
    className: "hidden sm:flex",
    cards: [
      {
        ref: "AGS-19",
        label: "Wiki",
        tone: "green",
        title: "Alur rilis 1.4",
        done: true,
        avatar: "RA",
        avatarTone: "bg-brand-100 text-brand-700",
      },
    ],
  },
];

const headerAvatars = [
  { initials: "RA", tone: "bg-brand-100 text-brand-700" },
  { initials: "NS", tone: "bg-plum-100 text-plum-700" },
  { initials: "AP", tone: "bg-amber-100 text-amber-800" },
];

function PreviewCardItem({ card }: { card: PreviewCard }) {
  return (
    <div
      className={cn(
        "rounded-lg border bg-white p-2.5",
        card.highlight
          ? "border-plum-200 ring-1 ring-plum-200/60 shadow-[0_10px_28px_-18px_rgba(74,2,152,0.55)]"
          : "border-border shadow-[0_1px_2px_rgba(26,10,46,0.04)]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-slate-500">{card.ref}</span>
        <span
          className={cn(
            "rounded-full px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset",
            labelTones[card.tone],
          )}
        >
          {card.label}
        </span>
      </div>

      <p
        className={cn(
          "mt-1.5 text-[13px] leading-snug font-medium",
          card.done ? "text-slate-500" : "text-slate-800",
        )}
      >
        {card.title}
      </p>

      {card.commit ? (
        <div className="mt-2 inline-flex items-center gap-1 rounded bg-slate-900 px-1.5 py-1 font-mono text-[10px] text-emerald-300">
          <GitCommit size={9} />
          {card.commit}
        </div>
      ) : null}

      <div className="mt-2 flex items-center justify-between">
        <span className="flex items-center gap-1 text-[12px] text-slate-500">
          {card.done ? (
            <Check size={10} className="text-brand-600" />
          ) : card.comments ? (
            <>
              <MessageSquare size={10} />
              {card.comments}
            </>
          ) : (
            <Clock3 size={10} />
          )}
        </span>
        <span
          className={cn(
            "grid size-6 place-items-center rounded-full text-[9px] font-semibold",
            card.avatarTone,
          )}
        >
          {card.avatar}
        </span>
      </div>
    </div>
  );
}

export function BoardPreview() {
  return (
    <div
      role="img"
      aria-label="Pratinjau board AGSATU: tiga kolom kartu tugas, salah satunya tertaut ke commit Gitea."
      className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-[0_30px_70px_-45px_rgba(26,10,46,0.55)]"
    >
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
        <BrandLogo variant="mark" alt="" className="h-5 w-auto" />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[15px] font-semibold text-slate-900">
            Ruang kerja Produk
          </p>
          <p className="truncate text-[13px] text-slate-600">
            Board kanban tim AGSATU
          </p>
        </div>
        <div className="ml-auto flex -space-x-1.5">
          {headerAvatars.map((avatar) => (
            <span
              key={avatar.initials}
              className={cn(
                "grid size-7 place-items-center rounded-full text-[10px] font-semibold ring-2 ring-card",
                avatar.tone,
              )}
            >
              {avatar.initials}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 bg-[#f8faf6] p-3 sm:grid-cols-3">
        {columns.map((column) => (
          <div
            key={column.name}
            className={cn("flex flex-col gap-2", column.className)}
          >
            <div className="flex items-center gap-1.5 px-0.5">
              <span className={cn("size-1.5 rounded-full", column.dot)} />
              <span className="text-[12px] font-semibold text-slate-600">
                {column.name}
              </span>
              <span className="ml-auto text-[12px] text-slate-500">
                {column.cards.length}
              </span>
            </div>
            {column.cards.map((card) => (
              <PreviewCardItem key={card.ref} card={card} />
            ))}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 border-t border-border px-4 py-3 text-[13px] text-slate-600">
        <span className="size-1.5 rounded-full bg-brand-500" aria-hidden="true" />
        Gitea tersambung
        <span className="font-mono text-slate-500">agsatu/web</span>
      </div>
    </div>
  );
}
