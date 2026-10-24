// src/pages/WikiPage.jsx
import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  Trash2,
  FileText,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import api from "../services/api";
import MDEditor from "@uiw/react-md-editor";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import Button from "../components/ui/Button";
import toast from "react-hot-toast";
import { useDebounce } from "../hooks/useDebounce";
import { useConfirm } from "../contexts/ConfirmContext";
import "highlight.js/styles/github.css";

export default function WikiPage() {
  const { workspaceId } = useParams();
  const navigate = useNavigate();
  const confirm = useConfirm();

  const [tree, setTree] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [activeDoc, setActiveDoc] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState({ title: "", content: "" });
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [searchResults, setSearchResults] = useState([]);

  const loadTree = useCallback(async () => {
    try {
      const { data } = await api.get(`/workspaces/${workspaceId}/docs`);
      setTree(data.docs);
    } catch {
      toast.error("Gagal memuat daftar doc");
    }
  }, [workspaceId]);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  // Load detail saat doc aktif berubah
  useEffect(() => {
    if (!activeId) {
      setActiveDoc(null);
      return;
    }
    api
      .get(`/docs/${activeId}`)
      .then(({ data }) => {
        setActiveDoc(data.doc);
        setDraft({ title: data.doc.title, content: data.doc.content });
        setEditMode(false);
      })
      .catch(() => toast.error("Gagal memuat doc"));
  }, [activeId]);

  // Search
  useEffect(() => {
    if (!debouncedSearch.trim() || debouncedSearch.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    let active = true;
    api
      .get(`/workspaces/${workspaceId}/docs/search`, {
        params: { q: debouncedSearch.trim() },
      })
      .then(({ data }) => active && setSearchResults(data.docs))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [debouncedSearch, workspaceId]);

  const createDoc = async (parentId = null) => {
    try {
      const { data } = await api.post(`/workspaces/${workspaceId}/docs`, {
        title: "Tanpa Judul",
        parentId,
      });
      await loadTree();
      setActiveId(data.doc.id);
    } catch {
      toast.error("Gagal membuat doc");
    }
  };

  const saveDoc = async () => {
    if (!activeDoc) return;
    setSaving(true);
    try {
      const { data } = await api.patch(`/docs/${activeDoc.id}`, draft);
      setActiveDoc(data.doc);
      setEditMode(false);
      toast.success("Doc disimpan");
      loadTree();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const deleteDoc = async () => {
    if (!activeDoc) return;
    const ok = await confirm({
      title: `Hapus "${activeDoc.title}"?`,
      description:
        "Doc ini dan semua sub-doc di bawahnya akan dihapus. Kamu masih bisa me-restore dari daftar terhapus.",
      confirmLabel: "Hapus",
    });
    if (!ok) return;
    try {
      await api.delete(`/docs/${activeDoc.id}`);
      toast.success("Doc dihapus");
      setActiveId(null);
      loadTree();
    } catch {
      toast.error("Gagal menghapus");
    }
  };

  const syncToGitea = async () => {
    if (!activeDoc) return;
    setSyncing(true);
    try {
      await api.post(`/docs/${activeDoc.id}/push-to-gitea`);
      toast.success("Doc disinkronkan ke Gitea Wiki");
    } catch (err) {
      toast.error(
        err.response?.data?.error || "Gagal menyinkronkan ke Gitea Wiki",
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <aside className="w-72 shrink-0 border-r border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-3">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari doc..."
              className="input pl-8 text-sm"
            />
          </div>
          {searchResults.length > 0 && (
            <div className="mt-2 max-h-60 overflow-y-auto rounded-md border border-slate-200">
              {searchResults.map((r) => (
                <button
                  key={r.id}
                  onClick={() => {
                    setActiveId(r.id);
                    setSearch("");
                    setSearchResults([]);
                  }}
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <p className="truncate font-medium text-slate-700">
                    {r.title}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    oleh {r.createdBy?.name}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-2">
          <Button onClick={() => createDoc(null)} className="w-full text-xs">
            <Plus size={16} /> Doc Baru
          </Button>
        </div>

        <nav className="overflow-y-auto p-2">
          <DocTree
            nodes={tree}
            activeId={activeId}
            onSelect={setActiveId}
            onAddChild={createDoc}
          />
        </nav>
      </aside>

      {/* Content */}
      <main className="flex-1 overflow-y-auto p-6">
        {!activeDoc ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
            <FileText size={16} />
            <p className="mt-3 text-sm">
              Pilih doc dari sidebar, atau buat baru
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl">
            <div className="mb-4 flex items-center justify-between gap-3">
              {editMode ? (
                <input
                  value={draft.title}
                  onChange={(e) =>
                    setDraft({ ...draft, title: e.target.value })
                  }
                  className="input text-xl font-semibold"
                />
              ) : (
                <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                  {activeDoc.title}
                </h1>
              )}
              <div className="flex shrink-0 gap-2">
                {editMode ? (
                  <>
                    <Button
                      variant="secondary"
                      onClick={syncToGitea}
                      loading={syncing}
                    >
                      <RotateCcw size={16} /> Sinkron ke Gitea Wiki
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => setEditMode(false)}
                    >
                      Batal
                    </Button>
                    <Button onClick={saveDoc} loading={saving}>
                      Simpan
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="secondary"
                      onClick={() => setEditMode(true)}
                    >
                      Edit
                    </Button>
                    <Button variant="danger" onClick={deleteDoc}>
                      <Trash2 size={16} />
                    </Button>
                  </>
                )}
              </div>
            </div>

            {editMode ? (
              <div data-color-mode="light">
                <MDEditor
                  value={draft.content}
                  onChange={(v) => setDraft({ ...draft, content: v || "" })}
                  height={500}
                  preview="live"
                />
              </div>
            ) : (
              <article className="prose prose-slate max-w-none">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeHighlight]}
                >
                  {activeDoc.content || "_Doc ini masih kosong._"}
                </ReactMarkdown>
              </article>
            )}

            <p className="mt-8 text-xs text-slate-400">
              Dibuat oleh {activeDoc.createdBy?.name} ·{" "}
              {new Date(activeDoc.updatedAt).toLocaleString("id-ID")}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

function DocTree({ nodes, activeId, onSelect, onAddChild, depth = 0 }) {
  return (
    <ul className={depth > 0 ? "ml-3 border-l border-slate-100" : ""}>
      {nodes.map((node) => (
        <li key={node.id}>
          <div
            className={`group flex items-center gap-1 rounded-md px-2 py-1.5 text-sm transition ${
              activeId === node.id
                ? "bg-brand-50 text-brand-700"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <button
              onClick={() => onSelect(node.id)}
              className="min-w-0 flex-1 truncate text-left"
            >
              {node.title}
            </button>
            <button
              onClick={() => onAddChild(node.id)}
              className="shrink-0 rounded p-1 opacity-0 transition hover:bg-slate-200 group-hover:opacity-100"
              title="Tambah sub-doc"
            >
              <Plus size={16} />
            </button>
          </div>
          {node.children?.length > 0 && (
            <DocTree
              nodes={node.children}
              activeId={activeId}
              onSelect={onSelect}
              onAddChild={onAddChild}
              depth={depth + 1}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
