import { Link } from "@inertiajs/react";

import { BrandLogo } from "@/components/brand/brand-logo";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-5 py-16 text-center">
      <BrandLogo variant="stacked" tone="light" className="h-28 w-auto" />

      <p className="mt-10 font-mono text-xs text-plum-700">404</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">
        Tautan ini mungkin sudah dipindahkan atau tidak pernah ada. Kembali ke
        beranda, atau masuk untuk membuka dashboard tim.
      </p>

      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonVariants({ size: "lg" })}>
          Kembali ke beranda
        </Link>
        <Link
          href="/dashboard"
          className={buttonVariants({ variant: "secondary", size: "lg" })}
        >
          Buka dashboard
        </Link>
      </div>
    </main>
  );
}
