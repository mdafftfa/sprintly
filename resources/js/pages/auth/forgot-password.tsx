"use client";

import * as React from "react";
import { Link } from "@inertiajs/react";
import { MailCheck } from "lucide-react";

import api, { apiErrorMessage } from "@/lib/api";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await api.post("/auth/forgot-password", { email });
      setSent(true);
    } catch (err) {
      setError(apiErrorMessage(err, "Gagal mengirim tautan reset. Coba lagi."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Lupa Password"
      subtitle="Masukkan email akun Anda untuk menerima tautan reset password."
    >
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)]">
        {sent ? (
          <div className="text-center">
            <MailCheck className="mx-auto text-green-600" size={36} />
            <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
              Cek email Anda
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Kalau email tersebut terdaftar, tautan reset password sudah
              dikirim.
            </p>
            <Button asChild variant="secondary" className="mt-5 w-full">
              <Link href="/login">Kembali ke Login</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            {error && (
              <p role="alert" className="mb-4 text-sm text-red-600">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" loading={submitting}>
              Kirim Tautan Reset
            </Button>
            <p className="mt-4 text-center text-sm text-slate-600">
              <Link
                href="/login"
                className="font-semibold text-brand-700 hover:text-brand-800"
              >
                Kembali ke Login
              </Link>
            </p>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
