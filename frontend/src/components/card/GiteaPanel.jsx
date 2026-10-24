// src/components/card/GiteaPanel.jsx
import { useState, useEffect } from "react";
import {
  Link2,
  RefreshCw,
  ExternalLink,
  GitBranch,
  AlertCircle,
  Loader2,
} from "lucide-react";
import api from "../../services/api";
import Button from "../ui/Button";
import Badge from "../ui/Badge";
import toast from "react-hot-toast";
import { useConfirm } from "../../contexts/ConfirmContext";

export default function GiteaPanel({ cardId, links = [], onReload }) {
  const [showLink, setShowLink] = useState(false);
  const [mode, setMode] = useState("existing"); // 'existing' | 'new'

  const [repoInfo, setRepoInfo] = useState(null); // { owner, repo } dari workspace
  const [notConnected, setNotConnected] = useState(false);
  const [issues, setIssues] = useState([]);
  const [issuesLoading, setIssuesLoading] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState("");

  const [newIssueTitle, setNewIssueTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const confirm = useConfirm();

  // Ambil repo yang terhubung ke workspace card ini + daftar issue-nya,
  // begitu form dibuka. Repo-nya sendiri sudah fix (1 workspace = 1 repo),
  // jadi user cuma perlu pilih issue, bukan pilih repo lagi.
  useEffect(() => {
    if (!showLink) return;
    setNotConnected(false);
    const fetchIssues = async () => {
      setIssuesLoading(true);
      try {
        const { data } = await api.get(`/gitea/cards/${cardId}/repo-issues`, {
          params: { state: "open" },
        });
        setRepoInfo({ owner: data.owner, repo: data.repo });
        setIssues(data.issues);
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
        setIssuesLoading(false);
      }
    };
    fetchIssues();
  }, [showLink, cardId]);

  const resetForm = () => {
    setSelectedIssue("");
    setNewIssueTitle("");
    setMode("existing");
  };

  const linkToIssue = async (e) => {
    e.preventDefault();
    const payload = {};

    if (mode === "existing") {
      if (!selectedIssue) {
        toast.error("Pilih issue dulu");
        return;
      }
      payload.issueId = parseInt(selectedIssue, 10);
    } else {
      if (!newIssueTitle.trim()) {
        toast.error("Isi judul issue baru");
        return;
      }
      payload.title = newIssueTitle.trim();
    }

    setLoading(true);
    try {
      const { data } = await api.post(`/gitea/cards/${cardId}/link`, payload);
      toast.success(
        mode === "new"
          ? "Issue baru dibuat & di-link!"
          : "Issue berhasil di-link!",
      );
      if (data?.webhook?.registered) {
        toast.success("Webhook otomatis terpasang di repo Gitea");
      }
      setShowLink(false);
      resetForm();
      onReload?.();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal link issue");
    } finally {
      setLoading(false);
    }
  };

  const syncLink = async () => {
    setSyncing(true);
    try {
      await api.post(`/gitea/cards/${cardId}/sync`);
      toast.success("Sinkronisasi selesai");
      onReload?.();
    } catch {
      toast.error("Gagal sinkronisasi");
    } finally {
      setSyncing(false);
    }
  };

  const unlink = async (linkId) => {
    const ok = await confirm({
      title: "Putuskan tautan issue ini?",
      description:
        "Tautan ke issue Gitea dihapus dari card ini. Issue di Gitea tidak ikut terhapus.",
      confirmLabel: "Putuskan",
    });
    if (!ok) return;
    try {
      await api.delete(`/gitea/cards/${cardId}/link/${linkId}`);
      toast.success("Link diputuskan");
      onReload?.();
    } catch {
      toast.error("Gagal");
    }
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-medium text-slate-700">
          Gitea Links ({links.length})
        </p>
        <div className="flex gap-1">
          {links.length > 0 && (
            <button
              onClick={syncLink}
              disabled={syncing}
              className="btn-ghost p-1.5"
              title="Sinkronkan"
            >
              {syncing ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <RefreshCw size={16} />
              )}
            </button>
          )}
          <button
            onClick={() => {
              setShowLink(!showLink);
              if (showLink) resetForm();
            }}
            className="btn-primary p-1.5 text-xs"
          >
            <Link2 size={16} />
          </button>
        </div>
      </div>

      {showLink && (
        <div className="mb-4 rounded-lg bg-slate-50 p-3">
          {notConnected ? (
            <p className="text-xs text-amber-600">
              Workspace ini belum terhubung ke repo Gitea manapun. Minta
              admin/owner workspace menghubungkannya dulu dari halaman
              Dashboard.
            </p>
          ) : (
            <form onSubmit={linkToIssue}>
              <p className="mb-2 text-xs font-medium text-slate-600">
                Link ke repo{" "}
                {repoInfo ? `${repoInfo.owner}/${repoInfo.repo}` : "..."}
              </p>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <label className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    checked={mode === "existing"}
                    onChange={() => setMode("existing")}
                  />
                  Issue yang sudah ada
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    checked={mode === "new"}
                    onChange={() => setMode("new")}
                  />
                  Buat issue baru
                </label>
              </div>

              {mode === "existing" ? (
                <div className="mt-2">
                  {issuesLoading ? (
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <Loader2 size={16} className="animate-spin" /> Memuat
                      issue...
                    </div>
                  ) : issues.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Tidak ada open issue di repo ini.
                    </p>
                  ) : (
                    <select
                      value={selectedIssue}
                      onChange={(e) => setSelectedIssue(e.target.value)}
                      className="input text-sm"
                    >
                      <option value="">-- Pilih issue --</option>
                      {issues.map((i) => (
                        <option key={i.number} value={i.number}>
                          #{i.number} — {i.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ) : (
                <input
                  placeholder="Judul issue baru"
                  value={newIssueTitle}
                  onChange={(e) => setNewIssueTitle(e.target.value)}
                  className="input mt-2 text-sm"
                />
              )}

              <Button type="submit" loading={loading} className="mt-3 text-xs">
                {mode === "new" ? "Buat & Link Issue" : "Link Issue"}
              </Button>
            </form>
          )}
        </div>
      )}

      {links.length === 0 ? (
        <p className="text-center text-sm text-slate-400">
          Belum ada link. Tautkan card ini ke issue Gitea.
        </p>
      ) : (
        <div className="space-y-2">
          {links.map((link) => (
            <div
              key={link.id}
              className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5"
            >
              <GitBranch size={16} className="shrink-0 text-slate-400" />
              <div className="flex-1 min-w-0">
                <p className="truncate font-mono tabular-nums text-sm font-medium text-slate-700">
                  {link.giteaRepoOwner}/{link.giteaRepoName}#{link.giteaIssueId}
                </p>
                <p className="truncate text-xs text-slate-400">
                  {link.giteaIssueTitle}
                </p>
              </div>
              <Badge color={link.giteaIssueState === "open" ? "green" : "red"}>
                {link.giteaIssueState}
              </Badge>
              <a
                href={`https://gitea.agsatu.net/${link.giteaRepoOwner}/${link.giteaRepoName}/issues/${link.giteaIssueId}`}
                target="_blank"
                rel="noreferrer"
                className="btn-ghost p-1"
              >
                <ExternalLink size={16} />
              </a>
              <button
                onClick={() => unlink(link.id)}
                className="btn-ghost p-1 text-red-500 hover:bg-red-50"
              >
                <AlertCircle size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
