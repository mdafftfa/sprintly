"use client";

import * as React from "react";
import { router, usePage } from "@inertiajs/react";
import {
  CheckCircle2,
  ExternalLink,
  GitBranch,
  LogOut,
  ShieldCheck,
  Unlink,
  UserRound,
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
import { SuperAdminGiteaOrganizations } from "@/components/settings/superadmin-gitea-organizations";
import { SuperAdminMailSetting } from "@/components/settings/superadmin-mail-setting";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { getSettingsPath } from "@/lib/settings-path";
import { useAuth } from "@/contexts/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { UserAvatar } from "@/components/ui/avatar";
import {
  PageContainer,
  PageHeader,
} from "@/components/layout/page-container";
import { SectionCard } from "@/components/layout/section-card";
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

      <div className="space-y-5">
        <RoleSettingsPanel
          accessTitle={roleInfo.accessTitle}
          accessDescription={roleInfo.accessDescription}
          areas={roleInfo.areas}
          roleLabel={user.role?.label ?? "Member"}
        />

        {user.role?.name === "super_admin" && (
          <>
            <SuperAdminGiteaSetting refreshKey={giteaRefreshKey} />
            <SuperAdminGiteaOrganizations refreshKey={giteaRefreshKey} />
            <SuperAdminMailSetting />
          </>
        )}

        <SectionCard
          title="Profil"
          description="Foto profil mengikuti akun Gitea."
          icon={UserRound}
        >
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
              Nama dan email dikelola lewat akun Gitea, bukan dari halaman ini.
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
        </SectionCard>
      </div>
    </PageContainer>
  );
}

function SuperAdminGiteaSetting({ refreshKey }: { refreshKey: number }) {
  const { updateUser } = useAuth();
  const confirm = useConfirm();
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
    if (
      !(await confirm({
        title: "Putuskan akun Gitea bersama?",
        description:
          "Akun Gitea bersama akan diputuskan untuk seluruh platform. Integrasi Gitea berhenti sampai akun dihubungkan lagi.",
        confirmLabel: "Putuskan akun",
      }))
    ) {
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
    <SectionCard
      title="Akun Gitea organisasi"
      description="Koneksi ini dipakai Sprintly untuk mengambil repo organisasi. Akses pengelolaan workspace tetap mengikuti role di Sprintly."
      icon={GitBranch}
      action={
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          {loading ? (
            <span className="text-sm text-slate-500">Memeriksa koneksi...</span>
          ) : connected ? (
            <>
              {giteaUsername ? (
                <span className="font-mono text-xs text-brand-800">
                  @{giteaUsername}
                </span>
              ) : null}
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
      }
    />
  );
}

function RoleSettingsPanel({
  accessTitle,
  accessDescription,
  areas,
  roleLabel,
}: {
  accessTitle: string;
  accessDescription: string;
  areas: readonly string[];
  roleLabel: string;
}) {
  return (
    <SectionCard
      title={accessTitle}
      description={accessDescription}
      icon={ShieldCheck}
      action={<Badge color="purple">{roleLabel}</Badge>}
    >
      <div className="flex flex-wrap gap-2 p-4 sm:p-5">
        {areas.map((area) => (
          <span
            key={area}
            className="rounded-full border border-brand-100 bg-brand-50/70 px-3 py-1 text-xs font-medium text-brand-800"
          >
            {area}
          </span>
        ))}
      </div>
    </SectionCard>
  );
}
