"use client";

import { Link } from "@inertiajs/react";
import { GitBranch } from "lucide-react";

import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";
import { login } from "@/routes";

function startGiteaSignup() {
  window.location.href = `${API_BASE_URL}/auth/gitea/authorize`;
}

export default function RegisterPage() {
  return (
    <AuthShell
      title="Daftar ke Sprintly"
      subtitle="Gunakan akun Gitea untuk membuat akun Sprintly. Nama, username, dan foto profil akan diambil dari Gitea."
    >
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_10px_30px_-24px_rgba(23,33,28,0.35)]">
        <Button type="button" onClick={startGiteaSignup} className="w-full">
          <GitBranch size={15} /> Daftar dengan Gitea
        </Button>

        <p className="mt-4 text-center text-[13px] leading-5 text-slate-500">
          Jika akun Sprintly sudah ada, kamu akan langsung masuk.
        </p>
      </div>
      <p className="mt-5 text-center text-sm text-slate-600">
        Sudah punya akun?{" "}
        <Link
          href={login.url()}
          className="font-semibold text-brand-700 hover:text-brand-800"
        >
          Masuk dengan Gitea
        </Link>
      </p>
    </AuthShell>
  );
}
