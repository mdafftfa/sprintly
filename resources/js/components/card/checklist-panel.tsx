"use client";

import * as React from "react";
import { CheckSquare, GitCommitHorizontal, Plus, X } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import type { ChecklistItem, GiteaCommitItem } from "@/types";

/**
 * Checklist card. Tiap item bisa ditautkan ke satu atau beberapa commit Gitea
 * terbaru (branch default repo); menautkan otomatis menandai item selesai.
 * Tautan commit hanya bisa dikelola saat card berada di status In Progress.
 */
export function ChecklistPanel({
  cardId,
  boardId,
  items = [],
  canLinkCommit = false,
  onReload,
}: {
  cardId: string;
  boardId?: string;
  items?: ChecklistItem[];
  canLinkCommit?: boolean;
  onReload?: () => void;
}) {
  const [newContent, setNewContent] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [removingId, setRemovingId] = React.useState<string | null>(null);
  const [pickerItemId, setPickerItemId] = React.useState<string | null>(null);
  const [linkingId, setLinkingId] = React.useState<string | null>(null);
  const [unlinkingId, setUnlinkingId] = React.useState<string | null>(null);
  const [commits, setCommits] = React.useState<GiteaCommitItem[]>([]);
  const [commitsBranch, setCommitsBranch] = React.useState<string | null>(null);
  const [commitsLoading, setCommitsLoading] = React.useState(false);
  const [selectedShas, setSelectedShas] = React.useState<string[]>([]);

  const total = items.length;
  const done = items.filter((i) => i.isDone).length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;

  const loadCommits = React.useCallback(async () => {
    if (!boardId) return;

    setCommitsLoading(true);

    try {
      const { data } = await api.get<{
        branch: string | null;
        commits: GiteaCommitItem[];
      }>("/gitea/boards/" + boardId + "/commits", {
        params: { limit: 30 },
      });
      setCommits(Array.isArray(data.commits) ? data.commits : []);
      setCommitsBranch(data.branch);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal memuat commit dari Gitea"));
    } finally {
      setCommitsLoading(false);
    }
  }, [boardId]);

  const togglePicker = async (itemId: string) => {
    const isSameItem = pickerItemId === itemId;

    setPickerItemId(isSameItem ? null : itemId);
    setSelectedShas([]);

    if (!isSameItem && commits.length === 0) {
      await loadCommits();
    }
  };

  const closePicker = () => {
    setPickerItemId(null);
    setSelectedShas([]);
  };

  const toggleSelected = (sha: string) => {
    setSelectedShas((current) =>
      current.includes(sha)
        ? current.filter((value) => value !== sha)
        : [...current, sha],
    );
  };

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    setAdding(true);
    try {
      await api.post(`/cards/${cardId}/checklist`, {
        content: newContent.trim(),
      });
      setNewContent("");
      onReload?.();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menambah item checklist"));
    } finally {
      setAdding(false);
    }
  };

  const removeItem = async (itemId: string) => {
    setRemovingId(itemId);
    try {
      await api.delete(`/cards/${cardId}/checklist/${itemId}`);
      onReload?.();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menghapus item"));
    } finally {
      setRemovingId(null);
    }
  };

  const linkSelected = async (itemId: string) => {
    const shas = selectedShas.filter((sha) =>
      commits.some((commit) => commit.sha === sha),
    );

    if (shas.length === 0) return;

    setLinkingId(itemId);

    try {
      for (const sha of shas) {
        const commit = commits.find((entry) => entry.sha === sha);

        if (!commit) continue;

        await api.post(`/cards/${cardId}/checklist/${itemId}/refs`, {
          sha: commit.sha,
          message: commit.message,
          author: commit.author ?? null,
          url: commit.url ?? null,
          branch: commit.branch ?? commitsBranch,
        });
      }

      toast.success(
        `${shas.length} commit ditautkan. Item ditandai selesai.`,
      );
      closePicker();
      await onReload?.();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menautkan commit"));
    } finally {
      setLinkingId(null);
    }
  };

  const unlinkRef = async (itemId: string, refId: string) => {
    setUnlinkingId(refId);

    try {
      await api.delete(`/cards/${cardId}/checklist/${itemId}/refs/${refId}`);
      await onReload?.();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal melepas tautan commit"));
    } finally {
      setUnlinkingId(null);
    }
  };

  return (
    <div className="mb-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
          <CheckSquare size={14} /> Checklist
        </p>
        {total > 0 && (
          <span className="text-xs text-slate-400">
            {done}/{total} selesai
          </span>
        )}
      </div>

      {total > 0 && <Progress value={progress} className="mb-2" />}

      {!canLinkCommit ? (
        <p className="mb-2 text-[11px] text-slate-400">
          Tautkan commit hanya tersedia saat card di status In Progress.
        </p>
      ) : null}

      <div className="mb-2 space-y-1.5">
        {items.map((item) => {
          const refCount = item.refs?.length ?? 0;

          return (
            <div
              key={item.id}
              className="group rounded-lg border border-transparent px-1 py-1 hover:border-border hover:bg-white"
            >
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={item.isDone}
                  disabled
                  className="disabled:cursor-default disabled:opacity-100"
                  title="Checkbox tercentang otomatis saat item ditautkan ke commit Gitea"
                />
                <span
                  className={`flex-1 text-sm ${
                    item.isDone
                      ? "text-slate-400 line-through"
                      : "text-slate-700"
                  }`}
                >
                  {item.content}
                </span>

                {canLinkCommit && boardId ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void togglePicker(item.id)}
                    disabled={linkingId === item.id}
                    className="h-7 gap-1 px-2 text-[11px] text-slate-500 hover:text-brand-700"
                    title="Tautkan item ini ke satu atau beberapa commit Gitea"
                  >
                    <GitCommitHorizontal size={12} /> Commit
                    {refCount > 0 ? ` (${refCount})` : ""}
                  </Button>
                ) : null}

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeItem(item.id)}
                  disabled={removingId === item.id}
                  className="size-6 text-slate-300 opacity-0 group-hover:opacity-100 hover:bg-transparent hover:text-red-500 [&_svg]:size-3.5"
                  aria-label={`Hapus item ${item.content}`}
                >
                  <X size={13} />
                </Button>
              </div>

              {item.refs && item.refs.length > 0 ? (
                <ul className="mt-1.5 ml-7 space-y-1">
                  {item.refs.map((ref) => (
                    <li
                      key={ref.id}
                      className="flex items-center gap-1.5 text-[11px] text-slate-500"
                    >
                      <GitCommitHorizontal
                        size={12}
                        className="shrink-0 text-green-600"
                      />
                      <a
                        href={ref.url ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-[11px] text-brand-700 hover:underline"
                        title={ref.message ?? ref.refKey}
                      >
                        {ref.refKey.slice(0, 7)}
                      </a>
                      <span className="min-w-0 truncate">
                        {ref.message ?? "—"}
                      </span>
                      {ref.branch ? (
                        <span className="shrink-0 rounded-full bg-secondary px-1.5 py-0.5">
                          {ref.branch}
                        </span>
                      ) : null}
                      {canLinkCommit ? (
                        <button
                          type="button"
                          onClick={() => void unlinkRef(item.id, ref.id)}
                          disabled={unlinkingId === ref.id}
                          className="ml-auto shrink-0 rounded p-0.5 text-slate-300 transition hover:bg-red-50 hover:text-red-500"
                          aria-label="Lepas tautan commit"
                        >
                          <X size={11} />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}

              {canLinkCommit && pickerItemId === item.id ? (
                <div className="mt-2 ml-7 rounded-lg border border-border bg-white p-2">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-500">
                      Pilih satu atau beberapa commit
                      {commitsBranch ? ` (${commitsBranch})` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => void loadCommits()}
                      className="text-[11px] font-medium text-brand-700 hover:underline"
                    >
                      Muat ulang
                    </button>
                  </div>

                  {commitsLoading ? (
                    <p className="px-1 py-2 text-xs text-slate-400">
                      Memuat commit...
                    </p>
                  ) : commits.length === 0 ? (
                    <p className="px-1 py-2 text-xs text-slate-400">
                      Tidak ada commit pada branch ini.
                    </p>
                  ) : (
                    <div className="max-h-56 space-y-0.5 overflow-y-auto">
                      {commits.map((commit) => {
                        const isLinked =
                          item.refs?.some((ref) => ref.refKey === commit.sha) ??
                          false;
                        const isSelected = selectedShas.includes(commit.sha);

                        return (
                          <label
                            key={commit.sha}
                            className={`flex items-center gap-2 rounded px-1.5 py-1 text-xs ${
                              isLinked
                                ? "cursor-default opacity-60"
                                : "cursor-pointer hover:bg-slate-50"
                            }`}
                          >
                            <Checkbox
                              checked={isLinked || isSelected}
                              disabled={isLinked || linkingId === item.id}
                              onCheckedChange={() => {
                                if (!isLinked) toggleSelected(commit.sha);
                              }}
                            />
                            <span className="shrink-0 font-mono text-[11px] text-brand-700">
                              {commit.shortSha}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-slate-600">
                              {commit.message}
                            </span>
                            {isLinked ? (
                              <span className="shrink-0 text-[10px] font-medium text-green-600">
                                tertaut
                              </span>
                            ) : null}
                          </label>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-2 flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={closePicker}
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      variant="success"
                      size="sm"
                      disabled={
                        selectedShas.length === 0 || linkingId === item.id
                      }
                      onClick={() => void linkSelected(item.id)}
                    >
                      Tautkan
                      {selectedShas.length > 0
                        ? ` (${selectedShas.length})`
                        : ""}
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <form onSubmit={addItem} className="flex gap-2">
        <Input
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Tambah item checklist..."
          className="flex-1"
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          disabled={adding || !newContent.trim()}
        >
          <Plus size={16} />
        </Button>
      </form>
    </div>
  );
}
