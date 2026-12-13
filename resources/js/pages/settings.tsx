"use client";

import * as React from "react";
import { router, usePage } from "@inertiajs/react";
import {
  CheckCircle2,
  ExternalLink,
  GitBranch,
  LogOut,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";

import {
  giteaLinkAuthorize,
  giteaLinkCallback,
} from "@/actions/App/Http/Controllers/Api/AuthController";
import {
  disconnectSuperAdminGitea,
  superAdminGiteaStatus,
} from "@/actions/App/Http/Controllers/Api/DashboardController";
import api, { apiErrorMessage, getApiRouteUrl } from "@/lib/api";
import { getSettingsPath } from "@/lib/settings-path";
import { useAuth } from "@/contexts/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { UserAvatar } from "@/components/ui/avatar";
import {
  PageContainer,
  PageHeader,
} from "@/components/layout/page-container";
import type { User } from "@/types";

const roleSettingsInfo = {
  super_admin: {
    title: "Pengaturan Superadmin",
    description: "Kelola profil pengelola dan akses pengaturan platform.",
    accessTitle: "Akses platform",
    accessDescription:
      "Role Super Admin memiliki akses penuh ke seluruh fitur Sprintly.",
    areas: ["Pengguna", "Workspace", "Board", "Integrasi"],
    tone: "superadmin",
  },
  admin: {
    title: "Pengaturan Admin",
    description: "Kelola profil dan akses untuk kebutuhan operasional workspace.",
    accessTitle: "Pengelolaan workspace",
    accessDescription:
      "Role Admin dapat mengatur workspace, board, konten, dan integrasi.",
    areas: ["Workspace", "Board", "Konten", "Gitea"],
    tone: "admin",
  },
  member: {
    title: "Pengaturan Member",
    description:
      "Atur akun dan koneksi untuk menyelesaikan pekerjaan harian.",
    accessTitle: "Area kerja",
    accessDescription:
      "Role Member berfokus pada card, dokumentasi, dan laporan.",
    areas: ["Card", "Dokumentasi", "Laporan"],
    tone: "member",
  },
} as const;

function getRoleSettingsInfo(roleName?: string | null) {
  if (roleName === "super_admin") {
    return roleSettingsInfo.super_admin;
  }

  if (roleName === "admin") {
    return roleSettingsInfo.admin;
  }

  return roleSettingsInfo.member;
}

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const [currentPath, currentQuery = ""] = usePage().url.split("?");
  const currentSearch = currentQuery ? `?${currentQuery}` : "";
  const settingsPath = getSettingsPath(user?.role?.name);
  const roleInfo = getRoleSettingsInfo(user?.role?.name);
  const [giteaRefreshKey, setGiteaRefreshKey] = React.useState(0);

  React.useEffect(() => {
    if (user && currentPath !== settingsPath) {
      router.visit(`${settingsPath}${currentSearch}`, { replace: true });
    }
  }, [currentPath, currentSearch, settingsPath, user]);

  React.useEffect(() => {
    if (currentPath !== settingsPath) {
      return;
    }

    const query = new URLSearchParams(currentSearch);
    const linkState = query.get("gitea_link_state");
    const connectionError = query.get("gitea_error");

    if (linkState) {
      query.delete("gitea_link_state");
      const remainingQuery = query.toString();
      window.history.replaceState(
        window.history.state,
        "",
        `${currentPath}${remainingQuery ? `?${remainingQuery}` : ""}`,
      );

      api
        .post<{ user: User }>(getApiRouteUrl(giteaLinkCallback.url()), {
          state: linkState,
        })
        .then(({ data }) => {
          updateUser(data.user);
          setGiteaRefreshKey((key) => key + 1);
          toast.success("Akun Gitea berhasil dihubungkan.");
        })
        .catch((error: unknown) => {
          toast.error(
            apiErrorMessage(error, "Gagal menghubungkan akun Gitea. Coba lagi."),
          );
        });

      return;
    }

    if (connectionError === "denied") {
      toast.error("Otorisasi Gitea dibatalkan.");
    } else if (connectionError === "invalid_state") {
      toast.error("Permintaan koneksi Gitea tidak valid atau kedaluwarsa. Coba lagi.");
    } else if (connectionError === "already_linked") {
      toast.error("Akun Gitea ini sudah terhubung ke pengguna Sprintly lain.");
    } else if (connectionError === "oauth_failed") {
      toast.error("Gagal menghubungkan akun Gitea. Coba lagi.");
    }

    if (connectionError) {
      query.delete("gitea_error");
      const remainingQuery = query.toString();
      window.history.replaceState(
        window.history.state,
        "",
        `${currentPath}${remainingQuery ? `?${remainingQuery}` : ""}`,
      );
    }
  }, [currentPath, currentSearch, settingsPath, updateUser]);

  const handleLogout = () => {
    logout();
    router.visit("/login", { replace: true });
  };

  if (!user || currentPath !== settingsPath) {
    return <Spinner size="lg" className="h-64" />;
  }

  return (
    <PageContainer className="py-8 sm:py-10">
      <PageHeader
        title={roleInfo.title}
        description={roleInfo.description}
      />

      <RoleSettingsPanel
        accessTitle={roleInfo.accessTitle}
        accessDescription={roleInfo.accessDescription}
        areas={roleInfo.areas}
        roleLabel={user.role?.label ?? "Member"}
        tone={roleInfo.tone}
      />

      <div className="max-w-3xl">
        {user.role?.name === "super_admin" && (
          <SuperAdminGiteaSetting refreshKey={giteaRefreshKey} />
        )}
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

            <div className="flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-slate-800">
                  Keluar dari akun
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Akhiri sesi Sprintly di perangkat ini.
                </p>
              </div>
              <Button
                type="button"
                variant="destructive"
                onClick={handleLogout}
                className="shrink-0"
              >
                <LogOut size={15} /> Keluar
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </PageContainer>
  );
}

function SuperAdminGiteaSetting({ refreshKey }: { refreshKey: number }) {
  const { updateUser } = useAuth();
  const [connected, setConnected] = React.useState(false);
  const [giteaUsername, setGiteaUsername] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [connecting, setConnecting] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);

  const loadStatus = React.useCallback(async () => {
    setLoading(true);

    try {
      const { data } = await api.get<{
        connected: boolean;
        giteaUsername: string | null;
      }>(getApiRouteUrl(superAdminGiteaStatus.url()));
      setConnected(data.connected);
      setGiteaUsername(data.giteaUsername);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Status koneksi Gitea gagal dimuat."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadStatus();
  }, [loadStatus, refreshKey]);

  const connect = async () => {
    setConnecting(true);

    try {
      const { data } = await api.post<{ url: string }>(
        getApiRouteUrl(giteaLinkAuthorize.url()),
      );
      window.location.assign(data.url);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal memulai koneksi Gitea."));
      setConnecting(false);
    }
  };

  const disconnect = async () => {
    if (!confirm("Putuskan akun Gitea bersama untuk seluruh platform?")) {
      return;
    }

    setDisconnecting(true);

    try {
      await api.delete(getApiRouteUrl(disconnectSuperAdminGitea.url()));
      const { data } = await api.get<{ user: User }>("/auth/me");
      updateUser(data.user);
      setConnected(false);
      setGiteaUsername(null);
      toast.success("Akun Gitea bersama berhasil diputuskan.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal memutuskan akun Gitea."));
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <Card className="mb-5 gap-0 overflow-hidden p-0">
      <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
            <GitBranch size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-[15px] font-semibold text-slate-900">
              Akun Gitea organisasi
            </h2>
            <p className="mt-1 max-w-lg text-[13px] leading-5 text-slate-500">
              Koneksi ini dipakai Sprintly untuk mengambil repo organisasi.
              Akses pengelolaan workspace tetap mengikuti role di Sprintly.
            </p>
            {connected && giteaUsername && (
              <p className="mt-2 text-sm font-medium text-brand-800">
                @{giteaUsername}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          {loading ? (
            <span className="text-sm text-slate-500">Memeriksa koneksi...</span>
          ) : connected ? (
            <>
              <Badge color="green">
                <CheckCircle2 size={11} /> Terhubung
              </Badge>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={disconnect}
                loading={disconnecting}
              >
                <Unlink size={13} /> Putuskan
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={connect}
              loading={connecting}
            >
              Hubungkan akun Gitea
              <ExternalLink size={13} />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function RoleSettingsPanel({
  accessTitle,
  accessDescription,
  areas,
  roleLabel,
  tone,
}: {
  accessTitle: string;
  accessDescription: string;
  areas: readonly string[];
  roleLabel: string;
  tone: "superadmin" | "admin" | "member";
}) {
  const panelClass =
    tone === "superadmin"
      ? "border-[#1a0a2e] bg-[#1a0a2e] text-white"
      : tone === "admin"
        ? "border-brand-100 bg-brand-50 text-brand-950"
        : "border-border bg-card text-slate-900";
  const descriptionClass =
    tone === "superadmin" ? "text-white/75" : "text-slate-600";
  const tagClass =
    tone === "superadmin"
      ? "border-white/15 bg-white/10 text-white"
      : tone === "admin"
        ? "border-brand-200 bg-white/70 text-brand-900"
        : "border-border bg-paper text-slate-600";

  return (
    <section
      aria-label={accessTitle}
      className={`mb-6 rounded-2xl border p-5 sm:p-6 ${panelClass}`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-semibold">{accessTitle}</h2>
            <Badge color={tone === "superadmin" ? "slate" : tone === "admin" ? "green" : "blue"}>
              {roleLabel}
            </Badge>
          </div>
          <p className={`mt-2 max-w-2xl text-sm leading-6 ${descriptionClass}`}>
            {accessDescription}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          {areas.map((area) => (
            <span
              key={area}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${tagClass}`}
            >
              {area}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
