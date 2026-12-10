"use client";

import * as React from "react";
import { CheckCircle2, Save, Unlink } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { joinCounts } from "@/lib/join-counts";
import { useAuth } from "@/contexts/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { UserAvatar } from "@/components/ui/avatar";
import {
  PageContainer,
  PageHeader,
} from "@/components/layout/page-container";
import type { User } from "@/types";

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const [pat, setPat] = React.useState("");
  const [username, setUsername] = React.useState(user?.giteaUsername || "");
  const [saving, setSaving] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);

  // `hasPat` = PAT tersimpan; `hasGiteaAccess` = API Gitea bisa dipakai.
  const hasPat = !!user?.hasGiteaPat;
  const hasGiteaAccess = !!user?.hasGiteaAccess;
  const isConnected = hasGiteaAccess;

  // Berapa banyak tautan yang bergantung pada akun Gitea ini — dipakai buat
  // peringatan sebelum diputuskan. Diambil hanya kalau akunnya aktif.
  const [giteaImpact, setGiteaImpact] = React.useState<{
    linkedIssues: number;
    linkedChecklistItems: number;
    workspacesWithRepo: number;
  } | null>(null);

  React.useEffect(() => {
    if (!hasGiteaAccess) {
      setGiteaImpact(null);
      return;
    }
    let active = true;
    api
      .get<{
        impact: {
          linkedIssues: number;
          linkedChecklistItems: number;
          workspacesWithRepo: number;
        };
      }>("/auth/gitea/impact")
      .then(({ data }) => {
        if (active) setGiteaImpact(data.impact);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hasGiteaAccess]);

  const saveGitea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pat) {
      toast.error("PAT diperlukan");
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.patch<{ user: User }>("/auth/gitea", {
        pat,
        username,
      });
      updateUser(data.user);
      toast.success("Gitea terhubung!");
      setPat("");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal menyimpan"));
    } finally {
      setSaving(false);
    }
  };

  const disconnectGitea = async () => {
    const links = giteaImpact
      ? joinCounts([
          ["tautan issue di card", giteaImpact.linkedIssues],
          ["item checklist kolom", giteaImpact.linkedChecklistItems],
        ])
      : null;

    const description = [
      links
        ? `Akun ini dipakai oleh ${links} di ${giteaImpact?.workspacesWithRepo} workspace. Tautan yang sudah ada tidak akan hilang.`
        : "Tautan issue yang sudah ada tidak akan hilang.",
      "Fitur Gitea (import issue, tautkan issue, daftar repo) tidak bisa dipakai sampai kamu menghubungkannya lagi.",
    ].join(" ");

    if (!confirm(`Putuskan koneksi Gitea? ${description}`)) return;
    setDisconnecting(true);
    try {
      const { data } = await api.delete<{ user: User }>("/auth/gitea");
      updateUser(data.user);
      toast.success("Gitea terputus");
    } catch {
      toast.error("Gagal memutuskan koneksi");
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <PageContainer className="py-8 sm:py-10">
      <PageHeader
        title="Settings"
        description="Atur profil dan integrasi Gitea yang dipakai di card dan wiki."
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-start">
        <Card className="gap-0 overflow-hidden p-0">
          <div className="border-b border-border/70 px-5 py-4">
            <h2 className="font-display text-[15px] font-semibold text-slate-900">
              Profil
            </h2>
            <p className="mt-1 text-[13px] text-slate-500">
              Foto profil mengikuti akun Gitea.
            </p>
          </div>

          <div className="space-y-5 p-5">
            <div className="flex items-center gap-4">
              <UserAvatar name={user?.name} src={user?.avatarUrl} size="xl" />
              <p className="text-sm leading-5 text-slate-500">
                Foto profil dikelola dari akun Gitea dan tidak dapat diubah di
                Sprintly.
              </p>
            </div>

            <dl className="divide-y divide-border/70 border-y border-border/70">
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-xs text-slate-500">Nama</dt>
                <dd className="truncate text-sm font-medium text-slate-800">
                  {user?.name || "—"}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-xs text-slate-500">Email</dt>
                <dd className="truncate text-sm font-medium text-slate-800">
                  {user?.email || "—"}
                </dd>
              </div>
            </dl>

            <p className="text-xs leading-5 text-slate-400">
              Nama dan email dikelola lewat akun AGSATU, bukan dari halaman ini.
            </p>
          </div>
        </Card>

        <Card className="gap-0 overflow-hidden p-0">
          <div className="flex items-start justify-between gap-4 border-b border-border/70 px-5 py-4">
            <div>
              <h2 className="font-display text-[15px] font-semibold text-slate-900">
                Integrasi Gitea
              </h2>
              <p className="mt-1 text-[13px] text-slate-500">
                Issue, repo, dan commit bisa dipakai di board.
              </p>
            </div>
            {isConnected ? (
              <Badge color="green" className="shrink-0">
                <CheckCircle2 size={11} /> Terhubung
              </Badge>
            ) : (
              <Badge color="slate" className="shrink-0">
                Terputus
              </Badge>
            )}
          </div>

          <div className="p-5">
            {isConnected && (
              <div className="mb-5 rounded-lg border border-brand-100 bg-brand-50/70 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-brand-900">
                      {user?.giteaUsername}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-brand-700/70">
                      https://gitea.agsatu.net/{user?.giteaUsername}
                    </p>
                    {giteaImpact &&
                      (giteaImpact.linkedIssues > 0 ||
                        giteaImpact.linkedChecklistItems > 0) && (
                        <p className="mt-2 text-xs leading-5 text-brand-800/80">
                          Dipakai oleh {giteaImpact.linkedIssues} tautan issue di
                          card dan {giteaImpact.linkedChecklistItems} item
                          checklist kolom.
                        </p>
                      )}
                  </div>
                  {hasPat ? (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={disconnectGitea}
                      loading={disconnecting}
                    >
                      <Unlink size={13} /> Putuskan
                    </Button>
                  ) : (
                    <p className="text-xs text-brand-700">
                      Akses lewat login Gitea (token dikelola otomatis)
                    </p>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={saveGitea}>
              <TextField
                label="Gitea Personal Access Token"
                type="password"
                value={pat}
                onChange={(e) => setPat(e.target.value)}
                placeholder={
                  isConnected
                    ? "Isi untuk mengganti PAT..."
                    : "gpat_xxxxxxxxxxxx"
                }
                help="Buat PAT di https://gitea.agsatu.net/user/settings/applications"
              />
              <TextField
                label="Username Gitea (opsional)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="username-gitea"
              />
              <Button type="submit" loading={saving}>
                <Save size={15} />
                {isConnected ? "Perbarui PAT" : "Hubungkan Gitea"}
              </Button>
            </form>

            <div className="mt-5 border-t border-border/70 pt-4">
              <p className="text-xs leading-5 text-slate-500">
                <strong className="font-medium text-slate-700">
                  Catatan keamanan:
                </strong>{" "}
                PAT dienkripsi dengan AES-256-GCM sebelum disimpan. Kami tidak
                pernah menampilkan PAT dalam bentuk plain text.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </PageContainer>
  );
}
