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

export default function GiteaPanel({ cardId, links = [], onReload }) {
  const [showLink, setShowLink] = useState(false);
  const [mode, setMode] = useState("existing"); // 'existing' | 'new'

  const [repos, setRepos] = useState([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [selectedRepo, setSelectedRepo] = useState(""); // format "owner/repo"

  const [issues, setIssues] = useState([]);
  const [issuesLoading, setIssuesLoading] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState("");

  const [newIssueTitle, setNewIssueTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Ambil daftar repo begitu form dibuka (butuh PAT Gitea sudah terhubung di Settings)
  useEffect(() => {
    if (!showLink) return;
    const fetchRepos = async () => {
      setReposLoading(true);
      try {
        const { data } = await api.get("/gitea/repos");
        setRepos(data.repos);
      } catch (err) {
        toast.error(
          err.response?.data?.error ||
            "Gagal memuat daftar repo. Cek koneksi Gitea di Settings.",
        );
      } finally {
        setReposLoading(false);
      }
    };
    fetchRepos();
  }, [showLink]);

  // Ambil daftar issue tiap kali repo yang dipilih berubah
  useEffect(() => {
    setSelectedIssue("");
    setIssues([]);
    if (!selectedRepo || mode !== "existing") return;

    const [owner, repo] = selectedRepo.split("/");
    const fetchIssues = async () => {
      setIssuesLoading(true);
      try {
        const { data } = await api.get(`/gitea/repos/${owner}/${repo}/issues`, {
          params: { state: "open" },
        });
        setIssues(data.issues);
      } catch {
        toast.error("Gagal memuat issue dari repo ini");
      } finally {
        setIssuesLoading(false);
      }
    };
    fetchIssues();
  }, [selectedRepo, mode]);

  const resetForm = () => {
    setSelectedRepo("");
    setSelectedIssue("");
    setNewIssueTitle("");
    setMode("existing");
  };

  const linkToIssue = async (e) => {
    e.preventDefault();
    if (!selectedRepo) {
      toast.error("Pilih repo dulu");
      return;
    }
    const [owner, repo] = selectedRepo.split("/");
    const payload = { owner, repo };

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
      } else if (data?.webhook?.error) {
        toast(
          "Link berhasil, tapi webhook gagal didaftarkan otomatis (cek izin PAT)",
          { icon: "⚠️" },
        );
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
    if (!confirm("Putuskan link ini?")) return;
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
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <RefreshCw size={14} />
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
            <Link2 size={14} />
          </button>
        </div>
      </div>

      {showLink && (
        <form
          onSubmit={linkToIssue}
          className="mb-4 rounded-lg bg-slate-50 p-3"
        >
          <p className="mb-2 text-xs font-medium text-slate-600">
            Link ke Gitea
          </p>

          {/* Pilih repo */}
          <label className="label">Repository</label>
          {reposLoading ? (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 size={12} className="animate-spin" /> Memuat repo dari
              Gitea...
            </div>
          ) : repos.length === 0 ? (
            <p className="text-xs text-amber-600">
              Tidak ada repo ditemukan. Pastikan akun Gitea sudah terhubung di
              Settings.
            </p>
          ) : (
            <select
              value={selectedRepo}
              onChange={(e) => setSelectedRepo(e.target.value)}
              className="input text-sm"
            >
              <option value="">-- Pilih repo --</option>
              {repos.map((r) => (
                <option key={r.fullName} value={r.fullName}>
                  {r.fullName}
                  {r.private ? " (private)" : ""}
                </option>
              ))}
            </select>
          )}

          {selectedRepo && (
            <>
              {/* Toggle mode: issue yang sudah ada vs buat baru */}
              <div className="mt-3 flex gap-4 text-xs">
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
                  <label className="label">Issue</label>
                  {issuesLoading ? (
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <Loader2 size={12} className="animate-spin" /> Memuat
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
            </>
          )}

          <Button
            type="submit"
            loading={loading}
            className="mt-3 text-xs"
            disabled={!selectedRepo}
          >
            {mode === "new" ? "Buat & Link Issue" : "Link Issue"}
          </Button>
          <p className="mt-2 text-[11px] text-slate-400">
            Saat pertama kali link ke repo ini, webhook Gitea akan otomatis
            didaftarkan (butuh PAT dengan akses admin ke repo).
          </p>
        </form>
      )}

      {links.length === 0 ? (
        <p className="text-center text-sm text-slate-400">
          Belum ada link. Klik tombol link untuk menghubungkan ke issue Gitea.
        </p>
      ) : (
        <div className="space-y-2">
          {links.map((link) => (
            <div
              key={link.id}
              className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5"
            >
              <GitBranch size={14} className="text-slate-400" />
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-medium text-slate-700">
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
                <ExternalLink size={12} />
              </a>
              <button
                onClick={() => unlink(link.id)}
                className="btn-ghost p-1 text-red-500 hover:bg-red-50"
              >
                <AlertCircle size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
