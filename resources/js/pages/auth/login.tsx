"use client";

import * as React from "react";
import { GitBranch } from "lucide-react";
import { Link } from "@inertiajs/react";

import { API_BASE_URL, apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/auth-context";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TextField } from "@/components/ui/text-field";
import { register } from "@/routes";

function startGiteaAuth() {
  // Full page redirect (bukan fetch biasa) karena harus pindah domain ke Gitea
  // buat authorize.
  window.location.href = `${API_BASE_URL}/auth/gitea/authorize`;
}

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [remember, setRemember] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const submitLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await login(email, password, remember);
    } catch (loginError) {
      setError(apiErrorMessage(loginError, "Gagal masuk. Coba lagi."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Masuk ke Sprintly"
      subtitle="Masuk dengan email dan password, atau gunakan akun Gitea."
    >
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)]">
        <form onSubmit={submitLogin}>
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600 select-none">
              <Checkbox
                checked={remember}
                onCheckedChange={(value) => setRemember(value === true)}
              />
              Ingat saya (30 hari)
            </label>
            <Link
              href="/forgot-password"
              className="text-sm font-medium text-brand-700 hover:text-brand-800"
            >
              Lupa password?
            </Link>
          </div>
          {error && (
            <p role="alert" className="mb-4 text-sm text-red-600">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" loading={submitting}>
            Masuk
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <span className="h-px flex-1 bg-border" />
          atau
          <span className="h-px flex-1 bg-border" />
        </div>

        <Button
          type="button"
          variant="secondary"
          onClick={startGiteaAuth}
          className="w-full"
        >
          <GitBranch size={15} /> Masuk dengan Gitea
        </Button>

        <p className="mt-4 text-center text-[13px] leading-5 text-slate-500">
          Akun baru hanya dapat dibuat melalui Gitea. Akun Gitea tanpa password
          harus masuk menggunakan tombol Gitea.
        </p>
      </div>
      <p className="mt-5 text-center text-sm text-slate-600">
        Belum punya akun?{" "}
        <Link
          href={register.url()}
          className="font-semibold text-brand-700 hover:text-brand-800"
        >
          Daftar dengan Gitea
        </Link>
      </p>
    </AuthShell>
  );
}
