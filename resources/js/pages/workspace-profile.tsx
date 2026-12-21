"use client";

import * as React from "react";
import { Link, usePage } from "@inertiajs/react";
import {
  BookOpen,
  Building2,
  CalendarDays,
  ExternalLink,
  FolderKanban,
  GitBranch,
  GitFork,
  LayoutGrid,
  Star,
  Users,
} from "lucide-react";

import api, { apiErrorMessage } from "@/lib/api";
import { getDashboardPath } from "@/lib/dashboard-path";
import { useAuth } from "@/contexts/auth-context";
import { BackLink } from "@/components/layout/back-link";
import { EmptyState } from "@/components/layout/empty-state";
import { Metric, MetricGrid } from "@/components/layout/metric";
import {
  PageContainer,
  PageHeader,
} from "@/components/layout/page-container";
import { SectionCard } from "@/components/layout/section-card";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/spinner";

type WorkspaceMemberRow = {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  role: string;
  joinedAt?: string | null;
};

type WorkspaceProfileResponse = {
  workspace: {
    id: string;
    name: string;
    description?: string | null;
    organization?: string | null;
    organizationRepoCount: number;
    repo: {
      owner?: string | null;
      name?: string | null;
      fullName?: string | null;
      url?: string | null;
      avatarUrl?: string | null;
      defaultBranch?: string | null;
      createdAt?: string | null;
      private?: boolean | null;
      stars: number;
      forks: number;
      openIssues: number;
      watchers: number;
    };
    boardsCount: number;
    docsCount: number;
    membersCount: number;
    createdAt?: string | null;
  };
  members: WorkspaceMemberRow[];
};

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
};

const dateFormat = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const numberFormat = new Intl.NumberFormat("id-ID");

function formatDate(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : dateFormat.format(date);
}

export default function WorkspaceProfilePage() {
  const { workspaceId } = usePage<{ workspaceId: string }>().props;
  const { user } = useAuth();
  const [data, setData] = React.useState<WorkspaceProfileResponse | null>(
    null,
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadProfile = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<WorkspaceProfileResponse>(
        `/workspaces/${workspaceId}/profile`,
      );
      setData(response.data);
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, "Profile workspace gagal dimuat."),
      );
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  React.useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  if (loading && !data) {
    return <Spinner size="lg" className="h-64" />;
  }

  if (error || !data) {
    return (
      <PageContainer className="py-10">
        <BackLink href={getDashboardPath(user?.role?.name)}>
          Kembali ke dashboard
        </BackLink>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
        >
          {error ?? "Workspace tidak ditemukan."}
        </div>
      </PageContainer>
    );
  }

  const { workspace, members } = data;
  const { repo } = workspace;

  return (
    <PageContainer className="py-8 sm:py-10">
      <BackLink href={getDashboardPath(user?.role?.name)}>
        Kembali ke dashboard
      </BackLink>

      <PageHeader
        title={workspace.name}
        description={workspace.description || "Profile workspace dan repo Gitea."}
        actions={
          repo.url ? (
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <a href={repo.url} target="_blank" rel="noreferrer">
                <ExternalLink size={13} /> Buka repo Gitea
              </a>
            </Button>
          ) : undefined
        }
      />

      <MetricGrid label="Ringkasan workspace">
        <Metric
          icon={FolderKanban}
          label="Repo di organisasi"
          value={workspace.organizationRepoCount}
        />
        <Metric
          icon={Star}
          label="Star"
          value={repo.stars}
          tone="warning"
        />
        <Metric icon={GitFork} label="Fork" value={repo.forks} />
        <Metric
          icon={Users}
          label="Anggota"
          value={workspace.membersCount}
          tone="brand"
        />
      </MetricGrid>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <SectionCard
            title="Anggota workspace"
            description="Klik nama anggota untuk membuka profile pengguna."
            icon={Users}
            count={members.length}
          >
            {members.length === 0 ? (
              <EmptyState
                icon={Users}
                title="Belum ada anggota"
                description="Anggota workspace akan tampil di sini."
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
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium text-slate-800">
                            {member.name}
                          </span>
                          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700 ring-1 ring-brand-100">
                            {ROLE_LABEL[member.role] ?? member.role}
                          </span>
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {member.email || "-"}
                        </span>
                      </span>
                      {member.joinedAt ? (
                        <span className="hidden shrink-0 items-center gap-1 text-[11px] text-slate-400 sm:flex">
                          <CalendarDays size={11} />
                          {formatDate(member.joinedAt)}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <aside className="min-w-0 space-y-6">
          <SectionCard title="Repo Gitea" icon={GitBranch}>
            {repo.fullName ? (
              <div className="p-5">
                <div className="flex items-center gap-3">
                  {repo.avatarUrl ? (
                    <img
                      src={repo.avatarUrl}
                      alt=""
                      className="size-10 shrink-0 rounded-lg border border-border object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                      <GitBranch size={17} />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-mono text-sm font-medium text-slate-800">
                      {repo.fullName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {repo.defaultBranch
                        ? `Branch ${repo.defaultBranch}`
                        : "Repo workspace"}
                      {repo.private ? " · Private" : ""}
                    </p>
                  </div>
                </div>

                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-slate-500">
                      <Building2 size={13} /> Organisasi
                    </dt>
                    <dd className="truncate font-medium text-slate-700">
                      {workspace.organization || "-"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-slate-500">
                      <FolderKanban size={13} /> Repo di organisasi
                    </dt>
                    <dd className="font-medium text-slate-700">
                      {numberFormat.format(workspace.organizationRepoCount)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-slate-500">
                      <Star size={13} /> Star
                    </dt>
                    <dd className="font-medium text-slate-700">
                      {numberFormat.format(repo.stars)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-slate-500">
                      <GitFork size={13} /> Fork
                    </dt>
                    <dd className="font-medium text-slate-700">
                      {numberFormat.format(repo.forks)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-slate-500">
                      <LayoutGrid size={13} /> Board
                    </dt>
                    <dd className="font-medium text-slate-700">
                      {numberFormat.format(workspace.boardsCount)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-slate-500">
                      <BookOpen size={13} /> Dokumen
                    </dt>
                    <dd className="font-medium text-slate-700">
                      {numberFormat.format(workspace.docsCount)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-slate-500">
                      <CalendarDays size={13} /> Dibuat
                    </dt>
                    <dd className="font-medium text-slate-700">
                      {formatDate(repo.createdAt ?? workspace.createdAt)}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <EmptyState
                icon={GitBranch}
                title="Belum terhubung ke repo"
                description="Hubungkan workspace ini ke repo Gitea untuk melihat detail repo."
              />
            )}
          </SectionCard>
        </aside>
      </div>
    </PageContainer>
  );
}
