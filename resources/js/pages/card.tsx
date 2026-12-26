"use client";

import * as React from "react";
import { Link, usePage } from "@inertiajs/react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { getWorkspacePath } from "@/lib/dashboard-path";
import { useAuth } from "@/contexts/auth-context";
import { CardModal } from "@/components/card/card-modal";
import { CardStatusActions } from "@/components/card/status-actions";
import { PageContainer } from "@/components/layout/page-container";
import { BackLink } from "@/components/layout/back-link";
import { Spinner } from "@/components/ui/spinner";
import type { Board, Card } from "@/types";

export default function CardPage() {
  const { cardId } = usePage<{ cardId: string }>().props;
  const { user } = useAuth();

  const [card, setCard] = React.useState<Card | null>(null);
  const [board, setBoard] = React.useState<Board | null>(null);
  const [canManage, setCanManage] = React.useState(false);
  const [canDelete, setCanDelete] = React.useState(false);
  const [canManageAssignees, setCanManageAssignees] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      const { data } = await api.get<{
        card: Card;
        canManage?: boolean;
        canDelete?: boolean;
        canManageAssignees?: boolean;
      }>(`/cards/${cardId}`);
      setCard(data.card);
      setCanManage(Boolean(data.canManage));
      setCanDelete(Boolean(data.canDelete));
      setCanManageAssignees(Boolean(data.canManageAssignees));

      const boardId = data.card.status?.boardId;
      if (boardId) {
        const boardResponse = await api.get<{ board: Board }>(
          `/boards/${boardId}`,
        );
        setBoard(boardResponse.data.board);
      }
    } catch (err) {
      setError(apiErrorMessage(err, "Gagal memuat tugas"));
      toast.error(apiErrorMessage(err, "Gagal memuat tugas"));
    } finally {
      setLoading(false);
    }
  }, [cardId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Spinner size="lg" className="h-64" />;

  if (error || !card) {
    return (
      <PageContainer className="py-10">
        <p className="text-sm text-slate-500">
          {error ?? "Tugas tidak ditemukan."}{" "}
          <Link
            href={getWorkspacePath(user?.role?.name)}
            className="font-medium text-brand-700 hover:underline"
          >
            Kembali ke workspace
          </Link>
        </p>
      </PageContainer>
    );
  }

  const boardId = card.status?.boardId;
  const backHref = boardId ? `/board/${boardId}` : getWorkspacePath(user?.role?.name);

  return (
    <PageContainer className="py-8 sm:py-10">
      <BackLink href={backHref}>{board?.title ?? "Kembali ke board"}</BackLink>

      <CardModal
        card={card}
        board={board}
        variant="page"
        canManage={canManage}
        canDelete={canDelete}
        canManageAssignees={canManageAssignees}
        onClose={() => undefined}
        onUpdated={load}
      />

      <section className="mt-4 rounded-2xl border border-border bg-card px-5 py-3 shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)]">
        <CardStatusActions
          card={card}
          board={board}
          onUpdated={load}
          className="mt-0"
        />
      </section>
    </PageContainer>
  );
}
