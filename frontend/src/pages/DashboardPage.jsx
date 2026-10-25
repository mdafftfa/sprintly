// src/pages/DashboardPage.jsx
import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Plus,
  FolderKanban,
  Users,
  LayoutGrid,
  Pencil,
  Trash2,
  UserPlus,
  GitBranch,
  Link2,
  X,
  Loader2,
  Search,
  ArrowRight,
  FileText,
  Check,
  Archive,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Input from "../components/ui/Input";
import Skeleton from "../components/ui/Skeleton";
import Avatar from "../components/ui/Avatar";
import Badge from "../components/ui/Badge";
import toast from "react-hot-toast";
import { useWorkspaceMembers } from "../hooks/useWorkspaceMembers";
import { useDebounce } from "../hooks/useDebounce";
import { useConfirm } from "../contexts/ConfirmContext";
import { joinCounts } from "../utils/joinCounts";
import StatDetailModal from "../components/dashboard/StatDetailModal";
import ArchiveModal from "../components/dashboard/ArchiveModal";

const ROLE_BADGE_COLOR = { owner: "blue", admin: "purple", member: "slate" };
const INFO_PANEL_TYPES = ["workspace", "board", "member", "repo"];

// "1 board" / "3 boards" — teks Inggris tetap dipakai supaya konsisten.
const plural = (count, singular, pluralForm) =>
  Number(count) === 1 ? singular : pluralForm;

const initialsOf = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

const STAT_TONES = {
  brand: "text-brand-600",
  purple: "text-slate-500",
  emerald: "text-slate-500",
  orange: "text-slate-500",
};

function StatCard({ icon: Icon, label, value, tone = "brand", onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className="card group flex w-full items-center gap-3 p-3.5 text-left transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 sm:p-4"
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center ${STAT_TONES[tone]}`}
      >
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-lg font-semibold leading-tight text-slate-900 sm:text-xl">
          {value}
        </p>
        <p className="truncate text-xs text-slate-500">{label}</p>
      </div>
      <ArrowRight
        size={14}
        className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500"
        aria-hidden="true"
      />
    </button>
  );
}

function IconButton({ title, className = "", children, ...props }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      className={`shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const infoParam = searchParams.get("info");
  const detailType = INFO_PANEL_TYPES.includes(infoParam) ? infoParam : null;
  const [highlightedWorkspaceId, setHighlightedWorkspaceId] = useState(null);
  const highlightTimerRef = useRef(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  // Filter dashboard: peran di workspace + status koneksi repo Gitea.
  const [roleFilter, setRoleFilter] = useState("all");
  const [repoFilter, setRepoFilter] = useState("all");

  const [showWorkspaceModal, setShowWorkspaceModal] = useState(false);
  const [showBoardModal, setShowBoardModal] = useState(false);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(null);
  const [newWorkspace, setNewWorkspace] = useState({
    name: "",
    description: "",
  });
  const [newBoard, setNewBoard] = useState({ title: "", color: "#3b82f6" });

  // --- Edit / hapus board ---
  const [editingBoard, setEditingBoard] = useState(null);
  const [editBoardForm, setEditBoardForm] = useState({
    title: "",
    color: "#3b82f6",
  });
  const [editBoardSaving, setEditBoardSaving] = useState(false);
  const [deletingBoardId, setDeletingBoardId] = useState(null);
  // Workspace yang modal Arsip-nya sedang dibuka (null = tertutup).
  const [archiveWorkspace, setArchiveWorkspace] = useState(null);

  // --- Edit workspace ---
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingWorkspace, setEditingWorkspace] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", description: "" });
  const [editSaving, setEditSaving] = useState(false);

  // --- Kelola / invite member ---
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [membersWorkspace, setMembersWorkspace] = useState(null);
  const {
    owner: ownerInfo,
    members,
    loading: membersLoading,
    reload: reloadMembers,
  } = useWorkspaceMembers(membersWorkspace?.id);
  const [inviteForm, setInviteForm] = useState({ email: "", role: "member" });
  const [inviting, setInviting] = useState(false);
  const [removingUserId, setRemovingUserId] = useState(null);

  // --- Autocomplete pencarian user buat invite ---
  const [inviteQuery, setInviteQuery] = useState("");
  const debouncedInviteQuery = useDebounce(inviteQuery, 300);
  const [inviteResults, setInviteResults] = useState([]);
  const [searchingInvite, setSearchingInvite] = useState(false);
  const [showInviteDropdown, setShowInviteDropdown] = useState(false);

  // --- Hapus workspace ---
  const [deletingWorkspaceId, setDeletingWorkspaceId] = useState(null);

  // --- Hubungkan/putuskan repo Gitea (1 workspace = 1 repo) ---
  const [showGiteaRepoModal, setShowGiteaRepoModal] = useState(false);
  const [giteaRepoWorkspace, setGiteaRepoWorkspace] = useState(null);
  const [availableRepos, setAvailableRepos] = useState([]);
  const [repoQuery, setRepoQuery] = useState("");
  const debouncedRepoQuery = useDebounce(repoQuery, 300);
  const [repoPage, setRepoPage] = useState(1);
  const [reposHasMore, setReposHasMore] = useState(false);
  const [reposLoading, setReposLoading] = useState(false);
  const [reposLoadingMore, setReposLoadingMore] = useState(false);
  const [reposError, setReposError] = useState(null);
  const [activeRepoIndex, setActiveRepoIndex] = useState(-1);
  const [selectedRepoFullName, setSelectedRepoFullName] = useState("");
  const [connectingRepo, setConnectingRepo] = useState(false);
  const [disconnectingRepo, setDisconnectingRepo] = useState(false);
  // AbortController + request id: respons lama tidak boleh menimpa hasil
  // pencarian yang lebih baru. Ref tidak menyimpan token/PAT apa pun.
  const repoAbortRef = useRef(null);
  const repoRequestIdRef = useRef(0);

  const fetchWorkspaces = async () => {
    try {
      const { data } = await api.get("/workspaces");
      const workspacesWithBoards = await Promise.all(
        data.workspaces.map(async (workspace) => {
          const { data: boardData } = await api.get("/boards", {
            params: { workspaceId: workspace.id },
          });
          return { ...workspace, boards: boardData.boards };
        }),
      );
      setWorkspaces(workspacesWithBoards);
    } catch (err) {
      toast.error("Gagal memuat workspaces");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkspaces();
  }, []);

  useEffect(() => {
    const handleInviteAccepted = () => fetchWorkspaces();
    window.addEventListener("workspace-invite-accepted", handleInviteAccepted);
    return () =>
      window.removeEventListener(
        "workspace-invite-accepted",
        handleInviteAccepted,
      );
  }, []);

  const createWorkspace = async (e) => {
    e.preventDefault();
    try {
      await api.post("/workspaces", newWorkspace);
      toast.success("Workspace dibuat!");
      setShowWorkspaceModal(false);
      setNewWorkspace({ name: "", description: "" });
      fetchWorkspaces();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal membuat workspace");
    }
  };

  const createBoard = async (e) => {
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
      toast.error(err.response?.data?.error || "Gagal membuat board");
    }
  };

  // --- Edit / hapus board handlers (admin & owner saja) ---
  const openEditBoardModal = (board) => {
    setEditingBoard(board);
    setEditBoardForm({ title: board.title, color: board.color });
  };

  const saveEditBoard = async (e) => {
    e.preventDefault();
    if (!editingBoard) return;
    setEditBoardSaving(true);
    try {
      await api.patch(`/boards/${editingBoard.id}`, editBoardForm);
      toast.success("Board diperbarui!");
      setEditingBoard(null);
      fetchWorkspaces();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal memperbarui board");
    } finally {
      setEditBoardSaving(false);
    }
  };

  const deleteBoard = async (board) => {
    // Ambil angka dampaknya dulu supaya peringatannya konkret. Kalau request-nya
    // gagal, tetap lanjut dengan peringatan umum (jangan sampai user terhalang
    // hanya karena endpoint hitungan tidak bisa diakses).
    let impact = null;
    try {
      impact = (await api.get(`/boards/${board.id}/impact`)).data.impact;
    } catch {
      /* pakai peringatan umum */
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

    const ok = await confirm({
      title: `Arsipkan board "${board.title}"?`,
      description: contents
        ? `Board ini berisi ${contents}. Semuanya dipindahkan ke arsip dan bisa dipulihkan kapan saja dari tombol Arsip.${
            hasGiteaLinks
              ? " Tautan ke issue Gitea ikut tersimpan selama board diarsipkan."
              : ""
          }`
        : "Board beserta kolom dan card di dalamnya dipindahkan ke arsip, bukan dihapus. Kamu bisa memulihkannya dari tombol Arsip.",
      confirmLabel: "Arsipkan board",
      tone: "primary",
    });
    if (!ok) return;

    setDeletingBoardId(board.id);
    try {
      await api.delete(`/boards/${board.id}`);
      toast.success("Board diarsipkan");
      fetchWorkspaces();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal mengarsipkan board");
    } finally {
      setDeletingBoardId(null);
    }
  };

  // --- Edit workspace handlers ---
  const openEditModal = (ws) => {
    setEditingWorkspace(ws);
    setEditForm({ name: ws.name, description: ws.description || "" });
    setShowEditModal(true);
  };

  const saveEditWorkspace = async (e) => {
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
      toast.error(err.response?.data?.error || "Gagal memperbarui workspace");
    } finally {
      setEditSaving(false);
    }
  };

  // --- Delete workspace handler ---
  const deleteWorkspace = async (ws) => {
    let impact = null;
    try {
      impact = (await api.get(`/workspaces/${ws.id}/impact`)).data.impact;
    } catch {
      /* pakai peringatan umum */
    }

    const contents = impact
      ? joinCounts([
          ["board", impact.boards],
          ["kolom", impact.lists],
          ["card", impact.cards],
          ["member", impact.members],
        ])
      : null;

    const ok = await confirm({
      title: `Hapus workspace "${ws.name}"?`,
      description: contents
        ? [
            `Workspace ini berisi ${contents}.`,
            impact.giteaRepo
              ? `Koneksi ke repo Gitea ${impact.giteaRepo} juga diputuskan (issue di Gitea tidak terhapus).`
              : null,
            "Tindakan ini tidak bisa dibatalkan.",
          ]
            .filter(Boolean)
            .join(" ")
        : "Semua board, list, dan card di dalamnya akan ikut terhapus permanen. Tindakan ini tidak bisa dibatalkan.",
      confirmLabel: "Hapus workspace",
    });
    if (!ok) return;

    setDeletingWorkspaceId(ws.id);
    try {
      await api.delete(`/workspaces/${ws.id}`);
      toast.success("Workspace dihapus");
      setWorkspaces((prev) => prev.filter((w) => w.id !== ws.id));
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menghapus workspace");
    } finally {
      setDeletingWorkspaceId(null);
    }
  };

  // --- Gitea repo handlers ---
  /**
   * Muat daftar repo (halaman pertama atau "muat lebih banyak"). Setiap
   * pemanggilan membatalkan request sebelumnya dan memakai request id supaya
   * respons yang sudah usang tidak menimpa hasil pencarian terbaru.
   */
  const loadRepos = async ({ q = "", page = 1, append = false } = {}) => {
    const requestId = repoRequestIdRef.current + 1;
    repoRequestIdRef.current = requestId;
    repoAbortRef.current?.abort();
    const controller = new AbortController();
    repoAbortRef.current = controller;

    if (append) {
      setReposLoadingMore(true);
    } else {
      setReposLoading(true);
      setReposError(null);
    }

    try {
      const { data } = await api.get("/gitea/repos", {
        params: { q: q.trim(), page, limit: 20 },
        signal: controller.signal,
      });
      if (requestId !== repoRequestIdRef.current) return;
      setAvailableRepos((prev) =>
        append ? [...prev, ...data.repos] : data.repos,
      );
      setReposHasMore(Boolean(data.hasMore));
      setRepoPage(page);
      setActiveRepoIndex(-1);
    } catch (err) {
      if (requestId !== repoRequestIdRef.current) return;
      if (err.code === "ERR_CANCELED" || err.name === "CanceledError") return;
      const message =
        err.response?.data?.error ||
        "Gagal memuat daftar repo. Pastikan PAT Gitea sudah terhubung di Settings.";
      if (append) toast.error(message);
      else setReposError(message);
    } finally {
      if (requestId === repoRequestIdRef.current) {
        setReposLoading(false);
        setReposLoadingMore(false);
      }
    }
  };

  // Muat halaman pertama saat modal dibuka atau query (yang sudah di-debounce)
  // berubah. Selama nilainya belum sinkron dengan input, tunggu dulu supaya
  // tidak memakai kata kunci lama dari modal sebelumnya.
  useEffect(() => {
    if (!showGiteaRepoModal) return;
    const ws = giteaRepoWorkspace;
    const canManage = ws?.role === "owner" || ws?.role === "admin";
    if (!ws || !canManage || ws.giteaRepoOwner) return;
    if (debouncedRepoQuery !== repoQuery) return;
    loadRepos({ q: debouncedRepoQuery, page: 1 });
    // loadRepos sengaja tidak masuk deps: identity-nya baru tiap render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    showGiteaRepoModal,
    giteaRepoWorkspace?.id,
    debouncedRepoQuery,
    repoQuery,
  ]);

  // Tutup modal = batalkan request yang masih jalan, jangan biarkan respons
  // telat mengubah state modal yang sudah tidak relevan.
  useEffect(() => {
    if (showGiteaRepoModal) return;
    repoRequestIdRef.current += 1;
    repoAbortRef.current?.abort();
  }, [showGiteaRepoModal]);

  const openGiteaRepoModal = (ws) => {
    setGiteaRepoWorkspace(ws);
    setShowGiteaRepoModal(true);
    setSelectedRepoFullName(
      ws.giteaRepoOwner ? `${ws.giteaRepoOwner}/${ws.giteaRepoName}` : "",
    );
    // Reset pencarian/pagination; pengambilan data ditangani effect di atas.
    setRepoQuery("");
    setAvailableRepos([]);
    setReposError(null);
    setReposHasMore(false);
    setRepoPage(1);
    setActiveRepoIndex(-1);
    repoRequestIdRef.current += 1;
    repoAbortRef.current?.abort();
  };

  const handleRepoSearchKeyDown = (e) => {
    if (availableRepos.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveRepoIndex((index) =>
        Math.min(index + 1, availableRepos.length - 1),
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveRepoIndex((index) => Math.max(index - 1, 0));
    } else if (e.key === "Enter" && activeRepoIndex >= 0) {
      e.preventDefault();
      const repo = availableRepos[activeRepoIndex];
      if (repo) setSelectedRepoFullName(repo.fullName);
    }
  };

  const connectGiteaRepo = async (e) => {
    e.preventDefault();
    if (!giteaRepoWorkspace || !selectedRepoFullName) return;
    const [owner, repo] = selectedRepoFullName.split("/");
    setConnectingRepo(true);
    try {
      const { data } = await api.patch(
        `/workspaces/${giteaRepoWorkspace.id}/gitea-repo`,
        {
          owner,
          repo,
        },
      );
      toast.success(`Workspace terhubung ke ${owner}/${repo}!`);
      if (data.webhook?.registered) {
        toast.success("Webhook otomatis terpasang di repo tersebut");
      } else if (data.webhook?.error) {
        toast(
          "Terhubung, tapi webhook gagal didaftarkan otomatis (cek izin PAT)",
          { icon: "⚠️" },
        );
      }
      setShowGiteaRepoModal(false);
      fetchWorkspaces();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menghubungkan repo");
    } finally {
      setConnectingRepo(false);
    }
  };

  const disconnectGiteaRepo = async () => {
    if (!giteaRepoWorkspace) return;

    // Berapa banyak yang bergantung pada repo ini? Supaya user tahu apa yang
    // berhenti bekerja setelah diputuskan.
    let impact = null;
    try {
      impact = (await api.get(`/workspaces/${giteaRepoWorkspace.id}/impact`))
        .data.impact;
    } catch {
      /* pakai peringatan umum */
    }

    const links = impact
      ? joinCounts([
          ["tautan issue di card", impact.linkedIssues],
          ["item checklist kolom", impact.linkedChecklistItems],
        ])
      : null;

    const ok = await confirm({
      title: "Putuskan koneksi repo Gitea?",
      description: links
        ? `Masih ada ${links} di workspace ini. Tautannya tidak dihapus dan issue di Gitea tidak terpengaruh, tapi fitur Gitea (import issue, tautkan issue baru, auto-centang checklist kolom dari commit) berhenti sampai repo dihubungkan lagi.`
        : "Workspace ini tidak lagi terhubung ke repo tersebut, dan fitur Gitea berhenti sampai repo dihubungkan lagi. Card yang sudah tertaut ke issue tidak terpengaruh.",
      confirmLabel: "Putuskan",
    });
    if (!ok) return;
    setDisconnectingRepo(true);
    try {
      await api.delete(`/workspaces/${giteaRepoWorkspace.id}/gitea-repo`);
      toast.success("Repo Gitea diputuskan dari workspace");
      setShowGiteaRepoModal(false);
      fetchWorkspaces();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal memutuskan repo");
    } finally {
      setDisconnectingRepo(false);
    }
  };

  // --- Members handlers ---
  const openMembersModal = (ws) => {
    setMembersWorkspace(ws);
    setShowMembersModal(true);
    setInviteForm({ email: "", role: "member" });
    setInviteQuery("");
    setInviteResults([]);
    setShowInviteDropdown(false);
    // Fetch member-nya otomatis ditangani oleh useWorkspaceMembers begitu
    // membersWorkspace?.id berubah — nggak perlu manggil fetch manual di sini.
  };

  // Autocomplete: cari user terdaftar yang cocok tiap kali query (sudah di-debounce) berubah
  useEffect(() => {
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
      .get(`/workspaces/${membersWorkspace.id}/members/search`, {
        params: { q: debouncedInviteQuery.trim() },
      })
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

  const selectInviteCandidate = (candidate) => {
    setInviteForm({ ...inviteForm, email: candidate.email });
    setInviteQuery(`${candidate.name} (${candidate.email})`);
    setShowInviteDropdown(false);
  };

  const inviteMember = async (e) => {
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
      toast.error(err.response?.data?.error || "Gagal menambahkan member");
    } finally {
      setInviting(false);
    }
  };

  const removeMember = async (targetUserId) => {
    if (!membersWorkspace) return;

    // Aksi yang sama dipakai untuk tiga hal berbeda: keluar sendiri, batalkan
    // undangan yang belum dijawab, atau keluarkan member. Pesannya disesuaikan.
    const isSelf = targetUserId === user?.id;
    const target = members.find((m) => m.userId === targetUserId);
    const targetName = target?.user?.name || "member ini";

    const ok = await confirm(
      isSelf
        ? {
            title: "Keluar dari workspace ini?",
            description:
              "Kamu akan kehilangan akses ke semua board di workspace ini. Kamu bisa diundang lagi nanti.",
            confirmLabel: "Keluar",
          }
        : target?.status === "pending"
          ? {
              title: "Batalkan undangan ini?",
              description: `${targetName} tidak akan mendapat akses ke workspace ini.`,
              confirmLabel: "Batalkan undangan",
            }
          : {
              title: `Keluarkan ${targetName}?`,
              description:
                "Orang ini akan kehilangan akses ke workspace dan semua board di dalamnya.",
              confirmLabel: "Keluarkan",
            },
    );
    if (!ok) return;

    setRemovingUserId(targetUserId);
    try {
      await api.delete(
        `/workspaces/${membersWorkspace.id}/members/${targetUserId}`,
      );
      toast.success("Member dikeluarkan");
      await reloadMembers();
      fetchWorkspaces();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal mengeluarkan member");
    } finally {
      setRemovingUserId(null);
    }
  };

  // --- Ringkasan angka buat kartu statistik di atas dashboard ---
  const stats = useMemo(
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

  // --- Filter workspace/board: pencarian teks AND filter peran AND status repo ---
  const filteredWorkspaces = useMemo(() => {
    const term = query.trim().toLowerCase();
    return workspaces
      .map((ws) => {
        if (roleFilter !== "all" && ws.role !== roleFilter) return null;
        if (
          repoFilter === "connected" &&
          !ws.giteaRepoOwner
        )
          return null;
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
      .filter(Boolean);
  }, [workspaces, query, roleFilter, repoFilter]);

  // --- Panel detail kartu statistik (disinkronkan ke ?info=...) ---
  const openDetail = (type) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("info", type);
      return next;
    });
  };

  const closeDetail = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("info");
        return next;
      },
      { replace: true },
    );
  };

  // Klik baris workspace: tutup panel, lalu gulir & sorot kartunya.
  const handleSelectWorkspace = (ws) => {
    const isVisible = filteredWorkspaces.some((item) => item.id === ws.id);
    // Kalau kartunya tersembunyi oleh filter/pencarian, reset dulu supaya
    // benar-benar ada saat digulir.
    if (!isVisible) {
      resetFilters();
      setQuery("");
    }
    closeDetail();

    setHighlightedWorkspaceId(ws.id);
    clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(
      () => setHighlightedWorkspaceId(null),
      1500,
    );
    window.setTimeout(() => {
      document
        .getElementById(`workspace-card-${ws.id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  };

  const handleOpenBoard = (board) => {
    closeDetail();
    navigate(`/board/${board.id}`);
  };

  useEffect(
    () => () => {
      clearTimeout(highlightTimerRef.current);
    },
    [],
  );

  const firstName = user?.name?.trim().split(/\s+/)[0] || "kamu";

  if (loading)
    return (
      <div className="mx-auto max-w-6xl p-4 sm:p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-2 h-4 w-64" />
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[68px]" rounded="rounded-lg" />
          ))}
        </div>
        <div className="mt-6 space-y-5">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-56" rounded="rounded-lg" />
          ))}
        </div>
      </div>
    );

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Halo, {firstName}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Kelola workspace dan board kamu di satu tempat
          </p>
        </div>
        <Button
          onClick={() => setShowWorkspaceModal(true)}
          className="w-full sm:w-auto"
        >
          <Plus size={16} /> Workspace Baru
        </Button>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={FolderKanban}
          label="Workspace"
          value={stats.workspaces}
          tone="brand"
          onClick={() => openDetail("workspace")}
        />
        <StatCard
          icon={LayoutGrid}
          label="Board"
          value={stats.boards}
          tone="purple"
          onClick={() => openDetail("board")}
        />
        <StatCard
          icon={Users}
          label="Member"
          value={stats.members}
          tone="emerald"
          onClick={() => openDetail("member")}
        />
        <StatCard
          icon={GitBranch}
          label="Repo Gitea terhubung"
          value={stats.gitea}
          tone="orange"
          onClick={() => openDetail("repo")}
        />
      </div>

      {workspaces.length > 0 && (
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari workspace atau board..."
              className="input pl-9 pr-9"
              aria-label="Cari workspace atau board"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Bersihkan pencarian"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="w-[calc(50%-0.25rem)] sm:w-auto">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="input min-h-10 w-full py-2 text-sm sm:w-36"
                aria-label="Filter peran workspace"
              >
                <option value="all">Semua peran</option>
                <option value="owner">Owner</option>
                <option value="admin">Admin</option>
                <option value="member">Member</option>
              </select>
            </div>
            <div className="w-[calc(50%-0.25rem)] sm:w-auto">
              <select
                value={repoFilter}
                onChange={(e) => setRepoFilter(e.target.value)}
                className="input min-h-10 w-full py-2 text-sm sm:w-44"
                aria-label="Filter status repo Gitea"
              >
                <option value="all">Semua repo</option>
                <option value="connected">Terhubung Gitea</option>
                <option value="disconnected">Belum terhubung</option>
              </select>
            </div>
            {isFilterActive && (
              <button
                type="button"
                onClick={resetFilters}
                className="flex min-h-10 items-center gap-1 rounded-md px-2 text-xs text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={14} /> Reset filter
              </button>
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
        <div className="flex animate-fade-in flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center text-slate-300">
            <FolderKanban size={16} />
          </div>
          <h2 className="mt-4 text-base font-semibold tracking-tight text-slate-800">
            Belum ada workspace
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Buat workspace pertama untuk mulai mengelola tugas.
          </p>
          <Button onClick={() => setShowWorkspaceModal(true)} className="mt-5">
            <Plus size={16} /> Buat Workspace
          </Button>
        </div>
      ) : filteredWorkspaces.length === 0 ? (
        <div className="flex animate-fade-in flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 px-6 py-16 text-center">
          <Search size={16} className="text-slate-300" />
          <p className="mt-3 text-sm text-slate-500">
            {query.trim() ? (
              <>
                Tidak ada workspace atau board yang cocok dengan{" "}
                <span className="font-medium text-slate-700">"{query}"</span>.
              </>
            ) : (
              "Tidak ada workspace yang cocok dengan filter yang dipilih."
            )}
          </p>
          <button
            onClick={() => {
              resetFilters();
              setQuery("");
            }}
            className="mt-2 text-sm font-medium text-brand-600 underline-offset-2 hover:underline"
          >
            {query.trim() ? "Bersihkan pencarian" : "Reset filter"}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredWorkspaces.map((ws, index) => {
            const canManage = ws.role === "owner" || ws.role === "admin";
            return (
              <div
                key={ws.id}
                id={`workspace-card-${ws.id}`}
                className={`card animate-fade-in-up overflow-hidden p-0 transition-shadow ${
                  highlightedWorkspaceId === ws.id
                    ? "ring-2 ring-brand-500/70"
                    : ""
                }`}
                style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
              >
                <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                  <div className="flex min-w-0 gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-200 text-sm font-semibold text-slate-700"
                    >
                      {initialsOf(ws.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-base font-semibold tracking-tight text-slate-900">
                          {ws.name}
                        </h2>
                        <Badge color={ROLE_BADGE_COLOR[ws.role] || "slate"}>
                          {ws.role}
                        </Badge>
                      </div>
                      {ws.description && (
                        <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">
                          {ws.description}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-slate-500">
                        <button
                          onClick={() => openMembersModal(ws)}
                          className="flex items-center gap-1 rounded py-1 transition hover:text-brand-600"
                        >
                          <Users size={16} /> {ws._count?.members || 0}{" "}
                          {plural(ws._count?.members, "member", "members")}
                        </button>
                        <span className="flex items-center gap-1">
                          <LayoutGrid size={16} /> {ws._count?.boards || 0}{" "}
                          {plural(ws._count?.boards, "board", "boards")}
                        </span>
                        <button
                          onClick={() => setArchiveWorkspace(ws)}
                          title="Board & card yang dihapus tersimpan di arsip"
                          className="flex items-center gap-1 rounded py-1 transition hover:text-brand-600"
                        >
                          <Archive size={16} /> Arsip
                        </button>
                        <button
                          onClick={() => openGiteaRepoModal(ws)}
                          className="flex min-w-0 items-center gap-1 rounded py-1 transition hover:text-brand-600"
                        >
                          <GitBranch
                            size={16}
                            className={`shrink-0 ${
                              ws.giteaRepoOwner ? "text-emerald-500" : ""
                            }`}
                          />
                          <span className="max-w-[14rem] truncate">
                            {ws.giteaRepoOwner
                              ? `${ws.giteaRepoOwner}/${ws.giteaRepoName}`
                              : "Belum terhubung ke Gitea"}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => navigate(`/wiki/${ws.id}`)}
                    >
                      <FileText size={16} /> Wiki
                    </Button>
                    {canManage && (
                      <Button
                        variant="secondary"
                        onClick={() => openMembersModal(ws)}
                      >
                        <UserPlus size={16} /> Member
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSelectedWorkspaceId(ws.id);
                        setShowBoardModal(true);
                      }}
                    >
                      <Plus size={16} /> Board
                    </Button>
                    {canManage && (
                      <IconButton
                        title="Edit workspace"
                        onClick={() => openEditModal(ws)}
                      >
                        <Pencil size={16} />
                      </IconButton>
                    )}
                    {ws.role === "owner" && (
                      <IconButton
                        title="Hapus workspace"
                        onClick={() => deleteWorkspace(ws)}
                        disabled={deletingWorkspaceId === ws.id}
                        className="hover:bg-red-50 hover:text-red-600"
                      >
                        {deletingWorkspaceId === ws.id ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Trash2 size={16} />
                        )}
                      </IconButton>
                    )}
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  {ws.boards?.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {ws.boards.map((board) => (
                        <div
                          key={board.id}
                          className="group relative flex items-center gap-3 overflow-hidden rounded-lg border border-slate-200 bg-white p-3.5 pl-4 transition duration-200 hover:border-slate-400"
                        >
                          <span
                            className="absolute inset-y-0 left-0 w-1"
                            style={{ backgroundColor: board.color }}
                          />
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold text-white"
                            style={{ backgroundColor: board.color }}
                          >
                            {board.title.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-1">
                            {/* Link ditutupi pseudo-element (after) supaya
                                seluruh card bisa diklik, tanpa bikin tombol
                                aksi jadi nested di dalam <a> (HTML invalid). */}
                            <Link
                              to={`/board/${board.id}`}
                              className="block truncate text-sm font-semibold text-slate-800 transition-colors after:absolute after:inset-0 after:rounded-lg group-hover:text-brand-700"
                            >
                              {board.title}
                            </Link>
                            <p className="text-xs text-slate-500">
                              {board._count?.lists || 0}{" "}
                              {plural(board._count?.lists, "list", "lists")}
                            </p>
                          </div>

                          <div className="relative z-10 flex shrink-0 items-center gap-0.5">
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditBoardModal(board)}
                                  title="Edit board"
                                  aria-label={`Edit board ${board.title}`}
                                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                                >
                                  <Pencil size={16} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteBoard(board)}
                                  disabled={deletingBoardId === board.id}
                                  title="Arsipkan board"
                                  aria-label={`Arsipkan board ${board.title}`}
                                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                                >
                                  {deletingBoardId === board.id ? (
                                    <Loader2
                                      size={16}
                                      className="animate-spin"
                                    />
                                  ) : (
                                    <Archive size={16} />
                                  )}
                                </button>
                              </>
                            )}
                            <ArrowRight
                              size={16}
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
                      className="flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 py-6 text-center transition hover:border-slate-400"
                    >
                      <LayoutGrid size={16} className="text-slate-300" />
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
              </div>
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
          <Input
            label="Nama Workspace"
            value={newWorkspace.name}
            onChange={(e) =>
              setNewWorkspace({ ...newWorkspace, name: e.target.value })
            }
            placeholder="Tim Development"
          />
          <Input
            label="Deskripsi (opsional)"
            value={newWorkspace.description}
            onChange={(e) =>
              setNewWorkspace({ ...newWorkspace, description: e.target.value })
            }
            placeholder="Deskripsi singkat..."
          />
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
          <Input
            label="Judul Board"
            value={newBoard.title}
            onChange={(e) =>
              setNewBoard({ ...newBoard, title: e.target.value })
            }
            placeholder="Sprint 1"
          />
          <div className="mb-4">
            <label className="label">Warna</label>
            <input
              type="color"
              value={newBoard.color}
              onChange={(e) =>
                setNewBoard({ ...newBoard, color: e.target.value })
              }
              className="h-10 w-20 cursor-pointer rounded-lg border border-slate-300"
            />
          </div>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
          <Input
            label="Judul Board"
            value={editBoardForm.title}
            onChange={(e) =>
              setEditBoardForm({ ...editBoardForm, title: e.target.value })
            }
            placeholder="Sprint 1"
          />
          <div className="mb-4">
            <label className="label">Warna</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={editBoardForm.color}
                onChange={(e) =>
                  setEditBoardForm({ ...editBoardForm, color: e.target.value })
                }
                className="h-10 w-20 cursor-pointer rounded-lg border border-slate-300"
              />
              <span className="text-xs text-slate-500">
                Warna dipakai di card board ini pada Dashboard.
              </span>
            </div>
          </div>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
          <Input
            label="Nama Workspace"
            value={editForm.name}
            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            placeholder="Tim Development"
          />
          <Input
            label="Deskripsi (opsional)"
            value={editForm.description}
            onChange={(e) =>
              setEditForm({ ...editForm, description: e.target.value })
            }
            placeholder="Deskripsi singkat..."
          />
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
          <div className="space-y-2 py-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14" rounded="rounded-lg" />
            ))}
          </div>
        ) : (
          <div>
            <div className="mb-4 space-y-2">
              {ownerInfo && (
                <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-2.5">
                  <Avatar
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
                  <Badge color={ROLE_BADGE_COLOR.owner}>owner</Badge>
                </div>
              )}
              {members.map((m) => (
                <div
                  key={m.userId}
                  className="flex items-center gap-3 rounded-lg border border-slate-200 p-2.5"
                >
                  <Avatar name={m.user.name} src={m.user.avatarUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-700">
                      {m.user.name}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {m.user.email}
                    </p>
                  </div>
                  <Badge color={ROLE_BADGE_COLOR[m.role] || "slate"}>
                    {m.role}
                  </Badge>
                  {m.status === "pending" && (
                    <Badge color="yellow">menunggu</Badge>
                  )}
                  {(membersWorkspace?.role === "owner" ||
                    membersWorkspace?.role === "admin" ||
                    m.userId === user?.id) && (
                    <button
                      onClick={() => removeMember(m.userId)}
                      disabled={removingUserId === m.userId}
                      className="rounded p-1 text-red-400 transition hover:bg-red-50 hover:text-red-600"
                      title={
                        m.userId === user?.id
                          ? "Keluar dari workspace"
                          : m.status === "pending"
                            ? "Batalkan undangan"
                            : "Keluarkan member"
                      }
                    >
                      {removingUserId === m.userId ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <X size={16} />
                      )}
                    </button>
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
                    <input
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
                      className="input w-full"
                    />
                    {showInviteDropdown && inviteQuery.trim().length >= 2 && (
                      <div className="absolute z-10 mt-1 w-full origin-top animate-slide-in rounded-lg border border-slate-200 bg-white shadow-pop">
                        {searchingInvite ? (
                          <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-400">
                            <Loader2 size={16} className="animate-spin" />{" "}
                            Mencari...
                          </div>
                        ) : inviteResults.length === 0 ? (
                          <p className="px-3 py-2 text-xs text-slate-400">
                            Tidak ada user yang cocok
                          </p>
                        ) : (
                          inviteResults.map((candidate) => (
                            <button
                              type="button"
                              key={candidate.id}
                              onClick={() => selectInviteCandidate(candidate)}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-slate-50"
                            >
                              <Avatar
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
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  <select
                    value={inviteForm.role}
                    onChange={(e) =>
                      setInviteForm({ ...inviteForm, role: e.target.value })
                    }
                    className="input w-full sm:w-32"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                  <Button
                    type="submit"
                    loading={inviting}
                    disabled={!inviteForm.email}
                  >
                    <UserPlus size={16} /> Undang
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

      {/* Modal: Arsip workspace (board & card yang dihapus). */}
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

      {/* Modal: Repo Gitea Workspace.
          `compact` bikin tingginya maksimum 85vh di layar kecil (bukan sheet
          penuh), supaya daftar repo dan tombol Hubungkan tetap dekat. */}
      <Modal
        open={showGiteaRepoModal}
        onClose={() => setShowGiteaRepoModal(false)}
        title={`Repo Gitea — ${giteaRepoWorkspace?.name || ""}`}
        size="sm"
        compact
      >
        {giteaRepoWorkspace?.giteaRepoOwner ? (
          <div>
            <div className="mb-4 flex items-center gap-3 rounded-lg border border-slate-200 p-3">
              <GitBranch size={16} className="shrink-0 text-slate-400" />
              <div className="min-w-0 flex-1">
                <p className="break-all text-sm font-medium text-slate-700">
                  {giteaRepoWorkspace.giteaRepoOwner}/
                  {giteaRepoWorkspace.giteaRepoName}
                </p>
                <p className="text-xs text-slate-400">
                  Semua card di workspace ini link ke issue di repo ini.
                </p>
              </div>
            </div>
            {(giteaRepoWorkspace.role === "owner" ||
              giteaRepoWorkspace.role === "admin") && (
              <Button
                variant="danger"
                onClick={disconnectGiteaRepo}
                loading={disconnectingRepo}
                className="w-full"
              >
                Putuskan Koneksi
              </Button>
            )}
          </div>
        ) : giteaRepoWorkspace?.role !== "owner" &&
          giteaRepoWorkspace?.role !== "admin" ? (
          <p className="py-6 text-center text-sm text-slate-400">
            Workspace ini belum terhubung ke repo Gitea manapun. Minta
            admin/owner workspace untuk menghubungkannya.
          </p>
        ) : (
          <form onSubmit={connectGiteaRepo}>
            <p className="mb-3 text-sm text-slate-500">
              Pilih satu repo Gitea untuk dihubungkan ke workspace ini. Semua
              card nantinya akan link ke issue dari repo ini saja.
            </p>
            <div className="mb-4">
              <label htmlFor="repo-search" className="label">
                Cari repo
              </label>
              <div className="relative">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="repo-search"
                  type="search"
                  value={repoQuery}
                  onChange={(e) => {
                    setRepoQuery(e.target.value);
                    setActiveRepoIndex(-1);
                  }}
                  onKeyDown={handleRepoSearchKeyDown}
                  placeholder="Cari nama, owner, atau deskripsi repo..."
                  className="input pl-9"
                  autoComplete="off"
                  aria-controls="repo-results"
                  aria-activedescendant={
                    activeRepoIndex >= 0
                      ? `repo-option-${activeRepoIndex}`
                      : undefined
                  }
                />
              </div>

              {reposLoading ? (
                <div className="flex items-center gap-2 py-4 text-sm text-slate-400">
                  <Loader2 size={16} className="animate-spin" /> Memuat daftar
                  repo dari Gitea...
                </div>
              ) : reposError ? (
                <p className="py-3 text-sm text-amber-600">{reposError}</p>
              ) : (
                <div
                  id="repo-results"
                  role="listbox"
                  aria-label="Hasil pencarian repo"
                  className="mt-2 max-h-60 overflow-y-auto rounded-lg border border-slate-200"
                >
                  {availableRepos.length === 0 ? (
                    <p className="px-3 py-6 text-center text-sm text-slate-400">
                      Repo tidak ditemukan
                    </p>
                  ) : (
                    availableRepos.map((r, index) => {
                      const isSelected = selectedRepoFullName === r.fullName;
                      const isActive = activeRepoIndex === index;
                      return (
                        <button
                          type="button"
                          role="option"
                          id={`repo-option-${index}`}
                          aria-selected={isSelected}
                          key={r.fullName}
                          onMouseEnter={() => setActiveRepoIndex(index)}
                          onClick={() => setSelectedRepoFullName(r.fullName)}
                          className={`flex min-h-10 w-full items-start gap-2 border-b border-slate-100 px-3 py-2 text-left transition last:border-b-0 ${
                            isSelected
                              ? "bg-brand-50"
                              : isActive
                                ? "bg-slate-50"
                                : "hover:bg-slate-50"
                          }`}
                        >
                          <GitBranch
                            size={14}
                            className="mt-0.5 shrink-0 text-slate-400"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="truncate text-sm font-medium text-slate-800">
                                {r.fullName}
                              </span>
                              {r.private && (
                                <Badge color="slate">private</Badge>
                              )}
                            </span>
                            {r.description && (
                              <span className="mt-0.5 block truncate text-xs text-slate-400">
                                {r.description}
                              </span>
                            )}
                          </span>
                          {isSelected && (
                            <Check
                              size={16}
                              className="mt-0.5 shrink-0 text-brand-600"
                            />
                          )}
                        </button>
                      );
                    })
                  )}
                  {reposHasMore && (
                    <button
                      type="button"
                      onClick={() =>
                        loadRepos({
                          q: debouncedRepoQuery,
                          page: repoPage + 1,
                          append: true,
                        })
                      }
                      disabled={reposLoadingMore}
                      className="flex min-h-10 w-full items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-brand-700 transition hover:bg-slate-50 disabled:opacity-60"
                    >
                      {reposLoadingMore && (
                        <Loader2 size={14} className="animate-spin" />
                      )}
                      Muat lebih banyak
                    </button>
                  )}
                </div>
              )}
            </div>
            <Button
              type="submit"
              loading={connectingRepo}
              disabled={!selectedRepoFullName}
              className="w-full"
            >
              <Link2 size={16} /> Hubungkan Repo
            </Button>
          </form>
        )}
      </Modal>

      <StatDetailModal
        type={detailType}
        open={Boolean(detailType)}
        onClose={closeDetail}
        workspaces={workspaces}
        onSelectWorkspace={handleSelectWorkspace}
        onOpenBoard={handleOpenBoard}
      />
    </div>
  );
}
