"use client";

import * as React from "react";
import { Link, router } from "@inertiajs/react";
import {
  Archive,
  ArrowRight,
  BookOpen,
  FolderKanban,
  GitBranch,
  LayoutGrid,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { joinCounts } from "@/lib/join-counts";
import { useAuth } from "@/contexts/auth-context";
import { useDebounce } from "@/hooks/use-debounce";
import { useWorkspaceMembers } from "@/hooks/use-workspace-members";
import { ArchiveModal } from "@/components/dashboard/archive-modal";
import { GiteaRepoModal } from "@/components/dashboard/gitea-repo-modal";
import {
  StatDetailModal,
  type StatDetailType,
} from "@/components/dashboard/stat-detail-modal";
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
import { UserAvatar } from "@/components/ui/avatar";
import {
  PageContainer,
  PageHeader,
} from "@/components/layout/page-container";
import type { Board, Role, User, Workspace } from "@/types";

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

function StatCard({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  value: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className="group relative flex flex-col gap-3 bg-card px-5 py-4 text-left transition-colors outline-none hover:bg-brand-50/60 focus-visible:bg-brand-50/60 sm:px-6 sm:py-5"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-[11px] text-slate-500">
          {label}
        </span>
        <Icon
          size={15}
          className="shrink-0 text-slate-400 transition-colors group-hover:text-brand-600"
        />
      </span>
      <span className="font-display text-[1.75rem] leading-none font-semibold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
        {value}
      </span>
      <ArrowRight
        size={14}
        className="absolute right-5 bottom-4 text-slate-300 opacity-0 transition group-hover:translate-x-0.5 group-hover:text-brand-600 group-hover:opacity-100 group-focus-visible:opacity-100 sm:right-6"
        aria-hidden="true"
      />
    </button>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();

  const [workspaces, setWorkspaces] = React.useState<Workspace[]>([]);
  const [loading, setLoading] = React.useState(true);

  // --- Pencarian & filter ---
  const [query, setQuery] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [repoFilter, setRepoFilter] = React.useState("all");
  const [detailType, setDetailType] = React.useState<StatDetailType | null>(
    null,
  );

  const [showWorkspaceModal, setShowWorkspaceModal] = React.useState(false);
  const [showBoardModal, setShowBoardModal] = React.useState(false);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = React.useState<
    string | null
  >(null);
  const [newWorkspace, setNewWorkspace] = React.useState({
    name: "",
    description: "",
  });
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

  // --- Arsip workspace ---
  const [archiveWorkspace, setArchiveWorkspace] =
    React.useState<Workspace | null>(null);

  // --- Repo Gitea workspace ---
  const [giteaRepoWorkspace, setGiteaRepoWorkspace] =
    React.useState<Workspace | null>(null);

  // --- Edit workspace ---
  const [showEditModal, setShowEditModal] = React.useState(false);
  const [editingWorkspace, setEditingWorkspace] =
    React.useState<Workspace | null>(null);
  const [editForm, setEditForm] = React.useState({ name: "", description: "" });
  const [editSaving, setEditSaving] = React.useState(false);

  // --- Kelola / invite member ---
  const [showMembersModal, setShowMembersModal] = React.useState(false);
  const [membersWorkspace, setMembersWorkspace] =
    React.useState<Workspace | null>(null);
  const {
    owner: ownerInfo,
    members,
    loading: membersLoading,
    reload: reloadMembers,
  } = useWorkspaceMembers(membersWorkspace?.id);
  const [inviteForm, setInviteForm] = React.useState<{
    email: string;
    role: "member" | "admin";
  }>({ email: "", role: "member" });
  const [inviting, setInviting] = React.useState(false);
  const [removingUserId, setRemovingUserId] = React.useState<string | null>(
    null,
  );

  // --- Autocomplete pencarian user buat invite ---
  const [inviteQuery, setInviteQuery] = React.useState("");
  const debouncedInviteQuery = useDebounce(inviteQuery, 300);
  const [inviteResults, setInviteResults] = React.useState<User[]>([]);
  const [searchingInvite, setSearchingInvite] = React.useState(false);
  const [showInviteDropdown, setShowInviteDropdown] = React.useState(false);

  // --- Hapus workspace ---
  const [deletingWorkspaceId, setDeletingWorkspaceId] = React.useState<
    string | null
  >(null);
  const highlightTimerRef = React.useRef<number | null>(null);
  const [highlightedWorkspaceId, setHighlightedWorkspaceId] = React.useState<
    string | null
  >(null);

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
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  const createWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/workspaces", newWorkspace);
      toast.success("Workspace dibuat!");
      setShowWorkspaceModal(false);
      setNewWorkspace({ name: "", description: "" });
      fetchWorkspaces();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal membuat workspace"));
    }
  };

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
      lists: number;
      cards: number;
      linkedIssues: number;
      linkedChecklistItems: number;
    } | null = null;
    try {
      const { data } = await api.get<{
        impact: {
          lists: number;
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
          ["kolom", impact.lists],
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

  // --- Edit workspace handlers ---
  const openEditModal = (ws: Workspace) => {
    setEditingWorkspace(ws);
    setEditForm({ name: ws.name, description: ws.description || "" });
    setShowEditModal(true);
  };

  const saveEditWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWorkspace) return;
    setEditSaving(true);
    try {
      await api.patch(`/workspaces/${editingWorkspace.id}`, editForm);
      toast.success("Workspace diperbarui!");
      setShowEditModal(false);
      setEditingWorkspace(null);
      fetchWorkspaces();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal memperbarui workspace"));
    } finally {
      setEditSaving(false);
    }
  };

  // --- Delete workspace handler ---
  const deleteWorkspace = async (ws: Workspace) => {
    let impact: {
      boards: number;
      lists: number;
      cards: number;
      members: number;
      giteaRepo: string | null;
    } | null = null;
    try {
      const { data } = await api.get<{
        impact: {
          boards: number;
          lists: number;
          cards: number;
          members: number;
          giteaRepo: string | null;
        };
      }>(`/workspaces/${ws.id}/impact`);
      impact = data.impact;
    } catch {
      // pakai peringatan umum
    }

    const contents = impact
      ? joinCounts([
          ["board", impact.boards],
          ["kolom", impact.lists],
          ["card", impact.cards],
          ["member", impact.members],
        ])
      : null;

    const description = contents
      ? [
          `Workspace ini berisi ${contents}.`,
          impact?.giteaRepo
            ? `Koneksi ke repo Gitea ${impact.giteaRepo} juga diputuskan (issue di Gitea tidak terhapus).`
            : null,
          "Tindakan ini tidak bisa dibatalkan.",
        ]
          .filter(Boolean)
          .join(" ")
      : "Semua board, list, dan card di dalamnya akan ikut terhapus permanen. Tindakan ini tidak bisa dibatalkan.";

    if (!confirm(`Hapus workspace "${ws.name}"? ${description}`)) return;

    setDeletingWorkspaceId(ws.id);
    try {
      await api.delete(`/workspaces/${ws.id}`);
      toast.success("Workspace dihapus");
      setWorkspaces((prev) => prev.filter((w) => w.id !== ws.id));
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal menghapus workspace"));
    } finally {
      setDeletingWorkspaceId(null);
    }
  };

  // --- Members handlers ---
  const openMembersModal = (ws: Workspace) => {
    setMembersWorkspace(ws);
    setShowMembersModal(true);
    setInviteForm({ email: "", role: "member" });
    setInviteQuery("");
    setInviteResults([]);
    setShowInviteDropdown(false);
  };

  // Autocomplete: cari user terdaftar yang cocok tiap kali query (sudah
  // di-debounce) berubah
  React.useEffect(() => {
    if (
      !membersWorkspace ||
      !debouncedInviteQuery.trim() ||
      debouncedInviteQuery.trim().length < 2
    ) {
      setInviteResults([]);
      return;
    }
    let active = true;
    setSearchingInvite(true);
    api
      .get<{ users: User[] }>(
        `/workspaces/${membersWorkspace.id}/members/search`,
        { params: { q: debouncedInviteQuery.trim() } },
      )
      .then(({ data }) => {
        if (active) setInviteResults(data.users);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSearchingInvite(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedInviteQuery, membersWorkspace]);

  const selectInviteCandidate = (candidate: User) => {
    setInviteForm({ ...inviteForm, email: candidate.email });
    setInviteQuery(`${candidate.name} (${candidate.email})`);
    setShowInviteDropdown(false);
  };

  const inviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!membersWorkspace || !inviteForm.email) return;
    setInviting(true);
    try {
      await api.post(`/workspaces/${membersWorkspace.id}/members`, inviteForm);
      toast.success("Undangan terkirim! Menunggu member menerima.");
      setInviteForm({ email: "", role: "member" });
      setInviteQuery("");
      await reloadMembers();
      fetchWorkspaces();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal menambahkan member"));
    } finally {
      setInviting(false);
    }
  };

  const removeMember = async (targetUserId: string) => {
    if (!membersWorkspace) return;
    const isSelf = targetUserId === user?.id;
    const target = members.find((m) => m.userId === targetUserId);
    const message = isSelf
      ? "Keluar dari workspace ini? Kamu akan kehilangan akses ke semua board di workspace ini."
      : target?.status === "pending"
        ? `Batalkan undangan untuk ${target?.user?.name || "user ini"}?`
        : `Keluarkan ${target?.user?.name || "member ini"} dari workspace?`;

    if (!confirm(message)) return;
    setRemovingUserId(targetUserId);
    try {
      await api.delete(
        `/workspaces/${membersWorkspace.id}/members/${targetUserId}`,
      );
      toast.success("Member dikeluarkan");
      await reloadMembers();
      fetchWorkspaces();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal mengeluarkan member"));
    } finally {
      setRemovingUserId(null);
    }
  };

  // --- Statistik ---
  const stats = React.useMemo(
    () => ({
      workspaces: workspaces.length,
      boards: workspaces.reduce((sum, ws) => sum + (ws.boards?.length || 0), 0),
      members: workspaces.reduce(
        (sum, ws) => sum + (ws._count?.members || 0),
        0,
      ),
      gitea: workspaces.filter((ws) => ws.giteaRepoOwner).length,
    }),
    [workspaces],
  );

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

  const handleSelectWorkspace = (ws: Workspace) => {
    setDetailType(null);
    setHighlightedWorkspaceId(ws.id);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(
      () => setHighlightedWorkspaceId(null),
      1500,
    );
    window.setTimeout(() => {
      document
        .getElementById(`workspace-card-${ws.id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  };

  React.useEffect(
    () => () => {
      if (highlightTimerRef.current)
        window.clearTimeout(highlightTimerRef.current);
    },
    [],
  );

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
    <PageContainer className="py-8 sm:py-10">
      <PageHeader
        title={`Halo, ${firstName}`}
        description="Kelola workspace dan board kamu di satu tempat."
        aside={
          <p className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="size-1.5 rounded-full bg-signal" aria-hidden="true" />
            {today}
          </p>
        }
        actions={
          <Button onClick={() => setShowWorkspaceModal(true)}>
            <Plus size={16} /> Workspace baru
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border shadow-[0_10px_30px_-24px_rgba(23,33,28,0.35)] lg:grid-cols-4">
        <StatCard
          icon={FolderKanban}
          label="Workspace"
          value={stats.workspaces}
          onClick={() => setDetailType("workspace")}
        />
        <StatCard
          icon={LayoutGrid}
          label="Board"
          value={stats.boards}
          onClick={() => setDetailType("board")}
        />
        <StatCard
          icon={Users}
          label="Member"
          value={stats.members}
          onClick={() => setDetailType("member")}
        />
        <StatCard
          icon={GitBranch}
          label="Repo Gitea"
          value={stats.gitea}
          onClick={() => setDetailType("repo")}
        />
      </div>

      {workspaces.length > 0 && (
        <div className="mb-5 flex flex-col gap-2 rounded-2xl border border-border bg-card p-3 shadow-[0_10px_30px_-24px_rgba(23,33,28,0.35)] sm:flex-row sm:flex-wrap sm:items-center">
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
            Workspace adalah tempat board dan tim kamu berkumpul. Buat yang
            pertama untuk mulai mengelola tugas.
          </p>
          <Button onClick={() => setShowWorkspaceModal(true)} className="mt-5">
            <Plus size={16} /> Buat workspace
          </Button>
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
                className={`gap-0 overflow-hidden p-0 transition-[border-color,box-shadow] hover:border-slate-300 hover:shadow-[0_6px_24px_-16px_rgba(8,60,48,0.35)] ${
                  highlightedWorkspaceId === ws.id
                    ? "ring-2 ring-brand-500/70"
                    : ""
                }`}
              >
                <div className="flex flex-col gap-4 border-b border-border/70 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3.5">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-display text-sm font-semibold text-brand-700 ring-1 ring-brand-100">
                      {initialsOf(ws.name)}
                    </div>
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
                        <button
                          type="button"
                          onClick={() => openMembersModal(ws)}
                          className="flex items-center gap-1 rounded py-1 transition hover:text-brand-600"
                        >
                          <Users size={14} /> {ws._count?.members || 0} members
                        </button>
                        <span className="flex items-center gap-1">
                          <LayoutGrid size={14} /> {ws._count?.boards || 0}{" "}
                          boards
                        </span>
                        <button
                          type="button"
                          onClick={() => setArchiveWorkspace(ws)}
                          title="Board & card yang dihapus tersimpan di arsip"
                          className="flex items-center gap-1 rounded py-1 transition hover:text-brand-600"
                        >
                          <Archive size={14} /> Arsip
                        </button>
                        <button
                          type="button"
                          onClick={() => setGiteaRepoWorkspace(ws)}
                          className="flex min-w-0 items-center gap-1 rounded py-1 transition hover:text-brand-600"
                        >
                          <GitBranch
                            size={14}
                            className={
                              ws.giteaRepoOwner ? "text-emerald-500" : ""
                            }
                          />
                          <span className="max-w-[14rem] truncate">
                            {repo || "Belum terhubung ke Gitea"}
                          </span>
                        </button>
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
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openMembersModal(ws)}
                      >
                        <UserPlus size={14} /> Member
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSelectedWorkspaceId(ws.id);
                        setShowBoardModal(true);
                      }}
                    >
                      <Plus size={14} /> Board
                    </Button>
                    {canManage && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditModal(ws)}
                        title="Edit workspace"
                        className="size-8 text-slate-400 [&_svg]:size-3.5"
                      >
                        <Pencil size={14} />
                      </Button>
                    )}
                    {ws.role === "owner" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteWorkspace(ws)}
                        disabled={deletingWorkspaceId === ws.id}
                        title="Hapus workspace"
                        className="size-8 text-slate-400 hover:bg-red-50 hover:text-red-600 [&_svg]:size-3.5"
                      >
                        {deletingWorkspaceId === ws.id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Trash2 size={14} />
                        )}
                      </Button>
                    )}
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
                              {board._count?.lists || 0} lists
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

      {/* Modal: Buat Workspace */}
      <Modal
        open={showWorkspaceModal}
        onClose={() => setShowWorkspaceModal(false)}
        title="Buat Workspace Baru"
        size="sm"
      >
        <form onSubmit={createWorkspace}>
          <TextField
            label="Nama Workspace"
            value={newWorkspace.name}
            onChange={(e) =>
              setNewWorkspace({ ...newWorkspace, name: e.target.value })
            }
            placeholder="Tim Development"
          />
          <TextField
            label="Deskripsi (opsional)"
            value={newWorkspace.description}
            onChange={(e) =>
              setNewWorkspace({ ...newWorkspace, description: e.target.value })
            }
            placeholder="Deskripsi singkat..."
          />
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setShowWorkspaceModal(false)}
            >
              Batal
            </Button>
            <Button type="submit">Buat</Button>
          </div>
        </form>
      </Modal>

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
            <Button type="submit">Buat</Button>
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
            <Button type="submit" loading={editBoardSaving}>
              Simpan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Edit Workspace */}
      <Modal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Edit Workspace"
        size="sm"
      >
        <form onSubmit={saveEditWorkspace}>
          <TextField
            label="Nama Workspace"
            value={editForm.name}
            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            placeholder="Tim Development"
          />
          <TextField
            label="Deskripsi (opsional)"
            value={editForm.description}
            onChange={(e) =>
              setEditForm({ ...editForm, description: e.target.value })
            }
            placeholder="Deskripsi singkat..."
          />
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setShowEditModal(false)}
            >
              Batal
            </Button>
            <Button type="submit" loading={editSaving}>
              Simpan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Kelola Member */}
      <Modal
        open={showMembersModal}
        onClose={() => setShowMembersModal(false)}
        title={`Member — ${membersWorkspace?.name || ""}`}
      >
        {membersLoading ? (
          <Spinner size="md" className="py-6" />
        ) : (
          <div>
            <div className="mb-4 space-y-2">
              {ownerInfo && (
                <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-2.5">
                  <UserAvatar
                    name={ownerInfo.name}
                    src={ownerInfo.avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-700">
                      {ownerInfo.name}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {ownerInfo.email}
                    </p>
                  </div>
                  <Badge color={ROLE_BADGE_COLOR.owner}>
                    {ROLE_LABEL.owner}
                  </Badge>
                </div>
              )}
              {members.map((m) => (
                <div
                  key={m.userId}
                  className="flex items-center gap-3 rounded-lg border border-slate-200 p-2.5"
                >
                  <UserAvatar
                    name={m.user.name}
                    src={m.user.avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-700">
                      {m.user.name}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {m.user.email}
                    </p>
                  </div>
                  <Badge color={ROLE_BADGE_COLOR[m.role] || "slate"}>
                    {ROLE_LABEL[m.role]}
                  </Badge>
                  {m.status === "pending" && (
                    <Badge color="yellow">menunggu</Badge>
                  )}
                  {(membersWorkspace?.role === "owner" ||
                    membersWorkspace?.role === "admin" ||
                    m.userId === user?.id) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeMember(m.userId)}
                      disabled={removingUserId === m.userId}
                      className="size-6 text-red-400 hover:bg-red-50 hover:text-red-600 [&_svg]:size-3.5"
                      title={
                        m.userId === user?.id
                          ? "Keluar dari workspace"
                          : m.status === "pending"
                            ? "Batalkan undangan"
                            : "Keluarkan member"
                      }
                    >
                      {removingUserId === m.userId ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <X size={14} />
                      )}
                    </Button>
                  )}
                </div>
              ))}
              {members.length === 0 && (
                <p className="text-center text-sm text-slate-400">
                  Belum ada member selain owner.
                </p>
              )}
            </div>

            {(membersWorkspace?.role === "owner" ||
            membersWorkspace?.role === "admin") && (
              <form
                onSubmit={inviteMember}
                className="border-t border-slate-200 pt-4"
              >
                <p className="mb-2 text-xs font-medium text-slate-600">
                  Undang member baru (harus sudah punya akun)
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Input
                      type="text"
                      required
                      placeholder="Cari nama atau email..."
                      value={inviteQuery}
                      onChange={(e) => {
                        setInviteQuery(e.target.value);
                        setInviteForm({ ...inviteForm, email: "" });
                        setShowInviteDropdown(true);
                      }}
                      onFocus={() => setShowInviteDropdown(true)}
                    />
                    {showInviteDropdown && inviteQuery.trim().length >= 2 && (
                      <div className="absolute z-10 mt-1 w-full rounded-md border border-slate-200 bg-white shadow-lg">
                        {searchingInvite ? (
                          <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-400">
                            <Loader2 size={12} className="animate-spin" />{" "}
                            Mencari...
                          </div>
                        ) : inviteResults.length === 0 ? (
                          <p className="px-3 py-2 text-xs text-slate-400">
                            Tidak ada user yang cocok
                          </p>
                        ) : (
                          inviteResults.map((candidate) => (
                            <Button
                              type="button"
                              key={candidate.id}
                              variant="ghost"
                              onClick={() => selectInviteCandidate(candidate)}
                              className="h-auto w-full justify-start gap-2 rounded-none px-3 py-2 text-left text-sm font-normal"
                            >
                              <UserAvatar
                                name={candidate.name}
                                src={candidate.avatarUrl}
                                size="sm"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-medium text-slate-700">
                                  {candidate.name}
                                </p>
                                <p className="truncate text-xs text-slate-400">
                                  {candidate.email}
                                </p>
                              </div>
                            </Button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  <NativeSelect
                    value={inviteForm.role}
                    onChange={(e) =>
                      setInviteForm({
                        ...inviteForm,
                        role: e.target.value as "member" | "admin",
                      })
                    }
                    className="w-full sm:w-32"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </NativeSelect>
                  <Button
                    type="submit"
                    loading={inviting}
                    disabled={!inviteForm.email}
                  >
                    <UserPlus size={14} /> Undang
                  </Button>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Pilih user dari hasil pencarian dulu sebelum kirim undangan.
                </p>
              </form>
            )}
          </div>
        )}
      </Modal>

      <ArchiveModal
        open={!!archiveWorkspace}
        workspace={archiveWorkspace}
        canManage={
          archiveWorkspace?.role === "owner" ||
          archiveWorkspace?.role === "admin"
        }
        onClose={() => setArchiveWorkspace(null)}
        onChanged={fetchWorkspaces}
      />

      <GiteaRepoModal
        open={!!giteaRepoWorkspace}
        workspace={giteaRepoWorkspace}
        onClose={() => setGiteaRepoWorkspace(null)}
        onChanged={fetchWorkspaces}
      />

      <StatDetailModal
        key={detailType ?? "none"}
        type={detailType}
        open={Boolean(detailType)}
        onClose={() => setDetailType(null)}
        workspaces={workspaces}
        onSelectWorkspace={handleSelectWorkspace}
        onOpenBoard={(board) => {
          setDetailType(null);
          router.visit(`/board/${board.id}`);
        }}
      />
    </PageContainer>
  );
}
