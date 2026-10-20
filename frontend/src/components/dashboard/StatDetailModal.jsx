// src/components/dashboard/StatDetailModal.jsx
import { useEffect, useMemo, useState } from "react";
import { GitBranch } from "lucide-react";
import Modal from "../ui/Modal";
import Avatar from "../ui/Avatar";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import api from "../../services/api";
import { uniqueMembers } from "../../utils/uniqueMembers";

const PANEL_TITLES = {
  workspace: "Workspace",
  board: "Board",
  member: "Member",
  repo: "Repo Gitea terhubung",
};

const ROLE_BADGE_COLOR = { owner: "blue", admin: "purple", member: "slate" };

const initialsOf = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

function EmptyMessage({ children }) {
  return (
    <p className="px-3 py-8 text-center text-sm text-slate-400">{children}</p>
  );
}

function DetailList({ children }) {
  return (
    <div className="max-h-[60vh] space-y-1 overflow-y-auto pr-1">{children}</div>
  );
}

function GroupTitle({ children }) {
  return (
    <p className="px-1 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-slate-400 first:pt-0">
      {children}
    </p>
  );
}

export default function StatDetailModal({
  type,
  open,
  onClose,
  workspaces = [],
}) {
  const [memberState, setMemberState] = useState({
    loading: false,
    results: [],
    failed: 0,
  });
  const [memberReloadKey, setMemberReloadKey] = useState(0);

  // Data member diambil lazy hanya saat panel Member dibuka. Tiap workspace
  // dimuat paralel; satu yang gagal tidak membatalkan yang lain.
  useEffect(() => {
    if (!open || type !== "member") return undefined;

    let active = true;
    setMemberState({ loading: true, results: [], failed: 0 });

    const requests = workspaces.map((ws) =>
      api.get(`/workspaces/${ws.id}/members`).then(({ data }) => ({
        workspaceId: ws.id,
        workspaceName: ws.name,
        workspace: data.workspace,
      })),
    );

    Promise.allSettled(requests).then((settled) => {
      if (!active) return;
      const results = [];
      let failed = 0;
      for (const item of settled) {
        if (item.status === "fulfilled" && item.value?.workspace) {
          results.push(item.value);
        } else {
          failed += 1;
        }
      }
      setMemberState({ loading: false, results, failed });
    });

    return () => {
      active = false;
    };
  }, [open, type, workspaces, memberReloadKey]);

  const memberData = useMemo(
    () => uniqueMembers(memberState.results),
    [memberState.results],
  );

  if (!PANEL_TITLES[type]) return null;

  let body = null;

  if (type === "workspace") {
    body =
      workspaces.length === 0 ? (
        <EmptyMessage>Belum ada workspace</EmptyMessage>
      ) : (
        <DetailList>
          {workspaces.map((ws) => {
            const repo = ws.giteaRepoOwner
              ? `${ws.giteaRepoOwner}/${ws.giteaRepoName || ""}`
              : null;
            return (
              <div
                key={ws.id}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-200 text-xs font-semibold text-slate-700">
                  {initialsOf(ws.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-medium text-slate-800">
                      {ws.name}
                    </span>
                    <Badge color={ROLE_BADGE_COLOR[ws.role] || "slate"}>
                      {ws.role}
                    </Badge>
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
              </div>
            );
          })}
        </DetailList>
      );
  }

  if (type === "board") {
    const hasBoards = workspaces.some((ws) => (ws.boards || []).length > 0);
    const groups = workspaces.filter((ws) => (ws.boards || []).length > 0);

    if (!hasBoards) {
      body = <EmptyMessage>Belum ada board</EmptyMessage>;
    } else {
      body = (
        <DetailList>
          {groups.map((ws) => (
            <div key={ws.id}>
              <GroupTitle>{ws.name}</GroupTitle>
              {ws.boards.map((board) => (
                <div
                  key={board.id}
                  className="rounded-lg px-3 py-2.5"
                >
                  <p className="truncate text-sm font-medium text-slate-800">
                    {board.title}
                  </p>
                  {typeof board._count?.lists === "number" && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {board._count.lists} list
                    </p>
                  )}
                </div>
              ))}
            </div>
          ))}
        </DetailList>
      );
    }
  }

  if (type === "member") {
    if (memberState.loading) {
      body = (
        <p className="px-3 py-8 text-center text-sm text-slate-400">
          Memuat daftar member...
        </p>
      );
    } else {
      body = (
        <>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
            <span>
              {memberData.membershipCount} keanggotaan ·{" "}
              {memberData.uniqueCount} orang unik
            </span>
          </div>

          {memberState.failed > 0 && (
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
              <span>{memberState.failed} workspace gagal dimuat</span>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setMemberReloadKey((key) => key + 1)}
                className="px-2 py-1 text-xs"
              >
                Coba lagi
              </Button>
            </div>
          )}

          {memberData.members.length === 0 ? (
            <EmptyMessage>Belum ada member</EmptyMessage>
          ) : (
            <DetailList>
              {memberData.members.map(({ user, memberships }) => (
                <div
                  key={user.id}
                  className="flex items-start gap-3 rounded-lg px-3 py-2.5"
                >
                  <Avatar name={user.name} src={user.avatarUrl} size="sm" />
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
                          className="badge bg-slate-100 text-slate-600"
                        >
                          {membership.workspaceName} · {membership.role}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </DetailList>
          )}
        </>
      );
    }
  }

  if (type === "repo") {
    const connected = workspaces.filter((ws) => ws.giteaRepoOwner);
    const disconnected = workspaces.filter((ws) => !ws.giteaRepoOwner);

    body = (
      <DetailList>
        {connected.length === 0 ? (
          <EmptyMessage>Belum ada repo yang terhubung</EmptyMessage>
        ) : (
          connected.map((ws) => {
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
              </div>
            );
          })
        )}

        {disconnected.length > 0 && (
          <div>
            <GroupTitle>Belum terhubung</GroupTitle>
            {disconnected.map((ws) => (
              <div
                key={ws.id}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" />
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
      </DetailList>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={PANEL_TITLES[type]}
      size="md"
      compact
    >
      {body}
    </Modal>
  );
}
