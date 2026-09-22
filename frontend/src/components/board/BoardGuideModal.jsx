// src/components/board/BoardGuideModal.jsx
import {
  GitBranch,
  ListChecks,
  Link2,
  GitCommit,
  CheckSquare,
  LayoutGrid,
  Zap,
} from "lucide-react";
import Modal from "../ui/Modal";

const STEPS = [
  {
    icon: GitBranch,
    title: "Hubungkan workspace ke satu repo Gitea",
    desc: "Dashboard → klik nama repo di kartu workspace → pilih repo. Semua board di workspace ini akan memakai issue dari repo tersebut.",
  },
  {
    icon: ListChecks,
    title: "Tulis checklist di kolom",
    desc: 'Klik ikon checklist di header kolom untuk membuka panel “Checklist Kolom”. Anggap ini kriteria selesai (Definition of Done) untuk tahap itu, bukan sub-tugas satu card.',
  },
  {
    icon: Link2,
    title: "Tautkan item ke issue Gitea",
    desc: 'Di dalam panel checklist, klik ikon tautkan di item → pilih issue open. Badge seperti #12 · open akan muncul di item tersebut.',
  },
  {
    icon: GitCommit,
    title: "Commit atau PR menyebut nomor issue",
    desc: "Commit dengan pesan yang menyebut #nomor-issue otomatis mencentang item terkait, dan tercatat di Push Tracker kolom itu.",
  },
];

const PLACEMENTS = [
  {
    icon: CheckSquare,
    where: "Checklist Card",
    location: "Di dalam card",
    purpose: "Sub-tugas untuk satu card saja. Tidak terhubung ke Gitea.",
  },
  {
    icon: ListChecks,
    where: "Checklist Kolom",
    location: "Ikon checklist di header kolom",
    purpose:
      "Kriteria selesai per tahap. Tiap item bisa ditautkan ke issue Gitea.",
  },
  {
    icon: GitCommit,
    where: "Push Tracker",
    location: "Ikon GitCommit di header kolom",
    purpose:
      "Hanya commit/PR yang menyebut issue dari checklist kolom tersebut.",
  },
  {
    icon: LayoutGrid,
    where: "Push Terbaru",
    location: "Bar di bawah judul board",
    purpose: "Semua push ke repo workspace, tanpa filter issue.",
  },
];

const LEGEND = [
  {
    sample: "#12 · open",
    meaning:
      "Item ditautkan ke issue Gitea #12. open/closed = status issue saat terakhir disinkronkan.",
  },
  {
    sample: "⚡ auto",
    meaning:
      "Item dicentang otomatis oleh commit/PR, bukan diklik manual oleh orang.",
  },
  {
    sample: "Baru",
    meaning: "Push yang masuk dalam 1 jam terakhir.",
  },
  {
    sample: "Import dari Gitea",
    meaning:
      "Menarik issue yang belum punya card menjadi card baru di board ini.",
  },
];

export default function BoardGuideModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cara Kerja Board & Integrasi Gitea"
      size="md"
    >
      <div className="space-y-6 text-sm text-slate-600">
        <section>
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Alur singkat
          </h3>
          <ol className="space-y-3">
            {STEPS.map(({ icon: Icon, title, desc }, index) => (
              <li key={title} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold text-brand-700">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-medium text-slate-800">
                    <Icon size={13} className="shrink-0 text-slate-400" />
                    {title}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    {desc}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Bedanya checklist yang mana?
          </h3>
          <div className="space-y-2">
            {PLACEMENTS.map(({ icon: Icon, where, location, purpose }) => (
              <div
                key={where}
                className="flex gap-3 rounded-lg border border-slate-200 p-2.5"
              >
                <Icon size={15} className="mt-0.5 shrink-0 text-slate-400" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800">
                    {where}
                    <span className="ml-1.5 font-normal text-slate-400">
                      {location}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    {purpose}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Arti badge
          </h3>
          <dl className="space-y-2">
            {LEGEND.map(({ sample, meaning }) => (
              <div key={sample} className="flex items-start gap-3">
                <dt className="w-32 shrink-0">
                  <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    {sample}
                  </span>
                </dt>
                <dd className="min-w-0 flex-1 text-xs leading-relaxed text-slate-500">
                  {meaning}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-lg bg-slate-50 p-3">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Zap size={13} className="text-emerald-500" /> Contoh commit yang
            mencentang item otomatis
          </h3>
          <pre className="overflow-x-auto rounded bg-slate-900 p-2.5 text-[11px] leading-relaxed text-slate-100">
            <code>{`git commit -m "feat: halaman login (closes #12)"`}</code>
          </pre>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Nomor issue boleh ditulis di mana saja dalam pesan commit. Referensi
            lintas repo seperti <code>owner/repo#99</code> sengaja diabaikan
            supaya tidak salah cocok. Kalau issue-nya ditutup di Gitea, item
            yang bertaut juga otomatis tercentang.
          </p>
        </section>
      </div>
    </Modal>
  );
}
