// src/components/dashboard/StatDetailModal.jsx
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Copy, GitBranch, Search } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "../ui/Modal";
import Avatar from "../ui/Avatar";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Skeleton from "../ui/Skeleton";
import api from "../../services/api";
import { useDebounce } from "../../hooks/useDebounce";
import { uniqueMembers } from "../../utils/uniqueMembers";

const PANEL_TITLES = {
  workspace: "Workspace",
  board: "Board",
  member: "Member",
  repo: "Repo Gitea terhubung",
};

const SEARCH_PLACEHOLDERS = {
  workspace: "Cari workspace atau repo...",
  board: "Cari board atau workspace...",
  member: "Cari nama, email, atau workspace...",
  repo: "Cari repo atau workspace...",
};

const ROLE_BADGE_COLOR = { owner: "blue", admin: "purple", member: "slate" };

const ROW_CLASS =
  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

const initialsOf = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

const matches = (term, ...values) =>
  !term || values.some((value) => (value || "").toLowerCase().includes(term));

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

function MemberSkeleton() {
  return (
    <div className="space-y-2 px-1 py-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-8 w-8" rounded="rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!ok) throw new Error("Clipboard tidak tersedia");
}

export default function StatDetailModal({
  type,
  open,
  onClose,
  workspaces = [],
  onSelectWorkspace,
  onOpenBoard,
}) {
  const [search, setSearch] = useState("");
  const term = useDebounce(search, 300).trim().toLowerCase();
  const [memberState, setMemberState] = useState({
    loading: false,
    results: [],
    failed: 0,
  });
  const [memberReloadKey, setMemberReloadKey] = useState(0);

  // Pencarian tidak boleh terbawa saat pindah jenis panel.
  useEffect(() => {
    setSearch("");
  }, [type, open]);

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

  const handleCopy = async (repo) => {
    try {
      await copyToClipboard(repo);
      toast.success("Disalin");
    } catch {
      toast.error("Gagal menyalin");
    }
  };

  if (!PANEL_TITLES[type]) return null;

  const searchBox = (
    <div className="relative mb-3">
      <Search
        size={15}
        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
      />
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={SEARCH_PLACEHOLDERS[type]}
        aria-label={`Cari di panel ${PANEL_TITLES[type]}`}
        className="input py-2 pl-8 text-sm"
      />
    </div>
  );

  const noResults = <EmptyMessage>Tidak ada hasil</EmptyMessage>;

  let body = null;

  if (type === "workspace") {
    const shown = workspaces.filter((ws) =>
      matches(
        term,
        ws.name,
        ws.description,
        ws.giteaRepoOwner ? `${ws.giteaRepoOwner}/${ws.giteaRepoName || ""}` : "",
      ),
    );

    body = (
      <>
        {searchBox}
        {workspaces.length === 0 ? (
          <EmptyMessage>Belum ada workspace</EmptyMessage>
        ) : shown.length === 0 ? (
          noResults
        ) : (
          <DetailList>
            {shown.map((ws) => {
              const repo = ws.giteaRepoOwner
                ? `${ws.giteaRepoOwner}/${ws.giteaRepoName || ""}`
                : null;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => onSelectWorkspace?.(ws)}
                  className={ROW_CLASS}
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
                  <ChevronRight
                    size={16}
                    className="shrink-0 text-slate-300"
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </DetailList>
        )}
      </>
    );
  }

  if (type === "board") {
    const groups = workspaces
      .map((ws) => ({
        ...ws,
        boards: (ws.boards || []).filter(
          (board) => matches(term, ws.name, board.title),
        ),
      }))
      .filter((ws) => ws.boards.length > 0);

    const hasBoards = workspaces.some((ws) => (ws.boards || []).length > 0);

    body = (
      <>
        {searchBox}
        {!hasBoards ? (
          <EmptyMessage>Belum ada board</EmptyMessage>
        ) : groups.length === 0 ? (
          noResults
        ) : (
          <DetailList>
            {groups.map((ws) => (
              <div key={ws.id}>
                <GroupTitle>{ws.name}</GroupTitle>
                {ws.boards.map((board) => (
                  <button
                    key={board.id}
                    type="button"
                    onClick={() => onOpenBoard?.(board)}
                    className={ROW_CLASS}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">
                        {board.title}
                      </span>
                      {typeof board._count?.lists === "number" && (
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {board._count.lists} list
                        </span>
                      )}
                    </span>
                    <ChevronRight
                      size={16}
                      className="shrink-0 text-slate-300"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            ))}
          </DetailList>
        )}
      </>
    );
  }

  if (type === "member") {
    const shown = memberData.members.filter(
      (member) =>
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
          <MemberSkeleton />
        ) : (
          <>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
              <span>
                {memberData.membershipCount} keanggotaan ·{" "}
                {memberData.uniqueCount} orang unik
              </span>
              {term && <span>{shown.length} hasil</span>}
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
            ) : shown.length === 0 ? (
              noResults
            ) : (
              <DetailList>
                {shown.map(({ user, memberships }) => (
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
          <EmptyMessage>Belum ada workspace</EmptyMessage>
        ) : shownConnected.length === 0 && shownDisconnected.length === 0 ? (
          noResults
        ) : (
          <DetailList>
            {shownConnected.length === 0 ? (
              <EmptyMessage>Belum ada repo yang terhubung</EmptyMessage>
            ) : (
              shownConnected.map((ws) => {
                const repo = `${ws.giteaRepoOwner}/${ws.giteaRepoName || ""}`;
                return (
                  <div key={ws.id} className="flex items-center gap-3 rounded-lg px-3 py-2.5">
                    <GitBranch size={16} className="shrink-0 text-slate-400" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {repo}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {ws.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(repo)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      title="Salin owner/repo"
                      aria-label={`Salin ${repo}`}
                    >
                      <Copy size={15} />
                    </button>
                  </div>
                );
              })
            )}

            {shownDisconnected.length > 0 && (
              <div>
                <GroupTitle>Belum terhubung</GroupTitle>
                {shownDisconnected.map((ws) => (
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
        )}
      </>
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
