"use client";

import * as React from "react";
import { Link, usePage } from "@inertiajs/react";
import MDEditor from "@uiw/react-md-editor";
import {
  FileText,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useDebounce } from "@/hooks/use-debounce";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import "highlight.js/styles/github.css";


interface DocNode {
  id: string;
  title: string;
  parentId: string | null;
  position: number;
  updatedAt: string;
  createdBy?: { id: string; name: string; avatarUrl?: string | null } | null;
  children: DocNode[];
}

interface DocDetail {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
  createdBy?: { name: string } | null;
}

interface SearchResult {
  id: string;
  title: string;
  createdBy?: { name: string } | null;
}

export default function WikiPage() {
  const { workspaceId } = usePage<{ workspaceId: string }>().props;
  const confirm = useConfirm();

  const [tree, setTree] = React.useState<DocNode[]>([]);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [activeDoc, setActiveDoc] = React.useState<DocDetail | null>(null);
  const [editMode, setEditMode] = React.useState(false);
  const [draft, setDraft] = React.useState({ title: "", content: "" });
  const [saving, setSaving] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [searchResults, setSearchResults] = React.useState<SearchResult[]>([]);

  const loadTree = React.useCallback(async () => {
    try {
      const { data } = await api.get<{ docs: DocNode[] }>(
        `/workspaces/${workspaceId}/docs`,
      );
      setTree(data.docs);
    } catch {
      toast.error("Gagal memuat daftar doc");
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  React.useEffect(() => {
    loadTree();
  }, [loadTree]);

  React.useEffect(() => {
    if (!activeId) {
      setActiveDoc(null);
      return;
    }

    let active = true;
    api
      .get<{ doc: DocDetail }>(`/docs/${activeId}`)
      .then(({ data }) => {
        if (!active) return;
        setActiveDoc(data.doc);
        setDraft({ title: data.doc.title, content: data.doc.content || "" });
        setEditMode(false);
      })
      .catch(() => toast.error("Gagal memuat doc"));

    return () => {
      active = false;
    };
  }, [activeId]);

  React.useEffect(() => {
    const query = debouncedSearch.trim();
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }

    let active = true;
    api
      .get<{ docs: SearchResult[] }>(
        `/workspaces/${workspaceId}/docs/search`,
        { params: { q: query } },
      )
      .then(({ data }) => {
        if (active) setSearchResults(data.docs);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [debouncedSearch, workspaceId]);

  const createDoc = async (parentId: string | null = null) => {
    try {
      const { data } = await api.post<{ doc: { id: string } }>(
        `/workspaces/${workspaceId}/docs`,
        { title: "Tanpa Judul", parentId },
      );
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
      const { data } = await api.patch<{ doc: DocDetail }>(
        `/docs/${activeDoc.id}`,
        draft,
      );
      setActiveDoc(data.doc);
      setEditMode(false);
      toast.success("Doc disimpan");
      loadTree();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menyimpan"));
    } finally {
      setSaving(false);
    }
  };

  const deleteDoc = async () => {
    if (!activeDoc) return;
    if (
      !(await confirm({
        title: `Hapus "${activeDoc.title}"?`,
        description:
          "Doc ini dan semua sub-doc di bawahnya akan dihapus. Kamu masih bisa me-restore dari daftar terhapus.",
        confirmLabel: "Hapus doc",
      }))
    ) {
      return;
    }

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
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menyinkronkan ke Gitea Wiki"));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="h-full bg-paper">
      <div className="flex h-full w-full flex-col sm:flex-row">
      <aside className="max-h-72 w-full shrink-0 overflow-y-auto border-b border-border bg-card sm:max-h-none sm:w-72 sm:overflow-visible sm:border-r sm:border-b-0">
        <div className="border-b border-border/70 p-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 rounded-md font-mono text-[12px] text-slate-500 transition-colors hover:text-brand-700"
          >
            ← Dashboard
          </Link>
          <h1 className="mt-2 font-display text-[1.3rem] font-semibold tracking-[-0.02em] text-slate-900">
            Wiki workspace
          </h1>
          <div className="relative mt-3">
            <Search
              size={15}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari doc..."
              className="pl-8 text-sm"
            />
          </div>
          {searchResults.length > 0 && (
            <div className="mt-2 max-h-60 overflow-y-auto rounded-lg border border-border bg-white shadow-sm">
              {searchResults.map((result) => (
                <button
                  key={result.id}
                  onClick={() => {
                    setActiveId(result.id);
                    setSearch("");
                    setSearchResults([]);
                  }}
                  className="block w-full border-b border-border/60 px-3 py-2.5 text-left text-sm transition-colors last:border-0 hover:bg-brand-50/60"
                >
                  <p className="truncate font-medium text-slate-700">
                    {result.title}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    oleh {result.createdBy?.name}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 pt-3">
          <Button
            onClick={() => createDoc(null)}
            className="w-full text-xs"
            size="sm"
          >
            <Plus size={16} /> Doc baru
          </Button>
        </div>

        <nav className="overflow-y-auto p-2.5">
          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 size={16} className="animate-spin text-slate-400" />
            </div>
          ) : (
            <DocTree
              nodes={tree}
              activeId={activeId}
              onSelect={setActiveId}
              onAddChild={createDoc}
            />
          )}
        </nav>
      </aside>

      <main className="flex-1 overflow-y-auto">
        {!activeDoc ? (
          <div className="flex h-full min-h-72 flex-col items-center justify-center px-6 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100">
              <FileText size={22} />
            </span>
            <p className="mt-4 text-sm font-medium text-slate-700">
              Belum ada doc yang dibuka
            </p>
            <p className="mt-1 max-w-xs text-[13px] leading-5 text-slate-500">
              Pilih doc dari daftar di samping, atau buat doc baru untuk mulai
              menulis.
            </p>
          </div>
        ) : (
          <div className="mx-auto w-full px-5 py-8 sm:px-8">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              {editMode ? (
                <Input
                  value={draft.title}
                  onChange={(event) =>
                    setDraft({ ...draft, title: event.target.value })
                  }
                  className="h-10 font-display text-lg font-semibold"
                  aria-label="Judul doc"
                />
              ) : (
                <h1 className="font-display text-[2rem] leading-[1.1] font-semibold tracking-[-0.02em] text-slate-900">
                  {activeDoc.title}
                </h1>
              )}
              <div className="flex shrink-0 flex-wrap gap-1.5">
                {editMode ? (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={syncToGitea}
                      disabled={syncing}
                    >
                      <RotateCcw size={14} /> Sinkron ke Gitea
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditMode(false)}
                    >
                      Batal
                    </Button>
                    <Button size="sm" onClick={saveDoc} loading={saving}>
                      Simpan
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditMode(true)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={deleteDoc}
                      className="size-8 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Hapus doc"
                      aria-label="Hapus doc"
                    >
                      <Trash2 size={15} />
                    </Button>
                  </>
                )}
              </div>
            </div>

            {editMode ? (
              <div data-color-mode="light" className="overflow-hidden rounded-2xl border border-border">
                <MDEditor
                  value={draft.content}
                  onChange={(value) =>
                    setDraft({ ...draft, content: value || "" })
                  }
                  height={520}
                  preview="live"
                />
              </div>
            ) : (
              <article className="wiki-body">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeHighlight]}
                >
                  {activeDoc.content || "_Doc ini masih kosong._"}
                </ReactMarkdown>
              </article>
            )}

            <div className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-4 text-xs text-slate-400">
              <span>Dibuat oleh {activeDoc.createdBy?.name}</span>
              <span aria-hidden="true">·</span>
              <span>
                Terakhir diubah{" "}
                {new Date(activeDoc.updatedAt).toLocaleString("id-ID")}
              </span>
            </div>
          </div>
        )}
      </main>
      </div>
    </div>
  );
}

function DocTree({
  nodes,
  activeId,
  onSelect,
  onAddChild,
  depth = 0,
}: {
  nodes: DocNode[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onAddChild: (parentId: string) => void;
  depth?: number;
}) {
  return (
    <ul className={depth > 0 ? "ml-3 border-l border-border/70" : "space-y-0.5"}>
      {nodes.map((node) => (
        <li key={node.id}>
          <div
            className={`group flex items-center gap-1 rounded-md px-2 py-1.5 text-[13px] transition-colors ${
              activeId === node.id
                ? "bg-brand-50 font-medium text-brand-800"
                : "text-slate-600 hover:bg-secondary/70"
            }`}
          >
            <button
              onClick={() => onSelect(node.id)}
              className="min-w-0 flex-1 truncate text-left outline-none focus-visible:text-brand-700"
            >
              {node.title}
            </button>
            <button
              onClick={() => onAddChild(node.id)}
              className="shrink-0 rounded p-1 text-slate-400 opacity-0 transition-colors hover:bg-white hover:text-brand-700 group-hover:opacity-100 focus-visible:opacity-100"
              title="Tambah sub-doc"
              aria-label={`Tambah sub-doc di ${node.title}`}
            >
              <Plus size={14} />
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
