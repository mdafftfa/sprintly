"use client";

import * as React from "react";
import { Link, router, usePage } from "@inertiajs/react";
import {
  Archive,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  LayoutGrid,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { joinCounts } from "@/lib/join-counts";
import { useAuth } from "@/contexts/auth-context";
import { getDashboardPath } from "@/lib/dashboard-path";
import { GiteaRepoModal } from "@/components/dashboard/gitea-repo-modal";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { MemberDashboard } from "@/components/dashboard/member-dashboard";
import { SuperAdminDashboard } from "@/components/dashboard/super-admin-dashboard";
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
import { EmptyState } from "@/components/layout/empty-state";
import type { Board, Workspace } from "@/types";

const MONTH_LABELS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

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
  const confirm = useConfirm();

  const [workspaces, setWorkspaces] = React.useState<Workspace[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [fetching, setFetching] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [meta, setMeta] = React.useState({
    currentPage: 1,
    lastPage: 1,
    perPage: 10,
    total: 0,
    totalAll: 0,
  });
  const [filterOptions, setFilterOptions] = React.useState<{
    organizations: string[];
    years: string[];
  }>({ organizations: [], years: [] });
  const [syncDone, setSyncDone] = React.useState(false);

  // --- Pencarian & filter ---
  const [query, setQuery] = React.useState("");
  const [searchTerm, setSearchTerm] = React.useState("");
  const [orgFilter, setOrgFilter] = React.useState("all");
  const [yearFilter, setYearFilter] = React.useState("all");
  const [monthFilter, setMonthFilter] = React.useState("all");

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
    setFetching(true);
    try {
      const params: Record<string, string> = { page: String(page) };

      if (searchTerm) {
        params.search = searchTerm;
      }

      if (orgFilter !== "all") {
        params.organization = orgFilter;
      }

      if (yearFilter !== "all") {
        params.year = yearFilter;
      }

      if (monthFilter !== "all") {
        params.month = monthFilter;
      }

      const { data } = await api.get<{
        workspaces: Workspace[];
        meta: {
          currentPage: number;
          lastPage: number;
          perPage: number;
          total: number;
          totalAll: number;
        };
        filters: { organizations: string[]; years: string[] };
      }>("/workspaces", { params });

      setWorkspaces(data.workspaces);
      setMeta(data.meta);
      setFilterOptions(data.filters);

      if (
        data.workspaces.length === 0 &&
        data.meta.currentPage > 1 &&
        data.meta.lastPage >= 1
      ) {
        setPage(data.meta.lastPage);
      }
    } catch {
      toast.error("Gagal memuat workspaces");
    } finally {
      setFetching(false);
      setLoading(false);
    }
  }, [page, searchTerm, orgFilter, yearFilter, monthFilter]);

  React.useEffect(() => {
    // Repo Gitea disinkronkan otomatis menjadi workspace (idempoten). Kalau
    // sync gagal, daftar workspace tetap dimuat seperti biasa.
    api
      .post("/workspaces/sync-gitea")
      .catch(() => undefined)
      .finally(() => setSyncDone(true));
  }, []);

  React.useEffect(() => {
    if (!syncDone) return;
    void fetchWorkspaces();
  }, [syncDone, fetchWorkspaces]);

  React.useEffect(() => {
    const timeout = setTimeout(() => {
      setSearchTerm(query.trim());
      setPage(1);
    }, 300);

    return () => clearTimeout(timeout);
  }, [query]);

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
      !(await confirm({
        title: `Arsipkan board "${board.title}"?`,
        tone: "default",
        confirmLabel: "Arsipkan board",
        description: contents
          ? `Board ini berisi ${contents}. Semuanya dipindahkan ke arsip dan bisa dipulihkan kapan saja dari tombol Arsip.${
              hasGiteaLinks
                ? " Tautan ke issue Gitea ikut tersimpan selama board diarsipkan."
                : ""
            }`
          : "Board beserta kolom dan card di dalamnya dipindahkan ke arsip, bukan dihapus. Kamu bisa memulihkannya dari tombol Arsip.",
      }))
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

  const orgOptions = filterOptions.organizations;
  const yearOptions = filterOptions.years;

  const hasSearch = query.trim().length > 0;
  const isFilterActive =
    orgFilter !== "all" ||
    yearFilter !== "all" ||
    monthFilter !== "all" ||
    hasSearch;

  const resetFilters = () => {
    setOrgFilter("all");
    setYearFilter("all");
    setMonthFilter("all");
    setQuery("");
    setSearchTerm("");
    setPage(1);
  };

  const firstName = user?.name?.trim().split(/\s+/)[0] || "kamu";
  const activeOrgLabel = orgFilter !== "all" ? orgFilter : null;
  const activeYearLabel = yearFilter !== "all" ? yearFilter : null;
  const activeMonthLabel =
    monthFilter !== "all" ? (MONTH_LABELS[Number(monthFilter) - 1] ?? null) : null;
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

      {meta.totalAll > 0 && (
        <div className="mb-5 rounded-2xl border border-border bg-card p-3 shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)] sm:p-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_10rem_8rem_8rem_auto] xl:items-end">
            <div>
              <label
                htmlFor="workspace-search"
                className="mb-1 block text-xs font-medium text-slate-500"
              >
                Cari
              </label>
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                />
                <Input
                  id="workspace-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Nama workspace, repo, atau board..."
                  className="pr-9 pl-9"
                />
                {hasSearch && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                    aria-label="Bersihkan pencarian"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="workspace-org-filter"
                className="mb-1 block text-xs font-medium text-slate-500"
              >
                Organisasi
              </label>
              <NativeSelect
                id="workspace-org-filter"
                value={orgFilter}
                onChange={(e) => {
                  setOrgFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full text-sm"
              >
                <option value="all">Semua organisasi</option>
                {orgOptions.map((org) => (
                  <option key={org} value={org}>
                    {org}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div>
              <label
                htmlFor="workspace-year-filter"
                className="mb-1 block text-xs font-medium text-slate-500"
              >
                Tahun
              </label>
              <NativeSelect
                id="workspace-year-filter"
                value={yearFilter}
                onChange={(e) => {
                  setYearFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full text-sm"
              >
                <option value="all">Semua tahun</option>
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div>
              <label
                htmlFor="workspace-month-filter"
                className="mb-1 block text-xs font-medium text-slate-500"
              >
                Bulan
              </label>
              <NativeSelect
                id="workspace-month-filter"
                value={monthFilter}
                onChange={(e) => {
                  setMonthFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full text-sm"
              >
                <option value="all">Semua bulan</option>
                {MONTH_LABELS.map((label, index) => (
                  <option key={label} value={String(index + 1)}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="sm:col-span-2 xl:col-span-1 xl:justify-self-end">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={resetFilters}
                disabled={!isFilterActive}
                className="w-full gap-1.5 sm:w-auto"
              >
                <RotateCcw size={13} /> Reset filter
              </Button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border/70 pt-2.5 text-xs text-slate-500">
            <span>
              Menampilkan <strong>{workspaces.length}</strong> dari{" "}
              {meta.totalAll} workspace
              {isFilterActive ? (
                <span className="text-slate-400"> ({meta.total} cocok)</span>
              ) : null}
            </span>
            {activeOrgLabel ? (
              <span className="rounded-full bg-secondary px-2 py-0.5">
                Organisasi: {activeOrgLabel}
              </span>
            ) : null}
            {activeYearLabel ? (
              <span className="rounded-full bg-secondary px-2 py-0.5">
                Tahun: {activeYearLabel}
              </span>
            ) : null}
            {activeMonthLabel ? (
              <span className="rounded-full bg-secondary px-2 py-0.5">
                Bulan: {activeMonthLabel}
              </span>
            ) : null}
            {hasSearch ? (
              <span className="max-w-56 truncate rounded-full bg-secondary px-2 py-0.5">
                Pencarian: “{query.trim()}”
              </span>
            ) : null}
          </div>
        </div>
      )}

      {meta.totalAll === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-card/60 px-6 py-16 text-center">
          <span className="grid h-12 w-16 place-items-center rounded-xl border border-border bg-paper">
            <BrandLogo variant="mark" alt="" className="h-7 w-auto" />
          </span>
          <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">
            Belum ada workspace
          </h2>
          <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">
            Workspace dibuat otomatis dari repo Gitea yang terhubung. Hubungi
            Superadmin jika repo belum muncul di sini.
          </p>
        </div>
      ) : workspaces.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Tidak ada workspace yang cocok"
          description={
            query.trim()
              ? `Tidak ada workspace atau board yang cocok dengan "${query.trim()}".`
              : "Coba ubah atau reset filter yang dipilih."
          }
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={resetFilters}
            >
              Reset filter
            </Button>
          }
          className="rounded-2xl border border-dashed border-slate-300 bg-card/60"
        />
      ) : (
        <div className="space-y-5" aria-busy={fetching}>
          {workspaces.map((ws) => {
            const canManage = ws.role === "owner" || ws.role === "admin";
            const totalBoards = ws._count?.boards ?? ws.boards?.length ?? 0;
            const shownBoards = ws.boards?.length ?? 0;
            const repo = ws.giteaRepoOwner
              ? `${ws.giteaRepoOwner}/${ws.giteaRepoName || ""}`
              : null;
            return (
              <Card
                key={ws.id}
                id={`workspace-card-${ws.id}`}
                className="gap-0 overflow-hidden p-0 transition-[border-color,box-shadow] hover:border-slate-300 hover:shadow-[0_6px_24px_-16px_rgba(26,10,46,0.35)]"
              >
                <div className="flex flex-col gap-4 border-b border-border/70 bg-linear-to-b from-white to-paper/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3.5">
                    {ws.giteaRepoAvatarUrl ? (
                      <img
                        src={ws.giteaRepoAvatarUrl}
                        alt=""
                        className="size-11 shrink-0 rounded-xl border border-border object-cover shadow-[0_2px_8px_-4px_rgba(26,10,46,0.35)]"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 font-display text-sm font-semibold text-brand-700 ring-1 ring-brand-100">
                        {initialsOf(ws.name)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h2 className="truncate font-display text-[17px] leading-tight font-semibold text-slate-900">
                          <Link
                            href={`/workspace/${ws.id}/profile`}
                            className="transition-colors hover:text-brand-700 hover:underline"
                            title={`Lihat profile workspace ${ws.name}`}
                          >
                            {ws.name}
                          </Link>
                        </h2>
                        {ws.giteaDefaultBranch ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-200/70 bg-emerald-50/60 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
                            title="Branch default repo Gitea"
                          >
                            <GitBranch size={11} /> {ws.giteaDefaultBranch}
                          </span>
                        ) : null}
                      </div>
                      {ws.description && (
                        <p className="mt-1 line-clamp-2 max-w-2xl text-[13px] leading-5 text-slate-500">
                          {ws.description}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-slate-500">
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-white px-2 py-0.5"
                          title={
                            ws.matchedBoardsOnly
                              ? `${shownBoards} dari ${totalBoards} board cocok dengan pencarian`
                              : `${totalBoards} board`
                          }
                        >
                          <LayoutGrid size={13} />{" "}
                          {ws.matchedBoardsOnly
                            ? `${shownBoards}/${totalBoards}`
                            : totalBoards}{" "}
                          Boards
                        </span>
                        <Link
                          href={`/workspace/${ws.id}/archive`}
                          title="Board & card yang dihapus tersimpan di arsip"
                          className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-white px-2 py-0.5 transition-colors hover:border-brand-200 hover:text-brand-700"
                        >
                          <Archive size={13} />{" "}
                          {(ws._count?.archivedBoards ?? 0) +
                            (ws._count?.archivedCards ?? 0)}{" "}
                          Archives
                        </Link>
                        {ws.giteaRepoOwner && ws.giteaRepoUrl ? (
                          <a
                            href={ws.giteaRepoUrl}
                            target="_blank"
                            rel="noreferrer"
                            title={ws.giteaRepoUrl}
                            className="inline-flex min-w-0 items-center gap-1 rounded-full border border-emerald-200/70 bg-emerald-50/60 px-2 py-0.5 text-emerald-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50"
                          >
                            <GitBranch size={13} className="shrink-0" />
                            <span className="max-w-56 truncate">
                              {repo}
                            </span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setGiteaRepoWorkspace(ws)}
                            className="inline-flex min-w-0 items-center gap-1 rounded-full border border-border/70 bg-white px-2 py-0.5 transition-colors hover:border-brand-200 hover:text-brand-700"
                          >
                            <GitBranch size={13} className="shrink-0" />
                            <span className="max-w-56 truncate">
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
                    <Button
                      variant="success"
                      size="sm"
                      onClick={() => {
                        setSelectedWorkspaceId(ws.id);
                        setShowBoardModal(true);
                      }}
                      className="gap-1.5"
                    >
                      <Plus size={14} /> Tambah board
                    </Button>
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  {ws.matchedBoardsOnly ? (
                    <p className="mb-2 text-[11px] text-slate-500">
                      Hanya menampilkan board yang cocok dengan pencarian.
                    </p>
                  ) : null}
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
                              {board._count?.statuses || 0} kolom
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

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)]">
            <p className="text-xs text-slate-500">
              Total {meta.total} workspace
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={meta.currentPage <= 1 || fetching}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="gap-1"
              >
                <ChevronLeft size={13} /> Sebelumnya
              </Button>
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                Halaman {meta.currentPage} / {meta.lastPage}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={meta.currentPage >= meta.lastPage || fetching}
                onClick={() => setPage((current) => current + 1)}
                className="gap-1"
              >
                Berikutnya <ChevronRight size={13} />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Buat Board */}
      <Modal
        open={showBoardModal}
        onClose={() => setShowBoardModal(false)}
        title="Buat board baru"
        size="sm"
      >
        <form onSubmit={createBoard}>
          <TextField
            label="Judul board"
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
            <Button type="submit" variant="success">Buat board</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Edit Board */}
      <Modal
        open={!!editingBoard}
        onClose={() => setEditingBoard(null)}
        title="Edit board"
        size="sm"
      >
        <form onSubmit={saveEditBoard}>
          <TextField
            label="Judul board"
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
  const isMemberRole = user?.role?.name === "member";
  const isWorkspacePath =
    (isAdminRole && currentPath === "/admin/workspace") ||
    (isMemberRole && currentPath === "/member/workspace") ||
    (user?.role?.name === "super_admin" &&
      currentPath === "/superadmin/workspace");
  const isAllowedPath = currentPath === dashboardPath || isWorkspacePath;

  React.useEffect(() => {
    if (user && !isAllowedPath) {
      router.visit(dashboardPath, { replace: true });
    }
  }, [dashboardPath, isAllowedPath, user]);

  if (!user || !isAllowedPath) {
    return <Spinner size="lg" className="h-64" />;
  }

  if (isWorkspacePath) {
    return <WorkspaceDashboard />;
  }

  if (user.role?.name === "super_admin") {
    return <SuperAdminDashboard />;
  }

  if (isMemberRole) {
    return <MemberDashboard />;
  }

  return <AdminDashboard />;
}
