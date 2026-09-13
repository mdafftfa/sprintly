// src/components/board/ListChecklist.jsx
import { useState } from "react";
import {
  CheckSquare,
  Plus,
  X,
  Trash2,
  ChevronDown,
  GitBranch,
  ExternalLink,
  Loader2,
  Link2,
  AlertTriangle,
  Zap,
} from "lucide-react";
import api from "../../services/api";
import toast from "react-hot-toast";
import ListPushTracker from "./ListPushTracker";

// Base URL web Gitea — konsisten dengan GiteaPanel & SettingsPage.
const GITEA_WEB_URL = "https://gitea.agsatu.net";

/**
 * Checklist yang nempel ke sebuah LIST (kolom board) — bukan ke card.
 * Dipakai sebagai kriteria selesai (Definition of Done) per tahap. Tiap item
 * boleh ditautkan ke satu issue Gitea; kalau ditautkan, item otomatis ditandai
 * selesai saat ada commit/PR yang menyebut issue itu.
 */
export default function ListChecklist({
  listId,
  items = [],
  giteaRepo = null,
  onAdded,
  onUpdated,
  onRemoved,
}) {
  const [expanded, setExpanded] = useState(items.length > 0);
  const [newContent, setNewContent] = useState("");
  const [adding, setAdding] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  // --- Pemilih issue Gitea (di-load sekali, dipakai bareng) ---
  const [issues, setIssues] = useState([]);
  const [issuesLoading, setIssuesLoading] = useState(false);
  const [issuesLoaded, setIssuesLoaded] = useState(false);
  const [notConnected, setNotConnected] = useState(false);
  const [pickerFor, setPickerFor] = useState(null); // null | "new" | itemId
  const [newIssueNumber, setNewIssueNumber] = useState("");

  const total = items.length;
  const done = items.filter((i) => i.isDone).length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;
  const linkedCount = items.filter((i) => i.giteaIssueId).length;

  // Daftar issue di repo workspace baru diambil saat pemilih pertama dibuka —
  // supaya kolom yang tidak memakai fitur ini tidak menambah request.
  const ensureIssues = async () => {
    if (issuesLoaded || issuesLoading) return;
    setIssuesLoading(true);
    try {
      const { data } = await api.get(`/gitea/lists/${listId}/repo-issues`, {
        params: { state: "open" },
      });
      setIssues(data.issues);
      setNotConnected(false);
    } catch (err) {
      if (err.response?.status === 400) {
        setNotConnected(true);
      } else {
        toast.error(
          err.response?.data?.error ||
            "Gagal memuat issue dari repo workspace",
        );
      }
    } finally {
      setIssuesLoaded(true);
      setIssuesLoading(false);
    }
  };

  const openPicker = (target) => {
    const next = pickerFor === target ? null : target;
    setPickerFor(next);
    if (next) ensureIssues();
  };

  const addItem = async (e) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    setAdding(true);
    try {
      const { data } = await api.post(`/lists/${listId}/checklist`, {
        content: newContent.trim(),
        ...(newIssueNumber ? { giteaIssueId: Number(newIssueNumber) } : {}),
      });
      setNewContent("");
      setNewIssueNumber("");
      setPickerFor(null);
      onAdded?.(data.item);
    } catch (err) {
      toast.error(
        err.response?.data?.error || "Gagal menambah item checklist",
      );
    } finally {
      setAdding(false);
    }
  };

  const toggleItem = async (item) => {
    const nextDone = !item.isDone;
    setTogglingId(item.id);
    // Optimistic: langsung ubah di UI, rollback kalau request gagal.
    onUpdated?.({ ...item, isDone: nextDone, autoDoneAt: null });
    try {
      const { data } = await api.patch(
        `/lists/${listId}/checklist/${item.id}`,
        { isDone: nextDone },
      );
      onUpdated?.(data.item);
    } catch (err) {
      onUpdated?.(item);
      toast.error(err.response?.data?.error || "Gagal update item");
    } finally {
      setTogglingId(null);
    }
  };

  // issueNumber falsy = lepas tautan.
  const linkItem = async (item, issueNumber) => {
    try {
      const { data } = await api.patch(
        `/lists/${listId}/checklist/${item.id}`,
        { giteaIssueId: issueNumber ? Number(issueNumber) : null },
      );
      onUpdated?.(data.item);
      setPickerFor(null);
      if (issueNumber) toast.success(`Item ditautkan ke issue #${issueNumber}`);
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menautkan issue");
    }
  };

  const removeItem = async (itemId) => {
    setRemovingId(itemId);
    try {
      await api.delete(`/lists/${listId}/checklist/${itemId}`);
      onRemoved?.(itemId);
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menghapus item");
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="border-t border-slate-200/80 pt-1.5">
      {/* Header */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left transition hover:bg-slate-200/60"
      >
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-slate-600">
          <CheckSquare size={12} className="shrink-0" />
          <span
            className="truncate"
            title="Checklist untuk tahap/kolom ini (kriteria selesai) — bukan checklist per-card"
          >
            Checklist Kolom
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {total > 0 && (
            <span className="text-[10px] font-normal text-slate-500">
              {done}/{total}
            </span>
          )}
          <ChevronDown
            size={12}
            className={`text-slate-400 transition-transform duration-200 ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      {/* Progress + ringkasan */}
      {total > 0 && (
        <div className="mx-2 mt-1.5">
          <div className="h-1 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-brand-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1 text-[10px] text-slate-500">
            {done}/{total} selesai
            {linkedCount > 0 && ` · ${linkedCount} issue Gitea tertaut`}
          </p>
        </div>
      )}

      {expanded && (
        <div className="mt-2 space-y-0.5">
          {/* Panduan singkat kalau masih kosong */}
          {items.length === 0 && (
            <div className="mx-1 mb-1 rounded-md border border-dashed border-slate-300 bg-white/70 p-2.5">
              <p className="text-[11px] font-medium text-slate-600">
                Belum ada item checklist.
              </p>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                Checklist kolom dipakai sebagai kriteria selesai (Definition of
                Done) untuk tahap ini.
                {giteaRepo
                  ? ` Tautkan item ke issue ${giteaRepo.owner}/${giteaRepo.repo} supaya otomatis tercentang saat ada commit yang menyebut nomor issue-nya.`
                  : " Hubungkan workspace ke repo Gitea dari Dashboard supaya item bisa ditautkan ke issue."}
              </p>
            </div>
          )}

          {items.map((item) => (
            <div
              key={item.id}
              className="group rounded-md px-2 py-1 transition hover:bg-white/70"
            >
              <div className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={item.isDone}
                  disabled={togglingId === item.id}
                  onChange={() => toggleItem(item)}
                  aria-label={item.content}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <div className="min-w-0 flex-1">
                  <span
                    className={`block break-words text-xs ${
                      item.isDone
                        ? "text-slate-400 line-through"
                        : "text-slate-700"
                    }`}
                  >
                    {item.content}
                  </span>

                  {item.giteaIssueId && (
                    <div className="mt-0.5 flex flex-wrap items-center gap-1">
                      <a
                        href={`${GITEA_WEB_URL}/${item.giteaRepoOwner}/${item.giteaRepoName}/issues/${item.giteaIssueId}`}
                        target="_blank"
                        rel="noreferrer"
                        title={`Issue Gitea: ${item.giteaIssueTitle || ""} (status: ${item.giteaIssueState || "tidak diketahui"})`}
                        className="inline-flex items-center gap-0.5 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 transition hover:bg-slate-300/80"
                      >
                        <GitBranch size={9} className="shrink-0" />#
                        {item.giteaIssueId}
                        {item.giteaIssueState && (
                          <span
                            className={
                              item.giteaIssueState === "open"
                                ? "text-emerald-600"
                                : "text-purple-600"
                            }
                          >
                            · {item.giteaIssueState}
                          </span>
                        )}
                        <ExternalLink size={8} className="shrink-0" />
                      </a>
                      {item.isDone && item.autoDoneAt && (
                        <span
                          className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700"
                          title="Dicentang otomatis oleh commit/PR Gitea, bukan manual"
                        >
                          <Zap size={9} /> auto
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-0.5 opacity-70 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  {giteaRepo && (
                    <button
                      type="button"
                      onClick={() => openPicker(item.id)}
                      title={
                        item.giteaIssueId
                          ? "Ganti issue Gitea"
                          : "Tautkan ke issue Gitea"
                      }
                      className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-brand-600"
                    >
                      <Link2 size={11} />
                    </button>
                  )}
                  {item.giteaIssueId && (
                    <button
                      type="button"
                      onClick={() => linkItem(item, null)}
                      title="Lepas tautan issue"
                      className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-amber-600"
                    >
                      <X size={11} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    disabled={removingId === item.id}
                    title="Hapus item"
                    className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-red-500"
                  >
                    {removingId === item.id ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Trash2 size={11} />
                    )}
                  </button>
                </div>
              </div>

              {pickerFor === item.id && (
                <IssuePicker
                  value={item.giteaIssueId ? String(item.giteaIssueId) : ""}
                  onChange={(value) => linkItem(item, value)}
                  issues={issues}
                  loading={issuesLoading}
                  notConnected={notConnected}
                />
              )}
            </div>
          ))}

          {/* Tambah item */}
          <form onSubmit={addItem} className="pt-1">
            <div className="flex gap-1.5">
              <input
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="Tambah item checklist..."
                aria-label="Item checklist baru"
                className="input flex-1 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={adding || !newContent.trim()}
                title="Tambah item"
                className="btn-secondary shrink-0 px-2 py-1.5"
              >
                {adding ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Plus size={13} />
                )}
              </button>
            </div>

            {giteaRepo ? (
              <>
                <div className="mt-1 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openPicker("new")}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-brand-600"
                  >
                    <Link2 size={10} />
                    {newIssueNumber
                      ? `Issue #${newIssueNumber}`
                      : "Tautkan ke issue Gitea"}
                  </button>
                  {newIssueNumber && (
                    <button
                      type="button"
                      onClick={() => setNewIssueNumber("")}
                      className="text-[10px] text-slate-400 transition hover:text-red-500"
                    >
                      batal
                    </button>
                  )}
                </div>

                {pickerFor === "new" && (
                  <IssuePicker
                    value={newIssueNumber}
                    onChange={setNewIssueNumber}
                    issues={issues}
                    loading={issuesLoading}
                    notConnected={notConnected}
                  />
                )}
              </>
            ) : (
              <p className="mt-1.5 flex items-start gap-1 text-[10px] leading-relaxed text-amber-600">
                <AlertTriangle size={10} className="mt-0.5 shrink-0" />
                Workspace belum terhubung ke repo Gitea. Item tetap bisa
                ditambah, tapi belum bisa ditautkan ke issue.
              </p>
            )}
          </form>

          {/* Push tracker kolom — hanya relevan kalau ada item bertaut issue */}
          {linkedCount > 0 && (
            <>
              <p className="mx-2 mt-2 text-[10px] leading-relaxed text-slate-400">
                Item bertaut otomatis tercentang saat ada commit/PR yang
                menyebut nomor issue-nya.
              </p>
              <ListPushTracker listId={listId} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Dropdown pilih issue open dari repo Gitea workspace. Nilai "" berarti
 * "tanpa issue" (dipakai buat melepas tautan).
 */
function IssuePicker({ value, onChange, issues, loading, notConnected }) {
  if (loading) {
    return (
      <div className="mt-1.5 flex items-center gap-1.5 px-1 text-[11px] text-slate-400">
        <Loader2 size={11} className="animate-spin" /> Memuat issue...
      </div>
    );
  }

  if (notConnected) {
    return (
      <p className="mt-1.5 px-1 text-[11px] text-amber-600">
        Workspace ini belum terhubung ke repo Gitea.
      </p>
    );
  }

  if (issues.length === 0) {
    return (
      <p className="mt-1.5 px-1 text-[11px] text-slate-400">
        Tidak ada open issue di repo ini.
      </p>
    );
  }

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="input mt-1.5 py-1.5 text-xs"
      aria-label="Pilih issue Gitea"
    >
      <option value="">-- Tanpa issue --</option>
      {issues.map((issue) => (
        <option key={issue.number} value={issue.number}>
          #{issue.number} — {issue.title}
        </option>
      ))}
    </select>
  );
}
