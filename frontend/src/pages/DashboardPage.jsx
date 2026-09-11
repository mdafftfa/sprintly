// src/pages/DashboardPage.jsx
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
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
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Input from "../components/ui/Input";
import Spinner from "../components/ui/Spinner";
import Avatar from "../components/ui/Avatar";
import Badge from "../components/ui/Badge";
import toast from "react-hot-toast";
import { useWorkspaceMembers } from "../hooks/useWorkspaceMembers";
import { useDebounce } from "../hooks/useDebounce";

const ROLE_BADGE_COLOR = { owner: "blue", admin: "purple", member: "slate" };

// "1 board" / "3 boards" — teks Inggris tetap dipakai supaya konsisten.
const plural = (count, singular, pluralForm) =>
  Number(count) === 1 ? singular : pluralForm;

export default function DashboardPage() {
  const { user } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showWorkspaceModal, setShowWorkspaceModal] = useState(false);
  const [showBoardModal, setShowBoardModal] = useState(false);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(null);
  const [newWorkspace, setNewWorkspace] = useState({
    name: "",
    description: "",
  });
  const [newBoard, setNewBoard] = useState({ title: "", color: "#3b82f6" });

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
  const [reposLoading, setReposLoading] = useState(false);
  const [reposError, setReposError] = useState(null);
  const [selectedRepoFullName, setSelectedRepoFullName] = useState("");
  const [connectingRepo, setConnectingRepo] = useState(false);
  const [disconnectingRepo, setDisconnectingRepo] = useState(false);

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
    const confirmed = confirm(
      `Hapus workspace "${ws.name}"? Semua board, list, dan card di dalamnya akan ikut terhapus permanen. Tindakan ini tidak bisa dibatalkan.`,
    );
    if (!confirmed) return;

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
  const openGiteaRepoModal = async (ws) => {
    setGiteaRepoWorkspace(ws);
    setShowGiteaRepoModal(true);
    setSelectedRepoFullName(
      ws.giteaRepoOwner ? `${ws.giteaRepoOwner}/${ws.giteaRepoName}` : "",
    );

    const canManage = ws.role === "owner" || ws.role === "admin";
    if (!canManage || ws.giteaRepoOwner) return; // sudah connected atau bukan admin, nggak perlu fetch daftar repo

    setReposLoading(true);
    setReposError(null);
    try {
      const { data } = await api.get("/gitea/repos");
      setAvailableRepos(data.repos);
    } catch (err) {
      setReposError(
        err.response?.data?.error ||
          "Gagal memuat daftar repo. Pastikan PAT Gitea sudah terhubung di Settings.",
      );
    } finally {
      setReposLoading(false);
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
    if (
      !confirm(
        "Putuskan koneksi repo Gitea dari workspace ini? Card yang sudah linked ke issue tidak akan terpengaruh.",
      )
    )
      return;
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
    if (!confirm("Keluarkan member ini dari workspace?")) return;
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

  if (loading)
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Spinner size="lg" />
      </div>
    );

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Kelola workspace dan board kamu
          </p>
        </div>
        <Button
          onClick={() => setShowWorkspaceModal(true)}
          className="w-full sm:w-auto"
        >
          <Plus size={16} /> Workspace Baru
        </Button>
      </div>

      {workspaces.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 py-16">
          <FolderKanban size={48} className="text-slate-300" />
          <p className="mt-4 text-sm text-slate-500">
            Belum ada workspace. Buat workspace pertama!
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {workspaces.map((ws) => {
            const canManage = ws.role === "owner" || ws.role === "admin";
            return (
              <div key={ws.id} className="card">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-slate-900">
                        {ws.name}
                      </h2>
                      {canManage && (
                        <button
                          onClick={() => openEditModal(ws)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                          title="Edit workspace"
                        >
                          <Pencil size={14} />
                        </button>
                      )}
                      {ws.role === "owner" && (
                        <button
                          onClick={() => deleteWorkspace(ws)}
                          disabled={deletingWorkspaceId === ws.id}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Hapus workspace"
                        >
                          {deletingWorkspaceId === ws.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      )}
                    </div>
                    {ws.description && (
                      <p className="text-sm text-slate-500">{ws.description}</p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <button
                        onClick={() => openMembersModal(ws)}
                        className="flex items-center gap-1 py-2 hover:text-brand-600 hover:underline"
                      >
                        <Users size={12} /> {ws._count?.members || 0}{" "}
                        {plural(ws._count?.members, "member", "members")}
                      </button>
                      <span className="flex items-center gap-1">
                        <LayoutGrid size={12} /> {ws._count?.boards || 0}{" "}
                        {plural(ws._count?.boards, "board", "boards")}
                      </span>
                      <span className="badge bg-brand-50 text-brand-700">
                        {ws.role}
                      </span>
                      <button
                        onClick={() => openGiteaRepoModal(ws)}
                        className="flex min-w-0 items-center gap-1 py-2 hover:text-brand-600 hover:underline"
                      >
                        <GitBranch size={12} className="shrink-0" />
                        <span className="truncate">
                          {ws.giteaRepoOwner
                            ? `${ws.giteaRepoOwner}/${ws.giteaRepoName}`
                            : "Belum terhubung ke Gitea"}
                        </span>
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canManage && (
                      <Button
                        variant="secondary"
                        onClick={() => openMembersModal(ws)}
                      >
                        <UserPlus size={14} /> Member
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSelectedWorkspaceId(ws.id);
                        setShowBoardModal(true);
                      }}
                    >
                      <Plus size={14} /> Board
                    </Button>
                  </div>
                </div>

                {ws.boards?.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {ws.boards.map((board) => (
                      <Link
                        key={board.id}
                        to={`/board/${board.id}`}
                        className="group flex items-center gap-3 rounded-lg border border-slate-200 p-3 transition hover:border-brand-300 hover:shadow-sm"
                      >
                        <div
                          className="h-10 w-2 rounded"
                          style={{ backgroundColor: board.color }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-slate-800 group-hover:text-brand-700">
                            {board.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {board._count?.lists || 0}{" "}
                            {plural(board._count?.lists, "list", "lists")}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">
                    Belum ada board di workspace ini.
                  </p>
                )}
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
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
          <div className="mb-3">
            <label className="label">Warna</label>
            <input
              type="color"
              value={newBoard.color}
              onChange={(e) =>
                setNewBoard({ ...newBoard, color: e.target.value })
              }
              className="h-10 w-20 cursor-pointer rounded border border-slate-300"
            />
          </div>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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

      {/* Modal: Edit Workspace */}
      <Modal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Edit Workspace"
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
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
          <Spinner size="md" />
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
                      className="rounded p-1 text-red-400 hover:bg-red-50 hover:text-red-600"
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
                            <button
                              type="button"
                              key={candidate.id}
                              onClick={() => selectInviteCandidate(candidate)}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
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

      {/* Modal: Repo Gitea Workspace */}
      <Modal
        open={showGiteaRepoModal}
        onClose={() => setShowGiteaRepoModal(false)}
        title={`Repo Gitea — ${giteaRepoWorkspace?.name || ""}`}
      >
        {giteaRepoWorkspace?.giteaRepoOwner ? (
          <div>
            <div className="mb-4 flex items-center gap-3 rounded-lg border border-slate-200 p-3">
              <GitBranch size={18} className="shrink-0 text-slate-400" />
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
            {reposLoading ? (
              <div className="flex items-center gap-2 py-4 text-sm text-slate-400">
                <Loader2 size={14} className="animate-spin" /> Memuat daftar
                repo dari Gitea...
              </div>
            ) : reposError ? (
              <p className="py-4 text-sm text-amber-600">{reposError}</p>
            ) : (
              <select
                value={selectedRepoFullName}
                onChange={(e) => setSelectedRepoFullName(e.target.value)}
                className="input mb-4"
              >
                <option value="">-- Pilih repo --</option>
                {availableRepos.map((r) => (
                  <option key={r.fullName} value={r.fullName}>
                    {r.fullName}
                    {r.private ? " (private)" : ""}
                  </option>
                ))}
              </select>
            )}
            <Button
              type="submit"
              loading={connectingRepo}
              disabled={!selectedRepoFullName}
              className="w-full"
            >
              <Link2 size={14} /> Hubungkan Repo
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
