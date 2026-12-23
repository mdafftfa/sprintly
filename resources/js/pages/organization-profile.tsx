"use client";

import * as React from "react";
import { Link, usePage } from "@inertiajs/react";
import {
  BookOpen,
  Building2,
  ChevronRight,
  ExternalLink,
  FolderKanban,
  GitBranch,
  LayoutGrid,
  ListChecks,
  Users,
} from "lucide-react";

import api, { apiErrorMessage } from "@/lib/api";
import { BackLink } from "@/components/layout/back-link";
import { EmptyState } from "@/components/layout/empty-state";
import { Metric, MetricGrid } from "@/components/layout/metric";
import {
  PageContainer,
  PageHeader,
} from "@/components/layout/page-container";
import { SectionCard } from "@/components/layout/section-card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { UserAvatar } from "@/components/ui/avatar";

type OrganizationMemberRow = {
  id: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
};

type OrganizationRepoRow = {
  id: string;
  name: string;
  repoName: string | null;
  repoFullName: string | null;
  repoUrl: string | null;
  repoAvatarUrl: string | null;
  defaultBranch: string | null;
  repoCreatedAt: string | null;
  boardsCount: number;
  membersCount: number;
  docsCount: number;
  cardsCount: number;
};

type OrganizationProfileResponse = {
  organization: {
    name: string;
    repoCount: number;
    boardsCount: number;
    cardsCount: number;
    docsCount: number;
    membersCount: number;
    giteaUrl: string | null;
  };
  repos: OrganizationRepoRow[];
  members: OrganizationMemberRow[];
};

const numberFormat = new Intl.NumberFormat("id-ID");

export default function OrganizationProfilePage() {
  const { organization: organizationParam } =
    usePage<{ organization: string }>().props;
  const [data, setData] = React.useState<OrganizationProfileResponse | null>(
    null,
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadProfile = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<OrganizationProfileResponse>(
        `/organizations/${encodeURIComponent(organizationParam)}`,
      );
      setData(response.data);
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, "Profil organisasi gagal dimuat."),
      );
    } finally {
      setLoading(false);
    }
  }, [organizationParam]);

  React.useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  if (loading && !data) {
    return <Spinner size="lg" className="h-64" />;
  }

  if (error || !data) {
    return (
      <PageContainer className="py-10">
        <BackLink href="/organizations">Kembali ke organisasi</BackLink>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
        >
          {error ?? "Organisasi tidak ditemukan."}
        </div>
      </PageContainer>
    );
  }

  const { organization, repos, members } = data;

  return (
    <PageContainer className="py-8 sm:py-10">
      <BackLink href="/organizations">Kembali ke organisasi</BackLink>

      <PageHeader
        title={organization.name}
        description="Profil organisasi Gitea dan repo yang sudah tersinkron menjadi workspace."
        actions={
          organization.giteaUrl ? (
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <a
                href={organization.giteaUrl}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={13} /> Buka organisasi Gitea
              </a>
            </Button>
          ) : undefined
        }
      />

      <MetricGrid label="Ringkasan organisasi">
        <Metric
          icon={FolderKanban}
          label="Repo tersinkron"
          value={organization.repoCount}
          tone="brand"
        />
        <Metric
          icon={LayoutGrid}
          label="Board"
          value={organization.boardsCount}
        />
        <Metric
          icon={ListChecks}
          label="Card aktif"
          value={organization.cardsCount}
          tone="success"
        />
        <Metric
          icon={Users}
          label="Anggota"
          value={organization.membersCount}
          tone="warning"
        />
      </MetricGrid>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <SectionCard
            title="Repo tersinkron menjadi workspace"
            description="Hanya repo organisasi yang sudah disinkronkan ke Sprintly."
            icon={GitBranch}
            count={repos.length}
          >
            {repos.length === 0 ? (
              <EmptyState
                icon={GitBranch}
                title="Belum ada repo tersinkron"
                description="Sinkronkan repo Gitea untuk membuat workspace."
              />
            ) : (
              <ul className="divide-y divide-border/70">
                {repos.map((repo) => (
                  <li key={repo.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {repo.repoAvatarUrl ? (
                          <img
                            src={repo.repoAvatarUrl}
                            alt=""
                            className="size-9 shrink-0 rounded-lg border border-border object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                            <GitBranch size={16} />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            <Link
                              href={`/workspace/${repo.id}/profile`}
                              className="transition-colors hover:text-brand-700 hover:underline"
                              title={`Lihat profile workspace ${repo.name}`}
                            >
                              {repo.name}
                            </Link>
                          </p>
                          <p className="truncate font-mono text-[11px] text-slate-500">
                            {repo.repoFullName ?? "Repo Gitea"}
                            {repo.defaultBranch
                              ? ` · branch ${repo.defaultBranch}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/workspace/${repo.id}/profile`}>
                            Buka workspace <ChevronRight size={13} />
                          </Link>
                        </Button>
                        {repo.repoUrl ? (
                          <Button asChild size="sm" variant="ghost">
                            <a
                              href={repo.repoUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <ExternalLink size={13} /> Repo
                            </a>
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <LayoutGrid size={12} /> {repo.boardsCount} board
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ListChecks size={12} /> {repo.cardsCount} card
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BookOpen size={12} /> {repo.docsCount} dokumen
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users size={12} /> {repo.membersCount} anggota
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <aside className="min-w-0 space-y-6">
          <SectionCard
            title="Anggota organisasi"
            description="Admin dan Member yang punya akun Sprintly."
            icon={Users}
            count={members.length}
          >
            {members.length === 0 ? (
              <EmptyState
                icon={Users}
                title="Belum ada anggota"
                description="Anggota organisasi akan tampil di sini."
              />
            ) : (
              <ul className="divide-y divide-border/70">
                {members.map((member) => (
                  <li key={member.id}>
                    <Link
                      href={`/profile/${member.id}`}
                      className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-brand-50/40"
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
          </SectionCard>

          <SectionCard title="Ringkasan data" icon={Building2}>
            <dl className="space-y-2.5 p-5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <FolderKanban size={13} /> Repo
                </dt>
                <dd className="font-medium text-slate-700">
                  {numberFormat.format(organization.repoCount)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <BookOpen size={13} /> Dokumen
                </dt>
                <dd className="font-medium text-slate-700">
                  {numberFormat.format(organization.docsCount)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <Users size={13} /> Anggota
                </dt>
                <dd className="font-medium text-slate-700">
                  {numberFormat.format(organization.membersCount)}
                </dd>
              </div>
            </dl>
          </SectionCard>
        </aside>
      </div>
    </PageContainer>
  );
}
