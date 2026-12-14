"use client";

import * as React from "react";
import { Check, GitBranch, Link2, Search } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { joinCounts } from "@/lib/join-counts";
import { useDebounce } from "@/hooks/use-debounce";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import type { GiteaRepo, Workspace } from "@/types";

interface Impact {
  linkedIssues: number;
  linkedChecklistItems: number;
  workspacesWithRepo: number;
}

export function GiteaRepoModal({
  open,
  workspace,
  onClose,
  onChanged,
}: {
  open: boolean;
  workspace: Workspace | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [repos, setRepos] = React.useState<GiteaRepo[]>([]);
  const [organization, setOrganization] = React.useState<string | null>(null);
  const [repoQuery, setRepoQuery] = React.useState("");
  const debouncedQuery = useDebounce(repoQuery, 300);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedRepo, setSelectedRepo] = React.useState("");
  const [connecting, setConnecting] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);
  const confirm = useConfirm();

  const canManage =
    workspace?.role === "owner" || workspace?.role === "admin";
  const connectedRepo = workspace?.giteaRepoOwner
    ? `${workspace.giteaRepoOwner}/${workspace.giteaRepoName || ""}`
    : null;

  React.useEffect(() => {
    if (!open) return;
    setSelectedRepo(connectedRepo || "");
    setRepoQuery("");
    setError(null);
  }, [open, connectedRepo]);

  // Muat daftar repo hanya kalau workspace belum terhubung dan user boleh manage.
  React.useEffect(() => {
    if (!open || !workspace || !canManage || connectedRepo) return;

    let active = true;
    setLoading(true);
    setError(null);
    api
      .get<{
        connected: boolean;
        organization: string | null;
        repos: GiteaRepo[];
      }>("/gitea/repos", { params: { workspaceId: workspace.id } })
      .then(({ data }) => {
        if (active) {
          setOrganization(data.organization);
          setRepos(data.repos || []);
          if (!data.connected) {
            setError(
              "Superadmin belum menghubungkan akun Gitea organisasi. Hubungi Superadmin untuk menyiapkannya.",
            );
          }
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            apiErrorMessage(
              err,
              "Gagal memuat repo organisasi. Minta Superadmin memeriksa koneksi Gitea.",
            ),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, workspace, canManage, connectedRepo]);

  const shownRepos = React.useMemo(() => {
    const term = debouncedQuery.trim().toLowerCase();
    if (!term) return repos;
    return repos.filter((repo) =>
      [repo.fullName, repo.description].some((value) =>
        (value || "").toLowerCase().includes(term),
      ),
    );
  }, [repos, debouncedQuery]);

  const connectRepo = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!workspace || !selectedRepo) return;
    const [owner, repo] = selectedRepo.split("/");
    setConnecting(true);
    try {
      const { data } = await api.patch<{ webhook?: { registered?: boolean } }>(
        `/workspaces/${workspace.id}/gitea-repo`,
        { owner, repo },
      );
      toast.success(`Workspace terhubung ke ${owner}/${repo}!`);
      if (data.webhook?.registered) {
        toast.success("Webhook otomatis terpasang di repo tersebut");
      }
      onChanged();
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal menghubungkan repo"));
    } finally {
      setConnecting(false);
    }
  };

  const disconnectRepo = async () => {
    if (!workspace) return;

    // Berapa banyak yang bergantung pada repo ini?
    let impact: Impact | null = null;
    try {
      const { data } = await api.get<{ impact: Impact }>(
        `/workspaces/${workspace.id}/impact`,
      );
      impact = data.impact;
    } catch {
      // pakai peringatan umum
    }

    const links = impact
      ? joinCounts([
          ["tautan issue di card", impact.linkedIssues],
          ["item checklist kolom", impact.linkedChecklistItems],
        ])
      : null;

    if (
      !(await confirm({
        title: "Putuskan koneksi repo Gitea?",
        description: links
          ? `Masih ada ${links} di workspace ini. Tautannya tidak dihapus dan issue di Gitea tidak terpengaruh, tapi fitur Gitea berhenti sampai repo dihubungkan lagi.`
          : "Fitur Gitea berhenti sampai repo dihubungkan lagi. Card yang sudah tertaut tidak terpengaruh.",
        confirmLabel: "Putuskan koneksi",
      }))
    )
      return;

    setDisconnecting(true);
    try {
      await api.delete(`/workspaces/${workspace.id}/gitea-repo`);
      toast.success("Repo Gitea diputuskan dari workspace");
      onChanged();
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal memutuskan repo"));
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Repo Gitea — ${workspace?.name || ""}`}
      size="sm"
    >
      {connectedRepo ? (
        <div>
          <div className="mb-4 flex items-center gap-3 rounded-lg border border-slate-200 p-3">
            <GitBranch size={16} className="shrink-0 text-slate-400" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium break-all text-slate-700">
                {connectedRepo}
              </p>
              <p className="text-xs text-slate-400">
                Semua card di workspace ini link ke issue di repo ini.
              </p>
            </div>
          </div>
          {canManage && (
            <Button
              variant="destructive"
              onClick={disconnectRepo}
              loading={disconnecting}
              className="w-full"
            >
              Putuskan Koneksi
            </Button>
          )}
        </div>
      ) : !canManage ? (
        <p className="py-6 text-center text-sm text-slate-400">
          Workspace ini belum terhubung ke repo Gitea manapun. Minta
          admin/owner workspace untuk menghubungkannya.
        </p>
      ) : (
        <form onSubmit={connectRepo}>
          {loading ? (
            <Spinner size="sm" className="py-6" />
          ) : error ? (
            <p className="py-3 text-sm text-amber-600">{error}</p>
          ) : organization === null ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-4 text-sm leading-6 text-amber-900">
              Superadmin belum memilih organisasi Gitea. Simpan organisasi di
              Dashboard Superadmin agar repo organisasi muncul di sini.
            </p>
          ) : (
            <>
              <p className="mb-3 text-sm text-slate-500">
                Menampilkan repo organisasi {organization}. Akun Gitea kamu
                harus memiliki akses ke repo yang dipilih. Satu workspace
                terhubung ke satu repo; gunakan workspace terpisah untuk repo
                lainnya.
              </p>

              <div className="relative mb-3">
                <Search
                  size={15}
                  className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
                />
                <Input
                  value={repoQuery}
                  onChange={(e) => setRepoQuery(e.target.value)}
                  placeholder="Cari nama, owner, atau deskripsi repo..."
                  className="pl-8"
                  autoComplete="off"
                />
              </div>

              <div className="max-h-60 overflow-y-auto rounded-lg border border-slate-200">
                {shownRepos.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-slate-400">
                    Tidak ada repo organisasi yang dapat diakses akun Gitea ini.
                  </p>
                ) : (
                  shownRepos.map((repo) => {
                    const isSelected = selectedRepo === repo.fullName;
                    return (
                      <button
                        type="button"
                        key={repo.fullName}
                        onClick={() => setSelectedRepo(repo.fullName)}
                        className={`flex min-h-10 w-full items-start gap-2 border-b border-slate-100 px-3 py-2 text-left transition last:border-b-0 ${
                          isSelected ? "bg-brand-50" : "hover:bg-slate-50"
                        }`}
                      >
                        <GitBranch
                          size={14}
                          className="mt-0.5 shrink-0 text-slate-400"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-sm font-medium text-slate-800">
                              {repo.fullName}
                            </span>
                            {repo.private && <Badge color="slate">private</Badge>}
                          </span>
                          {repo.description && (
                            <span className="mt-0.5 block truncate text-xs text-slate-400">
                              {repo.description}
                            </span>
                          )}
                        </span>
                        {isSelected && (
                          <Check
                            size={16}
                            className="mt-0.5 shrink-0 text-brand-600"
                          />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}

          <Button
            type="submit"
            loading={connecting}
            disabled={!organization || !selectedRepo}
            className="mt-4 w-full"
          >
            <Link2 size={16} /> Hubungkan Repo
          </Button>
        </form>
      )}
    </Modal>
  );
}
