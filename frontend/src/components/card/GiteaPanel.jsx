// src/components/card/GiteaPanel.jsx
import { useState } from "react";
import {
  Link2,
  RefreshCw,
  ExternalLink,
  GitBranch,
  GitCommit,
  AlertCircle,
  Loader2,
} from "lucide-react";
import api from "../../services/api";
import Button from "../ui/Button";
import Badge from "../ui/Badge";
import toast from "react-hot-toast";

export default function GiteaPanel({ cardId, links = [], onReload }) {
  const [showLink, setShowLink] = useState(false);
  const [owner, setOwner] = useState("");
  const [repo, setRepo] = useState("");
  const [issueId, setIssueId] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const linkToIssue = async (e) => {
    e.preventDefault();
    if (!owner || !repo || !issueId) {
      toast.error("Lengkapi semua field");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post(`/gitea/cards/${cardId}/link`, {
        owner,
        repo,
        issueId: parseInt(issueId),
      });
      toast.success("Issue berhasil di-link!");
      if (data?.webhook?.registered) {
        toast.success("Webhook otomatis terpasang di repo Gitea");
      } else if (data?.webhook?.error) {
        toast(
          "Link berhasil, tapi webhook gagal didaftarkan otomatis (cek izin PAT)",
          { icon: "⚠️" },
        );
      }
      setShowLink(false);
      setOwner("");
      setRepo("");
      setIssueId("");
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
            onClick={() => setShowLink(!showLink)}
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
            Link ke Issue Gitea
          </p>
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="owner (contoh: timdev)"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className="input col-span-1"
            />
            <input
              placeholder="repo"
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              className="input col-span-1"
            />
          </div>
          <input
            placeholder="Issue number"
            type="number"
            value={issueId}
            onChange={(e) => setIssueId(e.target.value)}
            className="input mt-2"
          />
          <Button type="submit" loading={loading} className="mt-2 text-xs">
            Link Issue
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
                href={`${import.meta.env.VITE_API_URL?.replace("/api", "")?.replace("5000", "3000") || "https://gitea.agsatu.net"}/${link.giteaRepoOwner}/${link.giteaRepoName}/issues/${link.giteaIssueId}`}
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
