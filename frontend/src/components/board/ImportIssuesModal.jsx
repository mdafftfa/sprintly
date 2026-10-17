// src/components/board/ImportIssuesModal.jsx
import { useState, useEffect } from "react";
import { Loader2, Download } from "lucide-react";
import api from "../../services/api";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import toast from "react-hot-toast";

export default function ImportIssuesModal({
  open,
  boardId,
  lists,
  onClose,
  onImported,
}) {
  const [loading, setLoading] = useState(true);
  const [notConnected, setNotConnected] = useState(false);
  const [repoInfo, setRepoInfo] = useState(null);
  const [issues, setIssues] = useState([]);
  const [selectedNumbers, setSelectedNumbers] = useState([]);
  const [targetListId, setTargetListId] = useState(lists?.[0]?.id || "");
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setNotConnected(false);
    setSelectedNumbers([]);
    api
      .get(`/gitea/boards/${boardId}/importable-issues`)
      .then(({ data }) => {
        setRepoInfo({ owner: data.owner, repo: data.repo });
        setIssues(data.issues);
      })
      .catch((err) => {
        if (err.response?.status === 400) {
          setNotConnected(true);
        } else {
          toast.error(
            err.response?.data?.error || "Gagal memuat issue dari Gitea",
          );
        }
      })
      .finally(() => setLoading(false));
  }, [open, boardId]);

  const toggleIssue = (number) => {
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
    if (!targetListId || selectedNumbers.length === 0) return;
    setImporting(true);
    try {
      const { data } = await api.post(`/gitea/boards/${boardId}/import`, {
        listId: targetListId,
        issueNumbers: selectedNumbers,
      });
      toast.success(`${data.cards.length} card berhasil di-import!`);
      onImported?.(data.cards);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal import issue");
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Import Issue dari Gitea">
      {loading ? (
        <div className="flex items-center gap-2 py-8 justify-center text-sm text-slate-400">
          <Loader2 size={16} className="animate-spin" /> Memuat issue...
        </div>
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
            <label className="label">Masukkan ke list</label>
            <select
              value={targetListId}
              onChange={(e) => setTargetListId(e.target.value)}
              className="input"
            >
              {lists?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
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
                <span className="font-mono tabular-nums text-xs text-slate-400">
                  #{issue.number}
                </span>
                <span className="truncate text-slate-700">{issue.title}</span>
              </label>
            ))}
          </div>

          <Button
            onClick={handleImport}
            loading={importing}
            disabled={selectedNumbers.length === 0 || !targetListId}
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
