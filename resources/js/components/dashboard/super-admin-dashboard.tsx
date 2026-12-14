"use client";

import * as React from "react";
import {
  Database,
  FolderKanban,
  LayoutGrid,
  ShieldCheck,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { SectionCard } from "@/components/layout/section-card";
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

const numberFormat = new Intl.NumberFormat("id-ID");

export function SuperAdminDashboard() {
  const [overview, setOverview] = React.useState<SuperAdminOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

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

          <SectionCard
            id="users"
            className="scroll-mt-6 lg:col-span-2"
            title="Pengguna berdasarkan role"
            description="Jumlah pengguna beserta nama dan email pada tiap role."
            icon={Users}
          >
            <div className="p-4 sm:p-5">
              <div className="overflow-hidden rounded-xl border border-border">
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
                            <td className="break-words border-b border-border px-3 py-3.5 font-medium text-slate-800 transition-colors hover:bg-slate-50 sm:px-4">
                              {member.name}
                            </td>
                            <td className="break-all border-b border-border px-3 py-3.5 text-slate-600 transition-colors hover:bg-slate-50 sm:px-4">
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
            </div>
          </SectionCard>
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
