"use client";

import * as React from "react";
import { GitBranch, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import {
  superAdminGitea,
  updateSuperAdminGitea,
} from "@/actions/App/Http/Controllers/Api/DashboardController";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SectionCard } from "@/components/layout/section-card";
import api, { apiErrorMessage, getApiRouteUrl } from "@/lib/api";

type SuperAdminGiteaDashboard = {
  connected: boolean;
  giteaUsername: string | null;
  organization: string | null;
  selectedOrganizations: string[];
  organizations: Array<{
    login: string;
    name: string;
  }>;
  repositories: Array<{
    fullName: string;
    name: string;
    private: boolean;
    description: string | null;
    url: string | null;
  }>;
};

const numberFormat = new Intl.NumberFormat("id-ID");

/**
 * Memilih organisasi Gitea yang repo-nya disinkronkan menjadi workspace,
 * sekaligus daftar repo dan tombol sinkron manual.
 */
export function SuperAdminGiteaOrganizations({
  refreshKey = 0,
}: {
  refreshKey?: number;
}) {
  const [dashboard, setDashboard] =
    React.useState<SuperAdminGiteaDashboard | null>(null);
  const [selectedOrganizations, setSelectedOrganizations] = React.useState<
    string[]
  >([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get<SuperAdminGiteaDashboard>(
        getApiRouteUrl(superAdminGitea.url()),
      );
      setDashboard(data);
      setSelectedOrganizations(
        data.selectedOrganizations ??
          (data.organization ? [data.organization] : []),
      );
    } catch (requestError) {
      setError(
        apiErrorMessage(
          requestError,
          "Organisasi Gitea gagal dimuat. Coba lagi.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load, refreshKey]);

  // Repo dari organisasi terpilih otomatis disinkronkan menjadi workspace
  // setiap halaman dibuka (idempoten, tidak membuat duplikat).
  React.useEffect(() => {
    if (!dashboard?.connected) return;
    if (dashboard.selectedOrganizations.length === 0) return;

    api.post("/workspaces/sync-gitea").catch(() => undefined);
  }, [dashboard]);

  const saveOrganizations = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (selectedOrganizations.length === 0) {
      setError("Pilih minimal satu organisasi.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await api.put(getApiRouteUrl(updateSuperAdminGitea.url()), {
        organizations: selectedOrganizations,
      });
      await load();
    } catch (requestError) {
      setError(
        apiErrorMessage(
          requestError,
          "Organisasi Gitea gagal disimpan. Coba lagi.",
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const syncRepos = async () => {
    setSyncing(true);

    try {
      const { data } = await api.post<{
        sync: {
          created: number;
          existing: number;
          updated: number;
          deleted: number;
          total: number;
        };
      }>("/workspaces/sync-gitea");

      const { created, updated, deleted } = data.sync;
      const parts: string[] = [];
      if (created > 0) parts.push(`${created} workspace dibuat`);
      if (updated > 0) parts.push(`${updated} diperbarui`);
      if (deleted > 0) parts.push(`${deleted} dihapus`);

      toast.success(
        parts.length > 0
          ? `${parts.join(", ")} dari repo Gitea`
          : "Semua workspace sudah sinkron dengan repo Gitea",
      );

      if (created > 0 || updated > 0 || deleted > 0) {
        await load();
      }
    } catch (requestError) {
      toast.error(
        apiErrorMessage(requestError, "Gagal menyinkronkan repo Gitea"),
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <SectionCard
      title="Organisasi & repository Gitea"
      description="Pilih organisasi yang repo-nya disinkronkan menjadi workspace. Nama dan deskripsi workspace mengikuti repo Gitea."
      icon={GitBranch}
    >
      <div className="p-5">
        {loading ? (
          <div
            aria-label="Memuat organisasi Gitea"
            className="h-24 animate-pulse rounded-xl bg-slate-100"
          />
        ) : !dashboard?.connected ? (
          <p className="rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-4 text-sm leading-6 text-brand-900">
            Hubungkan akun Gitea organisasi lewat kartu Akun Gitea organisasi di
            atas agar daftar organisasi dan repo dapat dimuat.
          </p>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
          >
            <p>{error}</p>
            <Button type="button" onClick={() => void load()}>
              Coba lagi
            </Button>
          </div>
        ) : dashboard ? (
          <>
            {dashboard.organizations.length > 0 ? (
              <form onSubmit={saveOrganizations} className="grid gap-4">
                <fieldset disabled={saving} className="grid gap-2">
                  <legend className="mb-2 text-sm font-medium text-slate-700">
                    Organisasi yang diikuti
                  </legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {dashboard.organizations.map((organization) => {
                      const checked = selectedOrganizations.includes(
                        organization.login,
                      );

                      return (
                        <label
                          key={organization.login}
                          className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-white px-3.5 py-3 transition-colors hover:border-brand-300 hover:bg-brand-50/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(isChecked) =>
                              setSelectedOrganizations((current) =>
                                isChecked
                                  ? [...current, organization.login]
                                  : current.filter(
                                      (login) => login !== organization.login,
                                    ),
                              )
                            }
                            aria-label={`Sertakan organisasi ${organization.name}`}
                            className="mt-0.5"
                          />
                          <span className="grid min-w-0">
                            <span className="truncate text-sm font-medium text-slate-800">
                              {organization.name}
                            </span>
                            <span className="text-xs text-slate-500">
                              @{organization.login}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-500">
                    {selectedOrganizations.length} organisasi dipilih
                  </p>
                  <Button
                    type="submit"
                    variant="success"
                    disabled={
                      saving ||
                      selectedOrganizations.length === 0 ||
                      JSON.stringify([...selectedOrganizations].sort()) ===
                        JSON.stringify(
                          [...dashboard.selectedOrganizations].sort(),
                        )
                    }
                  >
                    {saving ? "Menyimpan..." : "Simpan organisasi"}
                  </Button>
                </div>
              </form>
            ) : (
              <p className="rounded-xl border border-border bg-slate-50 px-4 py-4 text-sm text-slate-600">
                Akun Gitea superadmin belum memiliki akses ke organisasi mana
                pun.
              </p>
            )}

            {dashboard.selectedOrganizations.length > 0 ? (
              <div className="mt-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Repository organisasi terpilih
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Setiap repo otomatis menjadi workspace.
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-medium tabular-nums text-brand-700">
                      {numberFormat.format(dashboard.repositories.length)} repo
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={syncRepos}
                      loading={syncing}
                      title="Buat/sinkronkan workspace dari repo Gitea"
                      className="gap-1 border-green-200 bg-green-50 text-green-800 hover:bg-green-100"
                    >
                      <RefreshCw size={14} /> Sinkronkan
                    </Button>
                  </div>
                </div>

                {dashboard.repositories.length > 0 ? (
                  <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
                    {dashboard.repositories.map((repository) => (
                      <li
                        key={repository.fullName}
                        className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-brand-50/40 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="break-all text-sm font-semibold text-slate-900">
                            {repository.fullName}
                          </p>
                          <p className="mt-1 break-words text-sm text-slate-500">
                            {repository.description || "Tidak ada deskripsi."}
                          </p>
                        </div>
                        <span
                          className={`w-fit shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                            repository.private
                              ? "bg-amber-50 text-amber-800"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {repository.private ? "Privat" : "Publik"}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-slate-500">
                    Organisasi yang dipilih belum memiliki repo.
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-5 rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-slate-500">
                Pilih dan simpan organisasi untuk menampilkan daftar repo.
              </p>
            )}
          </>
        ) : null}
      </div>
    </SectionCard>
  );
}
