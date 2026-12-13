"use client";

import * as React from "react";
import { Link, router, usePage } from "@inertiajs/react";
import {
  Archive,
  ArrowRight,
  BookOpen,
  GitBranch,
  LayoutGrid,
  Loader2,
  Pencil,
  Plus,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { joinCounts } from "@/lib/join-counts";
import { useAuth } from "@/contexts/auth-context";
import { getDashboardPath } from "@/lib/dashboard-path";
import { GiteaRepoModal } from "@/components/dashboard/gitea-repo-modal";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { MemberDashboard } from "@/components/dashboard/member-dashboard";
import { SuperAdminDashboard } from "@/components/dashboard/super-admin-dashboard";
import type { BadgeColor } from "@/components/ui/badge";
import { Badge } from "@/components/ui/badge";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { TextField } from "@/components/ui/text-field";
import {
  PageContainer,
  PageHeader,
} from "@/components/layout/page-container";
import type { Board, Role, Workspace } from "@/types";

const ROLE_BADGE_COLOR: Record<Role, BadgeColor> = {
  owner: "blue",
  admin: "purple",
  member: "slate",
};

const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
};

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

function WorkspaceDashboard() {
  const { user } = useAuth();

  const [workspaces, setWorkspaces] = React.useState<Workspace[]>([]);
  const [loading, setLoading] = React.useState(true);

  // --- Pencarian & filter ---
  const [query, setQuery] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [repoFilter, setRepoFilter] = React.useState("all");

  const [showBoardModal, setShowBoardModal] = React.useState(false);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = React.useState<
    string | null
  >(null);
  const [newBoard, setNewBoard] = React.useState({
    title: "",
    color: "#3b82f6",
  });

  // --- Edit / arsip board ---
  const [editingBoard, setEditingBoard] = React.useState<Board | null>(null);
  const [editBoardForm, setEditBoardForm] = React.useState({
    title: "",
    color: "#3b82f6",
  });
  const [editBoardSaving, setEditBoardSaving] = React.useState(false);
  const [deletingBoardId, setDeletingBoardId] = React.useState<string | null>(
    null,
  );

  // --- Repo Gitea workspace ---
  const [giteaRepoWorkspace, setGiteaRepoWorkspace] =
    React.useState<Workspace | null>(null);

  const fetchWorkspaces = React.useCallback(async () => {
    try {
      const { data } = await api.get<{ workspaces: Workspace[] }>(
        "/workspaces",
      );
      const workspacesWithBoards = await Promise.all(
        data.workspaces.map(async (workspace) => {
          const { data: boardData } = await api.get<{ boards: Board[] }>(
            "/boards",
            { params: { workspaceId: workspace.id } },
          );
          return { ...workspace, boards: boardData.boards };
        }),
      );
      setWorkspaces(workspacesWithBoards);
    } catch {
      toast.error("Gagal memuat workspaces");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    // Repo Gitea disinkronkan otomatis menjadi workspace (idempoten). Kalau
    // sync gagal, daftar workspace tetap dimuat seperti biasa.
    api
      .post("/workspaces/sync-gitea")
      .catch(() => undefined)
      .finally(() => {
        void fetchWorkspaces();
      });
  }, [fetchWorkspaces]);

  const createBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/boards", {
        ...newBoard,
        workspaceId: selectedWorkspaceId,
      });
      toast.success("Board dibuat!");
      setShowBoardModal(false);
      setNewBoard({ title: "", color: "#3b82f6" });
      fetchWorkspaces();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal membuat board"));
    }
  };

  // --- Edit / arsip board handlers ---
  const openEditBoardModal = (board: Board) => {
    setEditingBoard(board);
    setEditBoardForm({ title: board.title, color: board.color });
  };

  const saveEditBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBoard) return;
    setEditBoardSaving(true);
    try {
      await api.patch(`/boards/${editingBoard.id}`, editBoardForm);
      toast.success("Board diperbarui!");
      setEditingBoard(null);
      fetchWorkspaces();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal memperbarui board"));
    } finally {
      setEditBoardSaving(false);
    }
  };

  const archiveBoard = async (board: Board) => {
    let impact: {
      statuses: number;
      cards: number;
      linkedIssues: number;
      linkedChecklistItems: number;
    } | null = null;
    try {
      const { data } = await api.get<{
        impact: {
          statuses: number;
          cards: number;
          linkedIssues: number;
          linkedChecklistItems: number;
        };
      }>(`/boards/${board.id}/impact`);
      impact = data.impact;
    } catch {
      // pakai peringatan umum
    }

    const contents = impact
      ? joinCounts([
          ["kolom", impact.statuses],
          ["card", impact.cards],
        ])
      : null;
    const hasGiteaLinks = impact
      ? impact.linkedIssues + impact.linkedChecklistItems > 0
      : false;

    if (
      !confirm(
        contents
          ? `Arsipkan board "${board.title}"? Board ini berisi ${contents}. Semuanya dipindahkan ke arsip dan bisa dipulihkan kapan saja dari tombol Arsip.${
              hasGiteaLinks
                ? " Tautan ke issue Gitea ikut tersimpan selama board diarsipkan."
                : ""
            }`
          : `Arsipkan board "${board.title}"? Board beserta kolom dan card di dalamnya dipindahkan ke arsip, bukan dihapus. Kamu bisa memulihkannya dari tombol Arsip.`,
      )
    )
      return;

    setDeletingBoardId(board.id);
    try {
      await api.delete(`/boards/${board.id}`);
      toast.success("Board diarsipkan");
      fetchWorkspaces();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal mengarsipkan board"));
    } finally {
      setDeletingBoardId(null);
    }
  };

  const isFilterActive = roleFilter !== "all" || repoFilter !== "all";

  const resetFilters = () => {
    setRoleFilter("all");
    setRepoFilter("all");
  };

  const filteredWorkspaces = React.useMemo(() => {
    const term = query.trim().toLowerCase();
    return workspaces
      .map((ws) => {
        if (roleFilter !== "all" && ws.role !== roleFilter) return null;
        if (repoFilter === "connected" && !ws.giteaRepoOwner) return null;
        if (repoFilter === "disconnected" && ws.giteaRepoOwner) return null;

        if (!term) return ws;
        const workspaceMatch =
          ws.name.toLowerCase().includes(term) ||
          (ws.description || "").toLowerCase().includes(term);
        if (workspaceMatch) return ws;
        const boards = (ws.boards || []).filter((board) =>
          board.title.toLowerCase().includes(term),
        );
        return boards.length ? { ...ws, boards } : null;
      })
      .filter((ws): ws is Workspace => ws !== null);
  }, [workspaces, query, roleFilter, repoFilter]);

  const firstName = user?.name?.trim().split(/\s+/)[0] || "kamu";
  const [today] = React.useState(() =>
    new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date()),
  );

  if (loading) return <Spinner size="lg" className="h-64" />;

  return (
    <PageContainer
      id="workspace-management"
      className="scroll-mt-6 py-8 sm:py-10"
    >
      <PageHeader
        title={`Halo, ${firstName}`}
        description="Kelola workspace dan board kamu di satu tempat."
        aside={
          <p className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="size-1.5 rounded-full bg-green-600" aria-hidden="true" />
            {today}
          </p>
        }
      />

      {workspaces.length > 0 && (
        <div className="mb-5 flex flex-col gap-2 rounded-2xl border border-border bg-card p-3 shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)] sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari workspace atau board..."
              className="pr-9 pl-9"
              aria-label="Cari workspace atau board"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Bersihkan pencarian"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <NativeSelect
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-[calc(50%-0.25rem)] text-sm sm:w-36"
              aria-label="Filter peran workspace"
            >
              <option value="all">Semua peran</option>
              <option value="owner">Owner</option>
              <option value="admin">Admin</option>
              <option value="member">Member</option>
            </NativeSelect>
            <NativeSelect
              value={repoFilter}
              onChange={(e) => setRepoFilter(e.target.value)}
              className="w-[calc(50%-0.25rem)] text-sm sm:w-44"
              aria-label="Filter status repo Gitea"
            >
              <option value="all">Semua repo</option>
              <option value="connected">Terhubung Gitea</option>
              <option value="disconnected">Belum terhubung</option>
            </NativeSelect>
            {isFilterActive && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="gap-1 text-xs text-slate-500 [&_svg]:size-3.5"
              >
                <X size={14} /> Reset filter
              </Button>
            )}
            {(query.trim() || isFilterActive) && (
              <span className="text-xs text-slate-500">
                {filteredWorkspaces.length} dari {workspaces.length} workspace
              </span>
            )}
          </div>
        </div>
      )}

      {workspaces.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-card/60 px-6 py-16 text-center">
          <span className="grid h-12 w-16 place-items-center rounded-xl border border-border bg-paper">
            <BrandLogo variant="mark" alt="" className="h-7 w-auto" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Belum ada workspace
          </h2>
          <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">
            Workspace dibuat otomatis dari repo Gitea yang terhubung. Hubungi
            Superadmin jika repo belum muncul di sini.
          </p>
        </div>
      ) : filteredWorkspaces.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-card/60 px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-slate-100 text-slate-400">
            <Search size={22} />
          </span>
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-500">
            {query.trim() ? (
              <>
                Tidak ada workspace atau board yang cocok dengan{" "}
                <span className="font-medium text-slate-700">
                  &quot;{query}&quot;
                </span>
                .
              </>
            ) : (
              "Tidak ada workspace yang cocok dengan filter yang dipilih."
            )}
          </p>
          <Button
            variant="link"
            className="mt-1"
            onClick={() => {
              resetFilters();
              setQuery("");
            }}
          >
            {query.trim() ? "Bersihkan pencarian" : "Reset filter"}
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredWorkspaces.map((ws) => {
            const canManage = ws.role === "owner" || ws.role === "admin";
            const repo = ws.giteaRepoOwner
              ? `${ws.giteaRepoOwner}/${ws.giteaRepoName || ""}`
              : null;
            return (
              <Card
                key={ws.id}
                id={`workspace-card-${ws.id}`}
                className="gap-0 overflow-hidden p-0 transition-[border-color,box-shadow] hover:border-slate-300 hover:shadow-[0_6px_24px_-16px_rgba(26,10,46,0.35)]"
              >
                <div className="flex flex-col gap-4 border-b border-border/70 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3.5">
                    {ws.giteaRepoAvatarUrl ? (
                      <img
                        src={ws.giteaRepoAvatarUrl}
                        alt=""
                        className="size-10 shrink-0 rounded-lg border border-border object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-display text-sm font-semibold text-brand-700 ring-1 ring-brand-100">
                        {initialsOf(ws.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-display text-[17px] font-semibold text-slate-900">
                          {ws.name}
                        </h2>
                        {ws.role && (
                          <Badge color={ROLE_BADGE_COLOR[ws.role] || "slate"}>
                            {ROLE_LABEL[ws.role]}
                          </Badge>
                        )}
                      </div>
                      {ws.description && (
                        <p className="mt-1 line-clamp-2 max-w-2xl text-[13px] leading-5 text-slate-500">
                          {ws.description}
                        </p>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <Link
                          href={`/workspace/${ws.id}/members`}
                          className="flex items-center gap-1 rounded py-1 transition hover:text-brand-600"
                        >
                          <Users size={14} /> {ws._count?.members || 0} Members
                        </Link>
                        <span className="flex items-center gap-1">
                          <LayoutGrid size={14} /> {ws._count?.boards || 0}{" "}
                          Boards
                        </span>
                        <Link
                          href={`/workspace/${ws.id}/archive`}
                          title="Board & card yang dihapus tersimpan di arsip"
                          className="flex items-center gap-1 rounded py-1 transition hover:text-brand-600"
                        >
                          <Archive size={14} /> Archives
                        </Link>
                        {ws.giteaRepoOwner && ws.giteaRepoUrl ? (
                          <a
                            href={ws.giteaRepoUrl}
                            target="_blank"
                            rel="noreferrer"
                            title={ws.giteaRepoUrl}
                            className="flex min-w-0 items-center gap-1 rounded py-1 transition hover:text-brand-600"
                          >
                            <GitBranch size={14} className="text-emerald-500" />
                            <span className="max-w-[14rem] truncate">
                              {repo}
                            </span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setGiteaRepoWorkspace(ws)}
                            className="flex min-w-0 items-center gap-1 rounded py-1 transition hover:text-brand-600"
                          >
                            <GitBranch size={14} />
                            <span className="max-w-[14rem] truncate">
                              {repo || "Belum terhubung ke Gitea"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/wiki/${ws.id}`}>
                        <BookOpen size={14} /> Wiki
                      </Link>
                    </Button>
                    {canManage && (
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/workspace/${ws.id}/members`}>
                          <UserPlus size={14} /> Members
                        </Link>
                      </Button>
                    )}
                    <Button
                      variant="success"
                      size="sm"
                      onClick={() => {
                        setSelectedWorkspaceId(ws.id);
                        setShowBoardModal(true);
                      }}
                      className="gap-1.5"
                    >
                      <Plus size={14} /> Tambah Board
                    </Button>
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  {ws.boards && ws.boards.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {ws.boards.map((board) => (
                        <div
                          key={board.id}
                          className="group relative flex items-center gap-3 overflow-hidden rounded-lg border border-border bg-paper/60 p-3 pl-4 transition-[border-color,background-color] hover:border-brand-200 hover:bg-white"
                        >
                          <span
                            className="absolute inset-y-0 left-0 w-1"
                            style={{ backgroundColor: board.color }}
                          />
                          <span
                            className="flex size-9 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold text-white"
                            style={{ backgroundColor: board.color }}
                          >
                            {board.title.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/board/${board.id}`}
                              className="block truncate text-sm font-semibold text-slate-800 transition-colors after:absolute after:inset-0 after:rounded-lg group-hover:text-brand-700"
                            >
                              {board.title}
                            </Link>
                            <p className="text-xs text-slate-500">
                              {board._count?.statuses || 0} statuses
                            </p>
                          </div>

                          <div className="relative z-10 flex shrink-0 items-center gap-0.5">
                            {canManage && (
                              <>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => openEditBoardModal(board)}
                                  title="Edit board"
                                  aria-label={`Edit board ${board.title}`}
                                  className="size-7 text-slate-400 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 [&_svg]:size-3.5"
                                >
                                  <Pencil size={14} />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => archiveBoard(board)}
                                  disabled={deletingBoardId === board.id}
                                  title="Arsipkan board"
                                  aria-label={`Arsipkan board ${board.title}`}
                                  className="size-7 text-slate-400 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 [&_svg]:size-3.5"
                                >
                                  {deletingBoardId === board.id ? (
                                    <Loader2
                                      size={14}
                                      className="animate-spin"
                                    />
                                  ) : (
                                    <Archive size={14} />
                                  )}
                                </Button>
                              </>
                            )}
                            <ArrowRight
                              size={14}
                              className="ml-0.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedWorkspaceId(ws.id);
                        setShowBoardModal(true);
                      }}
                      className="flex w-full flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 py-7 text-center transition hover:border-brand-300 hover:bg-brand-50/40"
                    >
                      <LayoutGrid size={22} className="text-slate-300" />
                      <p className="mt-2 text-sm text-slate-500">
                        Belum ada board. Tambahkan board pertama di workspace
                        ini.
                      </p>
                      <span className="mt-0.5 text-xs font-medium text-brand-600">
                        Buat board pertama
                      </span>
                    </button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal: Buat Board */}
      <Modal
        open={showBoardModal}
        onClose={() => setShowBoardModal(false)}
        title="Buat Board Baru"
        size="sm"
      >
        <form onSubmit={createBoard}>
          <TextField
            label="Judul Board"
            value={newBoard.title}
            onChange={(e) => setNewBoard({ ...newBoard, title: e.target.value })}
            placeholder="Sprint 1"
          />
          <div className="mb-3">
            <Label htmlFor="board-color">Warna</Label>
            <Input
              id="board-color"
              type="color"
              value={newBoard.color}
              onChange={(e) =>
                setNewBoard({ ...newBoard, color: e.target.value })
              }
              className="h-10 w-20 cursor-pointer p-1"
            />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setShowBoardModal(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="success">Buat</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Edit Board */}
      <Modal
        open={!!editingBoard}
        onClose={() => setEditingBoard(null)}
        title="Edit Board"
        size="sm"
      >
        <form onSubmit={saveEditBoard}>
          <TextField
            label="Judul Board"
            value={editBoardForm.title}
            onChange={(e) =>
              setEditBoardForm({ ...editBoardForm, title: e.target.value })
            }
            placeholder="Sprint 1"
          />
          <div className="mb-3">
            <Label htmlFor="edit-board-color">Warna</Label>
            <div className="flex items-center gap-3">
              <Input
                id="edit-board-color"
                type="color"
                value={editBoardForm.color}
                onChange={(e) =>
                  setEditBoardForm({ ...editBoardForm, color: e.target.value })
                }
                className="h-10 w-20 cursor-pointer p-1"
              />
              <span className="text-xs text-slate-500">
                Warna dipakai di card board ini pada Dashboard.
              </span>
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setEditingBoard(null)}
            >
              Batal
            </Button>
            <Button type="submit" variant="success" loading={editBoardSaving}>
              Simpan
            </Button>
          </div>
        </form>
      </Modal>

      <GiteaRepoModal
        open={!!giteaRepoWorkspace}
        workspace={giteaRepoWorkspace}
        onClose={() => setGiteaRepoWorkspace(null)}
        onChanged={fetchWorkspaces}
      />

    </PageContainer>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const currentPath = usePage().url.split(/[?#]/)[0];
  const dashboardPath = getDashboardPath(user?.role?.name);
  const isAdminRole =
    !!user &&
    user.role?.name !== "super_admin" &&
    user.role?.name !== "member";
  const isWorkspacePath = isAdminRole && currentPath === "/admin/workspace";
  const isAllowedPath = currentPath === dashboardPath || isWorkspacePath;

  React.useEffect(() => {
    if (user && !isAllowedPath) {
      router.visit(dashboardPath, { replace: true });
    }
  }, [dashboardPath, isAllowedPath, user]);

  if (!user || !isAllowedPath) {
    return <Spinner size="lg" className="h-64" />;
  }

  if (user.role?.name === "super_admin") {
    return <SuperAdminDashboard />;
  }

  if (user.role?.name === "member") {
    return <MemberDashboard />;
  }

  if (isWorkspacePath) {
    return <WorkspaceDashboard />;
  }

  return <AdminDashboard />;
}
