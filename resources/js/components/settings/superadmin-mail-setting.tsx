"use client";

import * as React from "react";
import { Mail, Send } from "lucide-react";
import { toast } from "sonner";

import { SectionCard } from "@/components/layout/section-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import api, { apiErrorMessage } from "@/lib/api";

type MailStatus = {
  mailer: string;
  host: string;
  port: number;
  username: string | null;
  fromAddress: string | null;
  fromName: string | null;
  configured: boolean;
};

/**
 * Panel Superadmin untuk melihat status konfigurasi SMTP dan mengirim email
 * uji (mis. setelah mengatur Gmail SMTP lewat variabel MAIL_* di .env).
 */
export function SuperAdminMailSetting() {
  const [status, setStatus] = React.useState<MailStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [email, setEmail] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);

    try {
      const { data } = await api.get<MailStatus>("/super-admin/mail/status");
      setStatus(data);
      setEmail((current) => current || data.fromAddress || "");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Status email gagal dimuat."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const sendTest = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);

    try {
      const { data } = await api.post<{ message: string }>(
        "/super-admin/mail/test",
        { email: email.trim() || null },
      );
      toast.success(data.message ?? "Email uji terkirim.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal mengirim email uji."));
    } finally {
      setSending(false);
    }
  };

  return (
    <SectionCard
      title="Email (SMTP)"
      description="Konfigurasi pengiriman email untuk verifikasi akun dan reset password."
      icon={Mail}
    >
      <div className="space-y-4 p-5">
        {loading ? (
          <p className="text-sm text-slate-500">Memuat konfigurasi email...</p>
        ) : status ? (
          <>
            <dl className="divide-y divide-border/70 border-y border-border/70 text-sm">
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-xs text-slate-500">Status</dt>
                <dd
                  className={
                    status.configured
                      ? "font-medium text-emerald-700"
                      : "font-medium text-amber-700"
                  }
                >
                  {status.configured
                    ? "Terkonfigurasi"
                    : "Belum terkonfigurasi (mailer log)"}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-xs text-slate-500">Mailer</dt>
                <dd className="font-medium text-slate-800">{status.mailer}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-xs text-slate-500">Host / Port</dt>
                <dd className="font-medium text-slate-800">
                  {status.host}:{status.port}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-xs text-slate-500">Pengirim</dt>
                <dd className="truncate font-medium text-slate-800">
                  {status.fromAddress ?? "—"}
                </dd>
              </div>
            </dl>

            <form onSubmit={sendTest} className="space-y-2">
              <Label htmlFor="mail-test-email">Email tujuan uji</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="mail-test-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nama@gmail.com"
                  className="flex-1"
                />
                <Button
                  type="submit"
                  loading={sending}
                  className="gap-1.5 sm:w-auto"
                >
                  <Send size={14} /> Kirim email uji
                </Button>
              </div>
              <p className="text-[11px] leading-5 text-slate-400">
                Untuk Gmail SMTP gunakan App Password (bukan password akun). Atur
                lewat variabel MAIL_* di .env.
              </p>
            </form>
          </>
        ) : (
          <p className="text-sm text-slate-500">
            Status email tidak tersedia.
          </p>
        )}
      </div>
    </SectionCard>
  );
}
