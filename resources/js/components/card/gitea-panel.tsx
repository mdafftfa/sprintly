"use client";

import * as React from "react";
import {
  AlertCircle,
  ExternalLink,
  GitBranch,
  Link2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { GiteaIssue, GiteaLink, GiteaRepo } from "@/types";

type LinkMode = "existing" | "new";

export function GiteaPanel({
  cardId,
  links = [],
  onReload,
}: {
  cardId: string;
  links?: GiteaLink[];
  onReload?: () => void;
}) {
  const [showLink, setShowLink] = React.useState(false);
  const [mode, setMode] = React.useState<LinkMode>("existing");
  const confirm = useConfirm();

  const [repos, setRepos] = React.useState<GiteaRepo[]>([]);
  const [reposLoading, setReposLoading] = React.useState(false);
  const [selectedRepo, setSelectedRepo] = React.useState(""); // "owner/repo"

  const [issues, setIssues] = React.useState<GiteaIssue[]>([]);
  const [issuesLoading, setIssuesLoading] = React.useState(false);
  const [selectedIssue, setSelectedIssue] = React.useState("");

  const [newIssueTitle, setNewIssueTitle] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);

  // Repo diambil menggunakan koneksi organisasi yang dikelola Superadmin.
  React.useEffect(() => {
    if (!showLink) return;
    let active = true;
    const fetchRepos = async () => {
      setReposLoading(true);
      try {
        const { data } = await api.get<{ repos: GiteaRepo[] }>("/gitea/repos", {
          params: { cardId },
        });
        if (active) setRepos(data.repos);
      } catch (err) {
        toast.error(
          apiErrorMessage(
            err,
            "Gagal memuat repo organisasi. Minta Superadmin memeriksa koneksi Gitea.",
          ),
        );
      } finally {
        if (active) setReposLoading(false);
      }
    };
    fetchRepos();
    return () => {
      active = false;
    };
  }, [showLink, cardId]);

  // Ambil daftar issue tiap kali repo yang dipilih berubah
  React.useEffect(() => {
    setSelectedIssue("");
    setIssues([]);
    if (!selectedRepo || mode !== "existing") return;

    const [owner, repo] = selectedRepo.split("/");
    let active = true;
    const fetchIssues = async () => {
      setIssuesLoading(true);
      try {
        const { data } = await api.get<{ issues: GiteaIssue[] }>(
          `/gitea/repos/${owner}/${repo}/issues`,
          { params: { state: "open", cardId } },
        );
        if (active) setIssues(data.issues);
      } catch {
        toast.error("Gagal memuat issue dari repo ini");
      } finally {
        if (active) setIssuesLoading(false);
      }
    };
    fetchIssues();
    return () => {
      active = false;
    };
  }, [selectedRepo, mode, cardId]);

  const resetForm = () => {
    setSelectedRepo("");
    setSelectedIssue("");
    setNewIssueTitle("");
    setMode("existing");
  };

  const linkToIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRepo) {
      toast.error("Pilih repo dulu");
      return;
    }
    const [owner, repo] = selectedRepo.split("/");
    const payload: {
      owner: string;
      repo: string;
      issueId?: number;
      title?: string;
    } = { owner, repo };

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
      const { data } = await api.post<{
        webhook?: { registered?: boolean; error?: string };
      }>(`/gitea/cards/${cardId}/link`, payload);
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
      toast.error(apiErrorMessage(err, "Gagal link issue"));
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

  const unlink = async (linkId: string) => {
    if (
      !(await confirm({
        title: "Putuskan link ini?",
        description:
          "Tautan card ke issue Gitea akan dilepas. Issue di Gitea tidak terpengaruh.",
        confirmLabel: "Putuskan link",
      }))
    )
      return;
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
            <Button
              onClick={syncLink}
              disabled={syncing}
              variant="ghost"
              size="icon"
              className="size-8"
              title="Sinkronkan"
            >
              {syncing ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <RefreshCw size={14} />
              )}
            </Button>
          )}
          <Button
            onClick={() => {
              setShowLink(!showLink);
              if (showLink) resetForm();
            }}
            size="icon"
            className="size-8"
          >
            <Link2 size={14} />
          </Button>
        </div>
      </div>

      {showLink && (
        <form onSubmit={linkToIssue} className="mb-4 rounded-lg bg-slate-50 p-3">
          <p className="mb-2 text-xs font-medium text-slate-600">
            Link ke Gitea
          </p>

          {/* Pilih repo */}
          <Label>Repository</Label>
          {reposLoading ? (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 size={12} className="animate-spin" /> Memuat repo dari
              Gitea...
            </div>
          ) : repos.length === 0 ? (
            <p className="text-xs text-amber-600">
              Belum ada repo Gitea yang terhubung ke workspace ini. Minta
              pemilik atau admin workspace menghubungkan repo terlebih dahulu.
            </p>
          ) : (
            <NativeSelect
              value={selectedRepo}
              onChange={(e) => setSelectedRepo(e.target.value)}
              className="text-sm"
            >
              <option value="">-- Pilih repo --</option>
              {repos.map((r) => (
                <option key={r.fullName} value={r.fullName}>
                  {r.fullName}
                  {r.private ? " (private)" : ""}
                </option>
              ))}
            </NativeSelect>
          )}

          {selectedRepo && (
            <>
              {/* Toggle mode: issue yang sudah ada vs buat baru */}
              <RadioGroup
                value={mode}
                onValueChange={(value) => setMode(value as LinkMode)}
                className="mt-3 flex gap-4 text-xs"
              >
                <div className="flex items-center gap-1.5">
                  <RadioGroupItem
                    value="existing"
                    id="gitea-mode-existing"
                  />
                  <Label
                    htmlFor="gitea-mode-existing"
                    className="text-xs font-normal"
                  >
                    Issue yang sudah ada
                  </Label>
                </div>
                <div className="flex items-center gap-1.5">
                  <RadioGroupItem value="new" id="gitea-mode-new" />
                  <Label
                    htmlFor="gitea-mode-new"
                    className="text-xs font-normal"
                  >
                    Buat issue baru
                  </Label>
                </div>
              </RadioGroup>

              {mode === "existing" ? (
                <div className="mt-2">
                  <Label>Issue</Label>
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
                    <NativeSelect
                      value={selectedIssue}
                      onChange={(e) => setSelectedIssue(e.target.value)}
                      className="text-sm"
                    >
                      <option value="">-- Pilih issue --</option>
                      {issues.map((i) => (
                        <option key={i.number} value={i.number}>
                          #{i.number} — {i.title}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </div>
              ) : (
                <Input
                  placeholder="Judul issue baru"
                  value={newIssueTitle}
                  onChange={(e) => setNewIssueTitle(e.target.value)}
                  className="mt-2"
                />
              )}
            </>
          )}

          <Button
            type="submit"
            size="sm"
            loading={loading}
            className="mt-3"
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
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-700">
                  {link.giteaRepoOwner}/{link.giteaRepoName}#{link.giteaIssueId}
                </p>
                <p className="truncate text-xs text-slate-400">
                  {link.giteaIssueTitle}
                </p>
              </div>
              <Badge
                color={link.giteaIssueState === "open" ? "green" : "red"}
              >
                {link.giteaIssueState}
              </Badge>
              <Button asChild variant="ghost" size="icon" className="size-6 text-slate-600 [&_svg]:size-3">
                <a
                  href={`https://gitea.agsatu.net/${link.giteaRepoOwner}/${link.giteaRepoName}/issues/${link.giteaIssueId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink size={12} />
                </a>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => unlink(link.id)}
                className="size-6 text-red-500 hover:bg-red-50 hover:text-red-600 [&_svg]:size-3"
              >
                <AlertCircle size={12} />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
