"use client";

import * as React from "react";
import { Link, usePage } from "@inertiajs/react";
import { CheckCircle2, KeyRound } from "lucide-react";

import api, { apiErrorMessage } from "@/lib/api";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

export default function ResetPasswordPage() {
  const { token = "" } = usePage<{ token?: string }>().props;

  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }

    if (password !== confirm) {
      setError("Konfirmasi password tidak sama.");
      return;
    }

    setSubmitting(true);

    try {
      await api.post("/auth/reset-password", { token, password });
      setDone(true);
    } catch (err) {
      setError(apiErrorMessage(err, "Reset password gagal. Coba lagi."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset Password"
      subtitle="Buat password baru untuk akun Anda."
    >
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)]">
        {done ? (
          <div className="text-center">
            <CheckCircle2 className="mx-auto text-green-600" size={36} />
            <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
              Password berhasil diubah
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Silakan masuk dengan password baru Anda.
            </p>
            <Button asChild className="mt-5 w-full">
              <Link href="/login">Masuk</Link>
            </Button>
          </div>
        ) : token === "" ? (
          <div className="text-center">
            <KeyRound className="mx-auto text-slate-400" size={36} />
            <p className="mt-3 text-sm text-slate-500">
              Tautan reset tidak lengkap. Minta tautan reset password baru.
            </p>
            <Button asChild variant="secondary" className="mt-5 w-full">
              <Link href="/login">Kembali ke Login</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <TextField
              label="Password baru"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <TextField
              label="Ulangi password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              required
            />
            {error && (
              <p role="alert" className="mb-4 text-sm text-red-600">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" loading={submitting}>
              Simpan Password Baru
            </Button>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
