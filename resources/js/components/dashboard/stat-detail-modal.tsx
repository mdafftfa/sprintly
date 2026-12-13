"use client";

import * as React from "react";
import { ChevronRight, Copy, GitBranch, Search } from "lucide-react";
import { toast } from "sonner";

import api from "@/lib/api";
import { useDebounce } from "@/hooks/use-debounce";
import { UserAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import type { Board, Role, User, Workspace } from "@/types";

export type StatDetailType = "workspace" | "board" | "member" | "repo";

const PANEL_TITLES: Record<StatDetailType, string> = {
  workspace: "Workspace",
  board: "Board",
  member: "Member",
  repo: "Repo Gitea terhubung",
};

const SEARCH_PLACEHOLDERS: Record<StatDetailType, string> = {
  workspace: "Cari workspace atau repo...",
  board: "Cari board atau workspace...",
  member: "Cari nama, email, atau workspace...",
  repo: "Cari repo atau workspace...",
};

const ROLE_BADGE_COLOR: Record<Role, "blue" | "purple" | "slate"> = {
  owner: "blue",
  admin: "purple",
  member: "slate",
};

const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
};

const ROW_CLASS =
  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none";

function initialsOf(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

function matches(term: string, ...values: Array<string | null | undefined>) {
  return (
    !term ||
    values.some((value) => (value || "").toLowerCase().includes(term))
  );
}

interface MemberRow {
  user: User;
  memberships: Array<{ workspaceId: string; workspaceName: string; role: Role }>;
}

async function copyRepo(repo: string) {
  try {
    await navigator.clipboard.writeText(repo);
    toast.success("Disalin");
  } catch {
    toast.error("Gagal menyalin");
  }
}

export function StatDetailModal({
  type,
  open,
  onClose,
  workspaces,
  onSelectWorkspace,
  onOpenBoard,
}: {
  type: StatDetailType | null;
  open: boolean;
  onClose: () => void;
  workspaces: Workspace[];
  onSelectWorkspace: (workspace: Workspace) => void;
  onOpenBoard: (board: Board) => void;
}) {
  const [search, setSearch] = React.useState("");
  const term = useDebounce(search, 300).trim().toLowerCase();
  const [memberState, setMemberState] = React.useState<{
    loading: boolean;
    members: MemberRow[];
    failed: number;
  }>({ loading: false, members: [], failed: 0 });
  const requestIdRef = React.useRef(0);

  // Data member diambil lazy hanya saat panel Member dibuka.
  const fetchMembers = React.useCallback(async () => {
    if (!open || type !== "member") return;

    const requestId = ++requestIdRef.current;
    setMemberState({ loading: true, members: [], failed: 0 });

    const requests = workspaces.map((ws) =>
      api
        .get<{ workspace: Workspace }>(`/workspaces/${ws.id}/members`)
        .then(({ data }) => ({
          workspaceId: ws.id,
          workspaceName: ws.name,
          workspace: data.workspace,
        })),
    );

    const settled = await Promise.allSettled(requests);
    if (requestId !== requestIdRef.current) return;

    const map = new Map<
      string,
      { user: User; memberships: MemberRow["memberships"] }
    >();
    let failed = 0;

    for (const item of settled) {
      if (item.status !== "fulfilled" || !item.value?.workspace) {
        failed += 1;
        continue;
      }
      const { workspace, workspaceId, workspaceName } = item.value;
      const rows: Array<{ user?: User | null; role: Role }> = [
        { user: workspace.owner, role: "owner" },
        ...(workspace.members || []).map((m) => ({
          user: m.user,
          role: m.role,
        })),
      ];

      for (const row of rows) {
        if (!row.user) continue;
        const existing = map.get(row.user.id);
        const membership = {
          workspaceId,
          workspaceName,
          role: row.role,
        };
        if (existing) {
          existing.memberships.push(membership);
        } else {
          map.set(row.user.id, {
            user: row.user,
            memberships: [membership],
          });
        }
      }
    }

    setMemberState({
      loading: false,
      members: Array.from(map.values()),
      failed,
    });
  }, [open, type, workspaces]);

  React.useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  if (!type) return null;

  const searchBox = (
    <div className="relative mb-3">
      <Search
        size={15}
        className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
      />
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={SEARCH_PLACEHOLDERS[type]}
        aria-label={`Cari di panel ${PANEL_TITLES[type]}`}
        className="py-2 pl-8 text-sm"
      />
    </div>
  );

  let body: React.ReactNode = null;

  if (type === "workspace") {
    const shown = workspaces.filter((ws) =>
      matches(
        term,
        ws.name,
        ws.description,
        ws.giteaRepoOwner
          ? `${ws.giteaRepoOwner}/${ws.giteaRepoName || ""}`
          : "",
      ),
    );

    body = (
      <>
        {searchBox}
        {workspaces.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-slate-400">
            Belum ada workspace
          </p>
        ) : shown.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-slate-400">
            Tidak ada hasil
          </p>
        ) : (
          <div className="max-h-[60vh] space-y-1 overflow-y-auto pr-1">
            {shown.map((ws) => {
              const repo = ws.giteaRepoOwner
                ? `${ws.giteaRepoOwner}/${ws.giteaRepoName || ""}`
                : null;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => onSelectWorkspace(ws)}
                  className={ROW_CLASS}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-slate-200 text-xs font-semibold text-slate-700">
                    {initialsOf(ws.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-sm font-medium text-slate-800">
                        {ws.name}
                      </span>
                      {ws.role && (
                        <Badge color={ROLE_BADGE_COLOR[ws.role]}>
                          {ROLE_LABEL[ws.role]}
                        </Badge>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {ws._count?.members ?? 0} member ·{" "}
                      {ws.boards?.length ?? 0} board
                    </span>
                    {repo && (
                      <span className="mt-0.5 block truncate text-xs text-slate-400">
                        {repo}
                      </span>
                    )}
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-slate-300" />
                </button>
              );
            })}
          </div>
        )}
      </>
    );
  }

  if (type === "board") {
    const groups = workspaces
      .map((ws) => ({
        ...ws,
        boards: (ws.boards || []).filter((board) =>
          matches(term, ws.name, board.title),
        ),
      }))
      .filter((ws) => ws.boards.length > 0);

    body = (
      <>
        {searchBox}
        {groups.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-slate-400">
            {term ? "Tidak ada hasil" : "Belum ada board"}
          </p>
        ) : (
          <div className="max-h-[60vh] space-y-1 overflow-y-auto pr-1">
            {groups.map((ws) => (
              <div key={ws.id}>
                <p className="px-1 pt-3 pb-1 text-xs font-semibold text-slate-500 first:pt-0">
                  {ws.name}
                </p>
                {ws.boards.map((board) => (
                  <button
                    key={board.id}
                    type="button"
                    onClick={() => onOpenBoard(board)}
                    className={ROW_CLASS}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">
                        {board.title}
                      </span>
                      {typeof board._count?.statuses === "number" && (
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {board._count.statuses} status
                        </span>
                      )}
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-slate-300" />
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </>
    );
  }

  if (type === "member") {
    const shown = memberState.members.filter((member) =>
      matches(
        term,
        member.user.name,
        member.user.email,
        ...member.memberships.map((item) => item.workspaceName),
      ),
    );

    body = (
      <>
        {searchBox}
        {memberState.loading ? (
          <Spinner size="md" className="py-6" />
        ) : (
          <>
            {memberState.failed > 0 && (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                <span>{memberState.failed} workspace gagal dimuat</span>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => fetchMembers()}
                  className="h-7 px-2 text-xs"
                >
                  Coba lagi
                </Button>
              </div>
            )}
            {memberState.members.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-slate-400">
                Belum ada member
              </p>
            ) : shown.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-slate-400">
                Tidak ada hasil
              </p>
            ) : (
              <div className="max-h-[60vh] space-y-1 overflow-y-auto pr-1">
                {shown.map(({ user, memberships }) => (
                  <div
                    key={user.id}
                    className="flex items-start gap-3 rounded-lg px-3 py-2.5"
                  >
                    <UserAvatar name={user.name} src={user.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {user.name}
                      </p>
                      {user.email && (
                        <p className="truncate text-xs text-slate-500">
                          {user.email}
                        </p>
                      )}
                      <div className="mt-1 flex flex-wrap gap-1">
                        {memberships.map((membership) => (
                          <span
                            key={membership.workspaceId}
                            className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                          >
                            {membership.workspaceName} ·{" "}
                            {ROLE_LABEL[membership.role]}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </>
    );
  }

  if (type === "repo") {
    const connected = workspaces.filter((ws) => ws.giteaRepoOwner);
    const disconnected = workspaces.filter((ws) => !ws.giteaRepoOwner);
    const shownConnected = connected.filter((ws) =>
      matches(term, ws.name, `${ws.giteaRepoOwner}/${ws.giteaRepoName || ""}`),
    );
    const shownDisconnected = disconnected.filter((ws) =>
      matches(term, ws.name),
    );

    body = (
      <>
        {searchBox}
        {workspaces.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-slate-400">
            Belum ada workspace
          </p>
        ) : shownConnected.length === 0 && shownDisconnected.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-slate-400">
            Tidak ada hasil
          </p>
        ) : (
          <div className="max-h-[60vh] space-y-1 overflow-y-auto pr-1">
            {shownConnected.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-slate-400">
                Belum ada repo yang terhubung
              </p>
            ) : (
              shownConnected.map((ws) => {
                const repo = `${ws.giteaRepoOwner}/${ws.giteaRepoName || ""}`;
                return (
                  <div
                    key={ws.id}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5"
                  >
                    <GitBranch size={16} className="shrink-0 text-slate-400" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {repo}
                      </p>
                      <p className="truncate text-xs text-slate-500">{ws.name}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => copyRepo(repo)}
                      title="Salin owner/repo"
                      aria-label={`Salin ${repo}`}
                      className="size-8 shrink-0 text-slate-400 [&_svg]:size-3.5"
                    >
                      <Copy size={15} />
                    </Button>
                  </div>
                );
              })
            )}

            {shownDisconnected.length > 0 && (
              <div>
                <p className="px-1 pt-3 pb-1 text-xs font-semibold text-slate-500">
                  Belum terhubung
                </p>
                {shownDisconnected.map((ws) => (
                  <div
                    key={ws.id}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5"
                  >
                    <span className="size-2 shrink-0 rounded-full bg-slate-300" />
                    <p className="min-w-0 flex-1 truncate text-sm text-slate-600">
                      {ws.name}
                    </p>
                    <span className="text-xs text-slate-400">
                      Belum terhubung
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={PANEL_TITLES[type]}
      size="sm"
    >
      {body}
    </Modal>
  );
}
