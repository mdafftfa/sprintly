"use client";

import * as React from "react";
import {
  GitBranch,
  Database,
  FolderKanban,
  LayoutGrid,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";

import { toast } from "sonner";

import { Checkbox } from "@/components/ui/checkbox";
import {
  superAdminGitea,
  updateSuperAdminGitea,
} from "@/actions/App/Http/Controllers/Api/DashboardController";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { useAuth } from "@/contexts/auth-context";
import { getApiRouteUrl, apiErrorMessage } from "@/lib/api";
import { superAdmin as superAdminDashboardRoute } from "@/routes/dashboard";
import api from "@/lib/api";

type SuperAdminOverview = {
  overview: {
    totalUsers: number;
    totalWorkspaces: number;
    activeBoards: number;
    activeCards: number;
  };
  roles: Array<{
    name: string;
    label: string;
    users: number;
    members: Array<{
      id: string;
      name: string;
      email: string;
    }>;
  }>;
};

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

export function SuperAdminDashboard() {
  const { loading: authLoading } = useAuth();
  const [overview, setOverview] = React.useState<SuperAdminOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [giteaDashboard, setGiteaDashboard] =
    React.useState<SuperAdminGiteaDashboard | null>(null);
  const [selectedOrganizations, setSelectedOrganizations] = React.useState<
    string[]
  >([]);
  const [giteaLoading, setGiteaLoading] = React.useState(true);
  const [giteaSaving, setGiteaSaving] = React.useState(false);
  const [giteaError, setGiteaError] = React.useState<string | null>(null);
  const [syncing, setSyncing] = React.useState(false);

  const loadOverview = React.useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get<SuperAdminOverview>(
        getApiRouteUrl(superAdminDashboardRoute.url()),
      );
      setOverview(data);
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, "Ringkasan platform gagal dimuat."),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const loadGiteaDashboard = React.useCallback(async () => {
    setGiteaLoading(true);
    setGiteaError(null);

    try {
      const { data } = await api.get<SuperAdminGiteaDashboard>(
        getApiRouteUrl(superAdminGitea.url()),
      );
      setGiteaDashboard(data);
      setSelectedOrganizations(
        data.selectedOrganizations ??
          (data.organization ? [data.organization] : []),
      );
    } catch (requestError) {
      setGiteaError(
        apiErrorMessage(
          requestError,
          "Organisasi Gitea gagal dimuat. Coba lagi.",
        ),
      );
    } finally {
      setGiteaLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!authLoading) {
      void loadGiteaDashboard();
    }
  }, [authLoading, loadGiteaDashboard]);

  const syncReposToWorkspaces = React.useCallback(
    async (options?: { silent?: boolean }) => {
      try {
        const { data } = await api.post<{
          sync: {
            created: number;
            existing: number;
            updated: number;
            total: number;
          };
        }>("/workspaces/sync-gitea");

        if (!options?.silent) {
          const { created, updated } = data.sync;
          toast.success(
            created > 0 || updated > 0
              ? `${created} workspace dibuat, ${updated} diperbarui dari repo Gitea`
              : "Semua workspace sudah sinkron dengan repo Gitea",
          );
        }

        if (data.sync.created > 0 || data.sync.updated > 0) {
          await loadOverview();
        }

        return data.sync;
      } catch (requestError) {
        if (!options?.silent) {
          toast.error(
            apiErrorMessage(requestError, "Gagal menyinkronkan repo Gitea"),
          );
        }

        return null;
      }
    },
    [loadOverview],
  );

  // Repo Gitea otomatis disinkronkan menjadi workspace setiap kali dashboard
  // dibuka (idempoten, tidak membuat duplikat).
  React.useEffect(() => {
    if (!giteaDashboard?.connected) return;
    if (giteaDashboard.selectedOrganizations.length === 0) return;

    void syncReposToWorkspaces({ silent: true });
  }, [giteaDashboard, syncReposToWorkspaces]);

  const handleSyncRepos = async () => {
    setSyncing(true);
    await syncReposToWorkspaces();
    setSyncing(false);
  };

  const saveGiteaOrganization = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (selectedOrganizations.length === 0) {
      setGiteaError("Pilih minimal satu organisasi.");
      return;
    }

    setGiteaSaving(true);
    setGiteaError(null);

    try {
      await api.put(getApiRouteUrl(updateSuperAdminGitea.url()), {
        organizations: selectedOrganizations,
      });
      await loadGiteaDashboard();
    } catch (requestError) {
      setGiteaError(
        apiErrorMessage(
          requestError,
          "Organisasi Gitea gagal disimpan. Coba lagi.",
        ),
      );
    } finally {
      setGiteaSaving(false);
    }
  };

  return (
    <PageContainer id="platform-overview" className="scroll-mt-6 py-8 sm:py-10">
      <PageHeader
        title="Kontrol platform"
        description="Ringkasan seluruh akun dan ruang kerja Sprintly."
      />

      {error ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>
          <Button onClick={() => void loadOverview()}>Coba lagi</Button>
        </div>
      ) : loading && !overview ? (
        <div
          aria-label="Memuat ringkasan platform"
          className="grid animate-pulse gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]"
        >
          <div className="h-56 rounded-2xl bg-brand-100" />
          <div className="h-56 rounded-2xl bg-slate-100" />
        </div>
      ) : overview ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]">
          <section className="relative overflow-hidden rounded-2xl bg-brand-900 p-6 text-white sm:p-8">
            <div className="flex items-start justify-between gap-6">
              <div>
                <p className="text-sm text-white/75">Pengguna terdaftar</p>
                <p className="mt-4 font-display text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl">
                  {numberFormat.format(overview.overview.totalUsers)}
                </p>
              </div>
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/10">
                <ShieldCheck size={23} aria-hidden="true" />
              </span>
            </div>
            <p className="mt-8 max-w-sm text-sm leading-6 text-white/75">
              Akun yang terdaftar di seluruh ruang kerja platform.
            </p>
          </section>

          <section
            aria-label="Statistik platform"
            className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card"
          >
            <PlatformMetric
              icon={FolderKanban}
              label="Workspace"
              value={overview.overview.totalWorkspaces}
            />
            <PlatformMetric
              icon={LayoutGrid}
              label="Board aktif"
              value={overview.overview.activeBoards}
            />
            <PlatformMetric
              icon={Database}
              label="Card aktif"
              value={overview.overview.activeCards}
            />
          </section>

          <section
            id="users"
            className="scroll-mt-6 rounded-2xl border border-border bg-card p-5 sm:p-6 lg:col-span-2"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-lg bg-brand-50 text-brand-700">
                <Users size={17} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Pengguna berdasarkan role
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Jumlah pengguna beserta nama dan email pada tiap role.
                </p>
              </div>
            </div>
            <div className="mt-5 overflow-hidden rounded-xl border border-border">
              <div className="overflow-x-auto">
                <table
                  aria-label="Daftar pengguna berdasarkan role"
                  className="w-full min-w-[36rem] table-fixed border-collapse text-left"
                >
                  <thead className="bg-brand-50/60">
                    <tr className="text-xs font-semibold text-slate-600">
                      <th
                        scope="col"
                        className="w-[26%] border-b border-border px-3 py-3.5 sm:px-4"
                      >
                        Role
                      </th>
                      <th
                        scope="col"
                        className="w-[29%] border-b border-border px-3 py-3.5 sm:px-4"
                      >
                        Nama
                      </th>
                      <th
                        scope="col"
                        className="w-[45%] border-b border-border px-3 py-3.5 sm:px-4"
                      >
                        Email
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.roles.map((role) =>
                      role.members.length > 0 ? (
                        role.members.map((member, index) => (
                          <tr key={member.id} className="text-sm">
                            {index === 0 && (
                              <th
                                scope="rowgroup"
                                rowSpan={role.members.length}
                                className="border-b border-r border-border bg-brand-50/40 px-3 py-3.5 text-left align-middle font-medium text-brand-800 sm:px-4"
                              >
                                <span className="block">{role.label}</span>
                                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
                                  <span className="tabular-nums text-brand-700">
                                    {numberFormat.format(role.users)}
                                  </span>
                                  pengguna
                                </span>
                              </th>
                            )}
                            <td
                              className="break-words border-b border-border px-3 py-3.5 font-medium text-slate-800 transition-colors hover:bg-slate-50 sm:px-4"
                            >
                              {member.name}
                            </td>
                            <td
                              className="break-all border-b border-border px-3 py-3.5 text-slate-600 transition-colors hover:bg-slate-50 sm:px-4"
                            >
                              {member.email}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr key={role.name} className="text-sm">
                          <th
                            scope="row"
                            className="border-b border-r border-border bg-brand-50/40 px-3 py-3.5 text-left font-medium text-brand-800 sm:px-4"
                          >
                            <span className="block">{role.label}</span>
                            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
                              <span className="tabular-nums text-brand-700">
                                {numberFormat.format(role.users)}
                              </span>
                              pengguna
                            </span>
                          </th>
                          <td
                            colSpan={2}
                            className="border-b border-border px-3 py-3.5 text-slate-500 sm:px-4"
                          >
                            Belum ada pengguna dengan role ini.
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section
            id="gitea-organization"
            className="scroll-mt-6 rounded-2xl border border-border bg-card p-5 sm:p-6 lg:col-span-2"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-lg bg-brand-50 text-brand-700">
                <GitBranch size={17} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Organisasi Gitea
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Pilih satu atau beberapa organisasi untuk menyertakan repo-nya.
                </p>
              </div>
            </div>

            {authLoading || giteaLoading ? (
              <div
                aria-label="Memuat organisasi Gitea"
                className="mt-5 h-24 animate-pulse rounded-xl bg-slate-100"
              />
            ) : !giteaDashboard?.connected ? (
              <p className="mt-5 rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-4 text-sm leading-6 text-brand-900">
                Hubungkan akun Gitea organisasi melalui Pengaturan Superadmin
                agar daftar organisasi dan repo dapat dimuat.
              </p>
            ) : giteaError ? (
              <div
                role="alert"
                className="mt-5 flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
              >
                <p>{giteaError}</p>
                <Button
                  type="button"
                  onClick={() => void loadGiteaDashboard()}
                >
                  Coba lagi
                </Button>
              </div>
            ) : giteaDashboard ? (
              <>
                {giteaDashboard.organizations.length > 0 ? (
                  <form
                    onSubmit={saveGiteaOrganization}
                    className="mt-5 grid gap-4"
                  >
                    <fieldset
                      disabled={giteaSaving}
                      className="grid gap-2"
                    >
                      <legend className="mb-2 text-sm font-medium text-slate-700">
                        Organisasi yang diikuti
                      </legend>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {giteaDashboard.organizations.map((organization) => {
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
                                          (login) =>
                                            login !== organization.login,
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
                          giteaSaving ||
                          selectedOrganizations.length === 0 ||
                          JSON.stringify([...selectedOrganizations].sort()) ===
                            JSON.stringify(
                              [...giteaDashboard.selectedOrganizations].sort(),
                            )
                        }
                      >
                        {giteaSaving
                          ? "Menyimpan..."
                          : "Simpan organisasi"}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <p className="mt-5 rounded-xl border border-border bg-slate-50 px-4 py-4 text-sm text-slate-600">
                    Akun Gitea superadmin belum memiliki akses ke organisasi
                    mana pun.
                  </p>
                )}

                {giteaDashboard.selectedOrganizations.length > 0 ? (
                  <div className="mt-6">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h3 className="font-display text-base font-semibold text-slate-900">
                          Repository organisasi terpilih
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                          Repo dari seluruh organisasi yang dipilih. Setiap repo
                          otomatis menjadi workspace; nama & deskripsi mengikuti
                          repo Gitea.
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-medium tabular-nums text-brand-700">
                          {numberFormat.format(
                            giteaDashboard.repositories.length,
                          )}{" "}
                          repo
                        </span>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleSyncRepos}
                          loading={syncing}
                          title="Buat/sinkronkan workspace dari repo Gitea"
                          className="gap-1 border-green-200 bg-green-50 text-green-800 hover:bg-green-100"
                        >
                          <RefreshCw size={14} /> Sinkronkan
                        </Button>
                      </div>
                    </div>

                    {giteaDashboard.repositories.length > 0 ? (
                      <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
                        {giteaDashboard.repositories.map((repository) => (
                          <li
                            key={repository.fullName}
                            className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-brand-50/40 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="break-all text-sm font-semibold text-slate-900">
                                {repository.fullName}
                              </p>
                              <p className="mt-1 break-words text-sm text-slate-500">
                                {repository.description ||
                                  "Tidak ada deskripsi."}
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
          </section>
        </div>
      ) : null}
    </PageContainer>
  );
}

function PlatformMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <span className="flex items-center gap-3 text-sm text-slate-600">
        <Icon size={16} className="text-brand-600" aria-hidden="true" />
        {label}
      </span>
      <span className="font-display text-xl font-semibold tabular-nums text-slate-900">
        {numberFormat.format(value)}
      </span>
    </div>
  );
}
