import { Link } from "@inertiajs/react";
import type { ReactNode } from "react";
import {
  Archive,
  Bell,
  Check,
  GitBranch,
  GitPullRequest,
  LayoutGrid,
  NotebookPen,
  Users,
} from "lucide-react";

import { BrandLogo } from "@/components/brand/brand-logo";
import { BoardPreview } from "@/components/landing/board-preview";
import { GiteaVisual, WikiVisual } from "@/components/landing/feature-visuals";
import { HeroArtifacts } from "@/components/landing/hero-artifacts";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { WorkflowStrip } from "@/components/landing/workflow-strip";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { login, register } from "@/routes";

const capabilities = [
  { icon: LayoutGrid, label: "Board", value: "4 status tetap" },
  { icon: NotebookPen, label: "Wiki", value: "Dokumen markdown" },
  { icon: GitBranch, label: "Gitea", value: "Issue, commit, CI" },
];

const boardPoints = [
  "Empat status tetap: To Do, In Progress, Review / Testing, Done",
  "Gate CI Gitea atau persetujuan seluruh assignee sebelum Done",
  "Label, prioritas, tenggat, assignee, dan arsip",
];

const wikiPoints = [
  "Markdown dan blok kode",
  "Pohon dokumen per workspace",
  "Pencarian isi dokumen",
];

const giteaPoints = [
  "Repo otomatis menjadi workspace dan board",
  "Issue baru otomatis masuk kolom To Do",
  "Commit dan status CI terhubung ke gate review",
];

const detailItems = [
  {
    icon: Users,
    title: "Peran tim",
    body: "Owner, Admin, dan Member dengan izin berbeda.",
  },
  {
    icon: Bell,
    title: "Pengingat tenggat",
    body: "Notifikasi saat jatuh tempo dan setelah lewat.",
  },
  {
    icon: Archive,
    title: "Arsip aman",
    body: "Board dan card yang dihapus bisa dipulihkan.",
  },
  {
    icon: GitPullRequest,
    title: "Gate review",
    body: "Done setelah CI dan reviewer Gitea lulus, atau seluruh assignee setuju.",
  },
];

function Eyebrow({
  icon,
  label,
}: {
  icon: ReactNode;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2 text-[16px] font-semibold text-slate-500">
      {icon}
      {label}
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />

      <main className="flex-1">
        {/* 1. Hero */}
        <section className="landing-hero overflow-hidden border-b border-white/10 bg-plum-700 pt-32 pb-24 lg:pt-40 lg:pb-28">
          <div
            aria-hidden="true"
            className="landing-grid-light pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_30%_10%,black,transparent_70%)]"
          />
          <div className="landing-shell relative grid gap-8 lg:grid-cols-[1.03fr_1fr] lg:items-center lg:gap-12 xl:-translate-y-6 xl:gap-14">
            <div>
              <p className="flex items-center gap-2 text-[18px] font-medium text-plum-100/85">
                <span className="grid size-6 place-items-center rounded-md bg-paper">
                  <BrandLogo
                    variant="mark"
                    tone="light"
                    alt=""
                    eager
                    className="h-4 w-auto"
                  />
                </span>
                Ruang kerja tim AGSATU
              </p>

              <h1 className="mt-6 font-display text-[3.1rem] leading-[0.98] font-semibold tracking-[-0.035em] text-white sm:text-[4rem] xl:text-[5rem]">
                Setiap kartu
                <span className="block">tahu commit-nya.</span>
              </h1>

              <p className="mt-6 max-w-xl text-[18px] leading-8 text-plum-100/85 sm:text-[20px]">
                Board kanban, catatan wiki, dan riwayat Gitea dalam satu ruang
                kerja. Repo tersinkron otomatis, issue masuk ke To Do, dan
                setiap kartu tahu commit-nya.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button
                  asChild
                  className="h-12 bg-green-700 px-6 text-[17px] font-semibold text-white ring-1 ring-white/15 hover:bg-green-800 focus-visible:ring-white/70 focus-visible:ring-offset-plum-700"
                >
                  <Link href={login.url()}>Masuk</Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-12 border-white/35 bg-white/5 px-6 text-[17px] text-white hover:border-white/50 hover:bg-white/15 focus-visible:ring-white/70 focus-visible:ring-offset-plum-700"
                >
                  <Link href={register.url()}>Daftar</Link>
                </Button>
              </div>

              <dl className="mt-10 hidden grid-cols-3 border-t border-white/20 lg:grid">
                {capabilities.map((item, index) => (
                  <div
                    key={item.label}
                    className={cn(
                      "flex items-start gap-3 py-4",
                      index > 0 && "border-l border-white/20 pl-5",
                    )}
                  >
                    <item.icon
                      size={18}
                      className="mt-0.5 shrink-0 text-plum-100"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-[17px] font-semibold text-white">
                        {item.label}
                      </dt>
                      <dd className="mt-1 text-[16px] text-plum-100/85">
                        {item.value}
                      </dd>
                    </div>
                  </div>
                ))}
              </dl>
            </div>

            <HeroArtifacts />
          </div>
        </section>

        {/* 2. Alur kerja */}
        <WorkflowStrip />

        {/* 3. Board */}
        <section
          id="fitur"
          className="border-b border-border/60 pt-24 pb-20 sm:pt-28 sm:pb-24"
        >
          <div className="landing-shell w-full">
            <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-12">
              <div className="max-w-md">
                <Eyebrow
                  icon={
                    <LayoutGrid
                      size={17}
                      className="text-brand-600"
                      aria-hidden="true"
                    />
                  }
                  label="Board"
                />
                <h2 className="mt-4 font-display text-[2.7rem] leading-[1.05] font-semibold tracking-[-0.03em] text-slate-900 sm:text-[3.4rem]">
                  Papan yang mengikuti pekerjaan.
                </h2>
                <p className="mt-4 text-[18px] leading-8 text-slate-600">
                  Empat status tetap, label, tenggat, dan assignee ada di satu
                  tempat. Setiap kartu menyimpan seluruh konteks pekerjaan.
                </p>
                <ul className="mt-6 space-y-3 text-[17px] text-slate-700">
                  {boardPoints.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <Check
                        size={16}
                        className="mt-0.5 shrink-0 text-brand-600"
                        aria-hidden="true"
                      />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
              <BoardPreview />
            </div>
          </div>
        </section>

        {/* 4. Wiki */}
        <section
          id="wiki"
          className="border-b border-border/60 bg-plum-50 pt-24 pb-20 sm:pt-28 sm:pb-24"
        >
          <div className="landing-shell w-full">
            <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12">
              <div className="order-2 lg:order-1">
                <WikiVisual />
              </div>
              <div className="order-1 max-w-md lg:order-2">
                <Eyebrow
                  icon={
                    <NotebookPen
                      size={17}
                      className="text-brand-600"
                      aria-hidden="true"
                    />
                  }
                  label="Wiki"
                />
                <h2 className="mt-4 font-display text-[2.7rem] leading-[1.05] font-semibold tracking-[-0.03em] text-slate-900 sm:text-[3.4rem]">
                  Catatan yang tinggal di dekat kerja.
                </h2>
                <p className="mt-4 text-[18px] leading-8 text-slate-600">
                  Wiki per workspace dengan markdown, pohon dokumen, dan
                  pencarian.
                </p>
                <ul className="mt-6 space-y-3 text-[17px] text-slate-700">
                  {wikiPoints.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <Check
                        size={16}
                        className="mt-0.5 shrink-0 text-brand-600"
                        aria-hidden="true"
                      />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Gitea + detail tim */}
        <section
          id="gitea"
          className="border-b border-border/60 pt-24 pb-20 sm:pt-28 sm:pb-24"
        >
          <div className="landing-shell w-full">
            <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-12">
              <div className="max-w-md">
                <Eyebrow
                  icon={
                    <GitBranch
                      size={17}
                      className="text-brand-600"
                      aria-hidden="true"
                    />
                  }
                  label="Gitea"
                />
                <h2 className="mt-4 font-display text-[2.7rem] leading-[1.05] font-semibold tracking-[-0.03em] text-slate-900 sm:text-[3.4rem]">
                  Kode dan tugas, satu kartu.
                </h2>
                <p className="mt-4 text-[18px] leading-8 text-slate-600">
                  Repo Gitea otomatis menjadi workspace. Issue baru masuk To Do,
                  sementara commit dan status CI terbaca dari kartu yang sama.
                </p>
                <ul className="mt-6 space-y-3 text-[17px] text-slate-700">
                  {giteaPoints.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <Check
                        size={16}
                        className="mt-0.5 shrink-0 text-brand-600"
                        aria-hidden="true"
                      />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
              <GiteaVisual />
            </div>
          </div>
        </section>

        {/* 6. CTA */}
        <section
          id="mulai"
          className="pt-24 pb-20 sm:pt-28 sm:pb-24"
        >
          <div className="landing-shell w-full">
            <div className="grid grid-cols-2 gap-5 border-b border-border pb-6 sm:gap-6 lg:grid-cols-4">
              {detailItems.map((item) => (
                <div key={item.title} className="flex gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                    <item.icon size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[18px] font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <p className="mt-1 text-[16px] leading-6 text-slate-600">
                      {item.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="relative mt-6 w-full overflow-hidden rounded-3xl bg-plum-700 p-6 sm:p-10 lg:p-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 [background:radial-gradient(60%_70%_at_75%_0%,rgba(255,255,255,0.16),transparent_65%)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 [background:linear-gradient(135deg,transparent_45%,rgba(26,10,46,0.55))]"
              />
              <div
                aria-hidden="true"
                className="landing-grid-light pointer-events-none absolute inset-0 opacity-25"
              />

              <div className="relative grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
                <div className="flex flex-col items-start gap-5">
                  <BrandLogo
                    variant="stacked"
                    tone="dark"
                    eager
                    className="h-32 w-auto sm:h-40"
                  />
                  <span aria-hidden="true" className="h-px w-12 bg-ember" />
                  <p className="font-mono text-[13px] text-plum-200/70">
                    ruang kerja tim
                  </p>
                </div>

                <div>
                  <h2 className="font-display text-[2.7rem] leading-[1.05] font-semibold tracking-[-0.03em] text-white sm:text-[3.5rem]">
                    Bawa tim kamu ke satu alur.
                  </h2>
                  <p className="mt-4 max-w-xl text-[20px] leading-8 text-plum-100/90">
                    Masuk dengan akun AGSATU. Repo Gitea otomatis menjadi
                    workspace dan board, jadi tidak perlu membuat workspace
                    manual.
                  </p>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <Button
                      asChild
                      className="h-12 bg-green-700 px-6 text-[17px] font-semibold text-white ring-1 ring-white/15 hover:bg-green-800 focus-visible:ring-white/70 focus-visible:ring-offset-plum-700"
                    >
                      <Link href={login.url()}>Masuk</Link>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      className="h-12 border-white/35 bg-white/5 px-6 text-[17px] text-white hover:border-white/50 hover:bg-white/15 focus-visible:ring-white/70 focus-visible:ring-offset-plum-700"
                    >
                      <Link href={register.url()}>Daftar</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
