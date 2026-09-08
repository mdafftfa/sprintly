// src/pages/DashboardPage.jsx
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Plus, FolderKanban, Users, LayoutGrid } from "lucide-react";
import api from "../services/api";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Input from "../components/ui/Input";
import Spinner from "../components/ui/Spinner";
import toast from "react-hot-toast";

export default function DashboardPage() {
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

  if (loading) return <Spinner size="lg" />;

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Kelola workspace dan board kamu
          </p>
        </div>
        <Button onClick={() => setShowWorkspaceModal(true)}>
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
          {workspaces.map((ws) => (
            <div key={ws.id} className="card">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {ws.name}
                  </h2>
                  {ws.description && (
                    <p className="text-sm text-slate-500">{ws.description}</p>
                  )}
                  <div className="mt-1 flex items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Users size={12} /> {ws._count?.members || 0} members
                    </span>
                    <span className="flex items-center gap-1">
                      <LayoutGrid size={12} /> {ws._count?.boards || 0} boards
                    </span>
                    <span className="badge bg-brand-50 text-brand-700">
                      {ws.role}
                    </span>
                  </div>
                </div>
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
                        <p className="text-xs text-slate-400">
                          {board._count?.lists || 0} lists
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
          ))}
        </div>
      )}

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
    </div>
  );
}
