const steps = [
  {
    title: "Ide",
    body: "Tulis di wiki atau buat kartu langsung di board.",
    chip: "wiki / ide",
  },
  {
    title: "Kartu",
    body: "Bagi ke anggota, pasang label, atur tenggat.",
    chip: "AGS-28",
  },
  {
    title: "Commit",
    body: "Issue dan commit Gitea menempel di kartu yang sama.",
    chip: "4821c7",
  },
  {
    title: "Gate",
    body: "Review / Testing selesai setelah gate CI atau persetujuan assignee.",
    chip: "review / testing",
  },
];

export function WorkflowStrip() {
  return (
    <section
      id="alur"
      className="border-b border-border/60 bg-card pt-24 pb-20 sm:pt-28 sm:pb-24"
    >
      <div className="landing-shell w-full">
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
          <div className="max-w-md">
            <h2 className="font-display text-[2.7rem] leading-[1.02] font-semibold tracking-[-0.03em] text-slate-900 sm:text-[3.5rem]">
              Satu alur, dari ide sampai Done.
            </h2>
            <p className="mt-4 text-[18px] leading-8 text-slate-600">
              Empat titik yang biasanya tersebar di alat berbeda. Di AGSATU,
              semuanya tetap terhubung ke kartu yang sama.
            </p>
            <span aria-hidden="true" className="mt-7 block h-px w-12 bg-ember" />
          </div>

          <ol className="relative">
            <div
              aria-hidden="true"
              className="absolute top-3 bottom-3 left-[5px] w-px bg-border"
            />
            {steps.map((step, index) => (
              <li key={step.title} className="relative flex gap-4 py-4 sm:py-6">
                <span
                  aria-hidden="true"
                  className="relative z-10 mt-1 block size-2.5 shrink-0 rounded-full bg-plum ring-4 ring-card"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-[14px] text-plum-700">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="rounded-full border border-border bg-background px-2.5 py-1 font-mono text-[12px] text-slate-500">
                      {step.chip}
                    </span>
                  </div>
                  <p className="mt-1.5 font-display text-[27px] font-semibold text-slate-900">
                    {step.title}
                  </p>
                  <p className="mt-1 text-[17px] leading-7 text-slate-600">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
