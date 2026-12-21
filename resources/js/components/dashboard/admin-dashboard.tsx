"use client";

import * as React from "react";
import { Link } from "@inertiajs/react";
import {
  ArrowUpRight,
  Building2,
  FolderKanban,
  GitBranch,
  History,
  Layers,
  LayoutGrid,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/auth-context";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { EmptyState } from "@/components/layout/empty-state";
import { SectionCard } from "@/components/layout/section-card";
import { ActivityFeed } from "@/components/activity/activity-feed";
import { UserAvatar } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/spinner";
import type { ActivityLog } from "@/types";

type WorkspaceRow = {
  id: string;
  name: string;
  repo: string | null;
  repoUrl: string | null;
  repoAvatarUrl: string | null;
  boards: number;
  members: number;
};

type BoardRow = {
  id: string;
  title: string;
  workspaceId: string;
  workspaceName: string | null;
  statuses: number;
};

type MemberRow = {
  id: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
};

type OrganizationRow = {
  name: string;
  repoCount: number;
  members: MemberRow[];
};

type AdminDashboardData = {
  workspaces: WorkspaceRow[];
  boards: BoardRow[];
  members: MemberRow[];
  organizations: OrganizationRow[];
  activities: ActivityLog[];
};

function initialsOf(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

// Variasi tipis dalam keluarga ungu supaya tile terasa hidup tapi tetap satu identitas.
const TILE_TONES = [
  "from-brand-200 to-brand-50 text-brand-700 ring-brand-100",
  "from-brand-100 to-white text-brand-700 ring-brand-100",
  "from-plum-100 to-brand-50 text-plum-700 ring-plum-200",
] as const;

function tileTone(name: string) {
  const hash = Array.from(name).reduce(
    (sum, char) => sum + char.charCodeAt(0),
    0,
  );

  return TILE_TONES[hash % TILE_TONES.length];
}

type BoardGroup = {
  workspaceId: string;
  workspaceName: string;
  boards: BoardRow[];
};

function groupBoards(boards: BoardRow[]): BoardGroup[] {
  const groups = new Map<string, BoardGroup>();

  for (const board of boards) {
    const existing = groups.get(board.workspaceId);
    if (existing) {
      existing.boards.push(board);
    } else {
      groups.set(board.workspaceId, {
        workspaceId: board.workspaceId,
        workspaceName: board.workspaceName || "Tanpa workspace",
        boards: [board],
      });
    }
  }

  return Array.from(groups.values());
}

export function AdminDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = React.useState(true);
  const [data, setData] = React.useState<AdminDashboardData>({
    workspaces: [],
    boards: [],
    members: [],
    organizations: [],
    activities: [],
  });

  const [today] = React.useState(() =>
    new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date()),
  );

  React.useEffect(() => {
    let active = true;

    (async () => {
      // Pastikan nama, deskripsi, logo, dan URL workspace sudah sinkron
      // dengan repo Gitea sebelum data ditampilkan.
      try {
        await api.post("/workspaces/sync-gitea");
      } catch {
        // Sync gagal bukan alasan untuk mengosongkan dashboard.
      }

      try {
        const { data: payload } = await api.get<AdminDashboardData>(
          "/dashboard/admin",
        );
        if (active) setData(payload);
      } catch (error) {
        toast.error(apiErrorMessage(error, "Gagal memuat dashboard"));
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  if (loading) return <Spinner size="lg" className="h-64" />;

  const firstName = user?.name?.trim().split(/\s+/)[0] || "kamu";
  const boardGroups = groupBoards(data.boards);

  return (
    <PageContainer id="admin-dashboard" className="scroll-mt-6 py-8 sm:py-10">
      <PageHeader
        title={`Halo, ${firstName}`}
        description="Pantau workspace, board, dan anggota tim kamu di satu tempat."
        actions={
          <p className="flex items-center gap-2 pb-1 text-xs font-medium text-slate-500">
            <span
              className="size-1.5 rounded-full bg-green-600"
              aria-hidden="true"
            />
            {today}
          </p>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <OrganizationSection organizations={data.organizations} />

          <WorkspaceSection workspaces={data.workspaces} />

          <SectionCard
            title="Boards"
            icon={LayoutGrid}
            count={data.boards.length}
          >
            {data.boards.length === 0 ? (
              <EmptyState
                icon={LayoutGrid}
                title="Belum ada board"
                description="Buat board dari halaman Workspace."
              />
            ) : (
              <div className="divide-y divide-border/70">
                {boardGroups.map((group) => (
                  <div key={group.workspaceId} className="px-5 py-4">
                    <div className="mb-2 flex items-center gap-2">
                      <span
                        className="size-1.5 rounded-full bg-brand-500"
                        aria-hidden="true"
                      />
                      <span className="truncate text-xs font-medium text-slate-500">
                        {group.workspaceName}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {group.boards.length}
                      </span>
                    </div>
                    <ul className="space-y-1">
                      {group.boards.map((board) => (
                        <li
                          key={board.id}
                          className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-brand-50/50"
                        >
                          <span className="min-w-0 truncate text-sm font-medium text-slate-800">
                            {board.title}
                          </span>
                          <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-slate-500 tabular-nums">
                            <Layers size={11} className="text-slate-400" />
                            {board.statuses}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        <aside className="min-w-0 space-y-6">
          <SectionCard title="Tim" icon={Users} count={data.members.length}>
            {data.members.length === 0 ? (
              <EmptyState
                icon={Users}
                title="Belum ada anggota"
                description="Anggota workspace akan tampil di sini."
              />
            ) : (
              <ul className="divide-y divide-border/70">
                {data.members.map((member) => (
                  <li
                    key={member.id}
                    className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-brand-50/40"
                  >
                    <Link
                      href={`/profile/${member.id}`}
                      className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                      title={`Lihat profil ${member.name}`}
                    >
                      <UserAvatar
                        name={member.name}
                        src={member.avatarUrl}
                        size="md"
                      />
                    </Link>
                    <div className="min-w-0">
                      <Link
                        href={`/profile/${member.id}`}
                        className="block truncate text-sm font-medium text-slate-800 hover:text-brand-700 hover:underline"
                      >
                        {member.name}
                      </Link>
                      <p className="truncate text-xs text-slate-500">
                        {member.email || "-"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title="Aktivitas terbaru"
            icon={History}
            count={data.activities.length}
          >
            {data.activities.length === 0 ? (
              <EmptyState
                icon={History}
                title="Belum ada aktivitas"
                description="Aktivitas terbaru tim akan tampil di sini."
              />
            ) : (
              <div className="p-4">
                <ActivityFeed logs={data.activities} />
              </div>
            )}
          </SectionCard>
        </aside>
      </div>
    </PageContainer>
  );
}

function OrganizationSection({
  organizations,
}: {
  organizations: OrganizationRow[];
}) {
  return (
    <SectionCard
      title="Organisasi"
      description="Organisasi Gitea beserta jumlah repo dan anggota di workspace kamu."
      icon={Building2}
      count={organizations.length}
    >
      {organizations.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Belum ada organisasi"
          description="Organisasi muncul dari workspace yang terhubung ke repo Gitea."
        />
      ) : (
        <div className="divide-y divide-border/70">
          {organizations.map((organization) => (
            <div key={organization.name} className="px-5 py-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                    <Building2 size={15} aria-hidden="true" />
                  </span>
                  <span className="truncate font-medium text-slate-800">
                    {organization.name}
                  </span>
                </div>
                <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                  {organization.repoCount} repo
                </span>
              </div>
              {organization.members.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada anggota</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {organization.members.map((member) => (
                    <li key={member.id}>
                      <Link
                        href={`/profile/${member.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white py-0.5 pr-2.5 pl-0.5 text-xs text-slate-600 transition-colors hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-700"
                        title={`Lihat profil ${member.name}`}
                      >
                        <UserAvatar
                          name={member.name}
                          src={member.avatarUrl}
                          size="sm"
                          className="size-5"
                        />
                        {member.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

function WorkspaceSection({ workspaces }: { workspaces: WorkspaceRow[] }) {
  return (
    <SectionCard
      title="Workspace"
      icon={FolderKanban}
      count={workspaces.length}
      action={
        <Link
          href="/admin/workspace"
          className="group inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-green-700 transition-colors hover:bg-green-50"
        >
          Kelola
          <ArrowUpRight
            size={13}
            className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </Link>
      }
    >
      {workspaces.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="Belum ada workspace"
          description="Workspace dibuat otomatis dari repo Gitea."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-xl text-sm">
            <thead>
              <tr className="border-b border-border/70 text-left text-[11px] font-medium text-slate-500">
                <th scope="col" className="px-5 py-2.5 font-medium">
                  Workspace
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  Repo Gitea
                </th>
                <th
                  scope="col"
                  className="px-3 py-2.5 text-right font-medium"
                >
                  Boards
                </th>
                <th
                  scope="col"
                  className="px-5 py-2.5 text-right font-medium"
                >
                  Members
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {workspaces.map((workspace) => (
                <tr
                  key={workspace.id}
                  className="transition-colors hover:bg-brand-50/40"
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      {workspace.repoAvatarUrl ? (
                        <img
                          src={workspace.repoAvatarUrl}
                          alt=""
                          className="size-9 shrink-0 rounded-lg border border-border object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <span
                          className={`grid size-9 shrink-0 place-items-center rounded-lg bg-linear-to-br text-xs font-semibold ring-1 ${tileTone(workspace.name)}`}
                          aria-hidden="true"
                        >
                          {initialsOf(workspace.name)}
                        </span>
                      )}
                      <Link
                        href={`/workspace/${workspace.id}/profile`}
                        className="min-w-0 truncate font-medium text-slate-800 hover:text-brand-700 hover:underline"
                        title={`Lihat profile workspace ${workspace.name}`}
                      >
                        {workspace.name}
                      </Link>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    {workspace.repo ? (
                      workspace.repoUrl ? (
                        <a
                          href={workspace.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex max-w-[16rem] items-center gap-1.5 rounded-md bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 ring-1 ring-border transition-colors hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200"
                          title={workspace.repoUrl}
                        >
                          <GitBranch size={11} className="shrink-0 text-slate-400" />
                          <span className="truncate">{workspace.repo}</span>
                        </a>
                      ) : (
                        <span className="inline-flex max-w-[16rem] items-center gap-1.5 rounded-md bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 ring-1 ring-border">
                          <GitBranch size={11} className="shrink-0 text-slate-400" />
                          <span className="truncate">{workspace.repo}</span>
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                        <span className="size-1.5 rounded-full bg-slate-300" />
                        Belum terhubung
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-[13px] text-slate-700 tabular-nums">
                    {workspace.boards}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-[13px] text-slate-700 tabular-nums">
                    {workspace.members}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}




