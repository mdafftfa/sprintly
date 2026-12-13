"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import type { BoardStatus, GiteaIssue } from "@/types";

export function ImportIssuesModal({
  open,
  boardId,
  statuses,
  onClose,
  onImported,
}: {
  open: boolean;
  boardId: string;
  statuses: BoardStatus[];
  onClose: () => void;
  onImported: () => void;
}) {
  const [loading, setLoading] = React.useState(true);
  const [notConnected, setNotConnected] = React.useState(false);
  const [repoInfo, setRepoInfo] = React.useState<{
    owner: string;
    repo: string;
  } | null>(null);
  const [issues, setIssues] = React.useState<GiteaIssue[]>([]);
  const [selectedNumbers, setSelectedNumbers] = React.useState<number[]>([]);
  const [targetStatusId, setTargetStatusId] = React.useState(statuses[0]?.id || "");
  const [importing, setImporting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setLoading(true);
    setNotConnected(false);
    setSelectedNumbers([]);
    setTargetStatusId(statuses[0]?.id || "");
    api
      .get<{ owner: string; repo: string; issues: GiteaIssue[] }>(
        `/gitea/boards/${boardId}/importable-issues`,
      )
      .then(({ data }) => {
        setRepoInfo({ owner: data.owner, repo: data.repo });
        setIssues(data.issues);
      })
      .catch((error) => {
        const status = (error as { response?: { status?: number } }).response
          ?.status;
        if (status === 400) {
          setNotConnected(true);
        } else {
          toast.error(apiErrorMessage(error, "Gagal memuat issue dari Gitea"));
        }
      })
      .finally(() => setLoading(false));
  }, [open, boardId, statuses]);

  const toggleIssue = (number: number) => {
    setSelectedNumbers((prev) =>
      prev.includes(number)
        ? prev.filter((n) => n !== number)
        : [...prev, number],
    );
  };

  const toggleAll = () => {
    setSelectedNumbers((prev) =>
      prev.length === issues.length ? [] : issues.map((i) => i.number),
    );
  };

  const handleImport = async () => {
    if (!targetStatusId || selectedNumbers.length === 0) return;
    setImporting(true);
    try {
      const { data } = await api.post<{ cards: unknown[] }>(
        `/gitea/boards/${boardId}/import`,
        { statusId: targetStatusId, issueNumbers: selectedNumbers },
      );
      toast.success(`${data.cards.length} card berhasil di-import!`);
      onImported();
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal import issue"));
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Import Issue dari Gitea">
      {loading ? (
        <Spinner size="md" className="py-8" />
      ) : notConnected ? (
        <p className="py-6 text-center text-sm text-slate-400">
          Workspace ini belum terhubung ke repo Gitea manapun. Hubungkan dulu
          dari halaman Dashboard.
        </p>
      ) : issues.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">
          Semua open issue di {repoInfo?.owner}/{repoInfo?.repo} sudah
          ter-import ke board ini.
        </p>
      ) : (
        <div>
          <p className="mb-3 text-sm text-slate-500">
            Pilih issue dari{" "}
            <span className="font-medium">
              {repoInfo?.owner}/{repoInfo?.repo}
            </span>{" "}
            yang mau di-import jadi card baru.
          </p>

          <div className="mb-3">
            <Label htmlFor="import-target-status">Masukkan ke status</Label>
            <NativeSelect
              id="import-target-status"
              value={targetStatusId}
              onChange={(e) => setTargetStatusId(e.target.value)}
            >
              {statuses.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.title}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="mb-2 flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs text-slate-500">
              <input
                type="checkbox"
                checked={selectedNumbers.length === issues.length}
                onChange={toggleAll}
              />
              Pilih semua ({issues.length})
            </label>
            <span className="text-xs text-slate-400">
              {selectedNumbers.length} dipilih
            </span>
          </div>

          <div className="mb-4 max-h-64 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
            {issues.map((issue) => (
              <label
                key={issue.number}
                className="flex items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={selectedNumbers.includes(issue.number)}
                  onChange={() => toggleIssue(issue.number)}
                />
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  #{issue.number}
                </span>
                <span className="truncate text-slate-700">{issue.title}</span>
              </label>
            ))}
          </div>

          <Button
            type="button"
            onClick={handleImport}
            loading={importing}
            disabled={selectedNumbers.length === 0 || !targetStatusId}
            className="w-full"
          >
            <Download size={16} /> Import{" "}
            {selectedNumbers.length > 0 && `(${selectedNumbers.length})`}
          </Button>
        </div>
      )}
    </Modal>
  );
}
