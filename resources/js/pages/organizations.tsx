"use client";

import * as React from "react";
import { Link } from "@inertiajs/react";
import { Building2, Users } from "lucide-react";

import api, { apiErrorMessage } from "@/lib/api";
import { EmptyState } from "@/components/layout/empty-state";
import {
  PageContainer,
  PageHeader,
} from "@/components/layout/page-container";
import { SectionCard } from "@/components/layout/section-card";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/spinner";

type OrganizationMember = {
  id: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
};

type OrganizationRow = {
  name: string;
  repoCount: number;
  members: OrganizationMember[];
};

const numberFormat = new Intl.NumberFormat("id-ID");

export default function OrganizationsPage() {
  const [organizations, setOrganizations] = React.useState<OrganizationRow[]>(
    [],
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadOrganizations = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<{ organizations: OrganizationRow[] }>(
        "/organizations",
      );
      setOrganizations(data.organizations ?? []);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "Organisasi gagal dimuat."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadOrganizations();
  }, [loadOrganizations]);

  if (loading) return <Spinner size="lg" className="h-64" />;

  return (
    <PageContainer className="py-8 sm:py-10">
      <PageHeader
        title="Organisasi"
        description="Daftar organisasi Gitea, jumlah repo, dan anggota di dalamnya."
      />

      {error ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>
          <Button onClick={() => void loadOrganizations()}>Coba lagi</Button>
        </div>
      ) : organizations.length === 0 ? (
        <SectionCard title="Organisasi" icon={Building2}>
          <EmptyState
            icon={Building2}
            title="Belum ada organisasi"
            description="Organisasi muncul dari workspace yang terhubung ke repo Gitea."
          />
        </SectionCard>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {organizations.map((organization) => (
            <SectionCard
              key={organization.name}
              title={
                organization.name !== "Tanpa organisasi" ? (
                  <Link
                    href={`/organizations/${encodeURIComponent(organization.name)}`}
                    className="transition-colors hover:text-brand-700 hover:underline"
                    title={`Lihat profil organisasi ${organization.name}`}
                  >
                    {organization.name}
                  </Link>
                ) : (
                  organization.name
                )
              }
              icon={Building2}
              count={organization.members.length}
              action={
                <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 ring-1 ring-brand-100">
                  {numberFormat.format(organization.repoCount)} repo
                </span>
              }
            >
              <div className="p-4 sm:p-5">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Users size={13} /> Anggota
                </p>
                {organization.members.length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada anggota</p>
                ) : (
                  <ul className="space-y-1.5">
                    {organization.members.map((member) => (
                      <li key={member.id}>
                        <Link
                          href={`/profile/${member.id}`}
                          className="flex items-center gap-3 rounded-xl border border-border bg-white px-3 py-2.5 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                          title={`Lihat profil ${member.name}`}
                        >
                          <UserAvatar
                            name={member.name}
                            src={member.avatarUrl}
                            size="md"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-slate-800">
                              {member.name}
                            </span>
                            <span className="block truncate text-xs text-slate-500">
                              {member.email || "-"}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </SectionCard>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
