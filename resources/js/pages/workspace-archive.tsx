"use client";

import * as React from "react";
import { Link, usePage } from "@inertiajs/react";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { ArchiveModal } from "@/components/dashboard/archive-modal";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { Spinner } from "@/components/ui/spinner";
import type { Workspace } from "@/types";

export default function WorkspaceArchivePage() {
  const { workspaceId } = usePage<{ workspaceId: string }>().props;
  const [workspace, setWorkspace] = React.useState<Workspace | null>(null);
  const [loading, setLoading] = React.useState(true);

  const loadWorkspace = React.useCallback(async () => {
    try {
      const { data } = await api.get<{ workspaces: Workspace[] }>(
        "/workspaces",
      );
      setWorkspace(
        data.workspaces.find((item) => item.id === workspaceId) ?? null,
      );
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal memuat workspace"));
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  React.useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  if (loading) return <Spinner size="lg" className="h-64" />;

  if (!workspace) {
    return (
      <PageContainer className="py-10">
        <p className="text-sm text-slate-500">
          Workspace tidak ditemukan.{" "}
          <Link href="/admin/workspace" className="font-medium text-brand-700 hover:underline">
            Kembali ke workspace
          </Link>
        </p>
      </PageContainer>
    );
  }

  const canManage = workspace.role === "owner" || workspace.role === "admin";

  return (
    <PageContainer className="py-8 sm:py-10">
      <Link
        href="/admin/workspace"
        className="mb-4 inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-xs text-slate-500 transition-colors hover:bg-secondary hover:text-slate-800"
      >
        <ChevronLeft size={14} /> Workspace
      </Link>

      <PageHeader
        title="Archives"
        description={`Board dan card yang dihapus dari ${workspace.name}.`}
      />

      <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)]">
        <ArchiveModal
          open
          workspace={workspace}
          canManage={canManage}
          onClose={() => undefined}
          onChanged={loadWorkspace}
          variant="page"
        />
      </div>
    </PageContainer>
  );
}
