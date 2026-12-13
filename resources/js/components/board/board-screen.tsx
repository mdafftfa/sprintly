"use client";

import * as React from "react";
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Link } from "@inertiajs/react";
import {
  ChevronLeft,
  Download,
  HelpCircle,
  History,
  Plus,
  Search,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";

import api from "@/lib/api";
import { DUE_FILTER_OPTIONS, matchesDueFilter, type DueFilter } from "@/lib/due-date";
import { useDebounce } from "@/hooks/use-debounce";
import { AddCardModal } from "@/components/board/add-card-modal";
import { AddStatusModal } from "@/components/board/add-status-modal";
import { BoardGuideModal } from "@/components/board/board-guide-modal";
import { BoardView } from "@/components/board/board-view";
import { CommitHistoryPanel } from "@/components/board/commit-history-panel";
import { GiteaActivityFeed } from "@/components/board/gitea-activity-feed";
import { ImportIssuesModal } from "@/components/board/import-issues-modal";
import { LabelManagerModal } from "@/components/board/label-manager-modal";
import { CardModal } from "@/components/card/card-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import type { Board, BoardStatus, Card, Priority, User } from "@/types";

export function BoardScreen({ boardId }: { boardId: string }) {
  const [board, setBoard] = React.useState<Board | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [activeCard, setActiveCard] = React.useState<Card | null>(null);
  const [selectedCard, setSelectedCard] = React.useState<Card | null>(null);

  // --- Search & filter ---
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [priorityFilter, setPriorityFilter] = React.useState("");
  const [labelFilter, setLabelFilter] = React.useState("");
  const [assigneeFilter, setAssigneeFilter] = React.useState("");
  const [dueFilter, setDueFilter] = React.useState<DueFilter>("");

  // --- Tools ---
  const [showImportModal, setShowImportModal] = React.useState(false);
  const [showGuide, setShowGuide] = React.useState(false);
  const [showLabelManager, setShowLabelManager] = React.useState(false);
  const [showCommitHistory, setShowCommitHistory] = React.useState(false);
  const [showAddCard, setShowAddCard] = React.useState(false);
  const [showAddStatus, setShowAddStatus] = React.useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const fetchBoard = React.useCallback(async () => {
    try {
      const { data } = await api.get<{ board: Board }>(`/boards/${boardId}`);
      setBoard(data.board);
      // Label yang sedang difilter bisa saja sudah dihapus lewat modal Kelola
      // label — reset supaya board tidak tampil kosong.
      setLabelFilter((prev) =>
        prev && !data.board.labels?.some((label) => label.id === prev)
          ? ""
          : prev,
      );
    } catch {
      toast.error("Gagal memuat board");
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  React.useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  // Kumpulan assignee unik yang muncul di board ini — buat opsi dropdown filter
  const assigneeOptions = React.useMemo(() => {
    if (!board) return [] as User[];
    const map = new Map<string, User>();
    board.statuses.forEach((status) => {
      status.cards.forEach((card) => {
        card.assignees?.forEach((a) => {
          if (a.user) map.set(a.userId, a.user);
        });
      });
    });
    return Array.from(map.values());
  }, [board]);

  const isFilterActive = !!(
    debouncedSearch.trim() ||
    priorityFilter ||
    labelFilter ||
    assigneeFilter ||
    dueFilter
  );

  // Set berisi id card yang cocok filter. null = tidak ada filter aktif
  // (artinya "tampilkan semua", biar Column tidak perlu ngecek Set kosong).
  const visibleCardIds = React.useMemo(() => {
    if (!board || !isFilterActive) return null;
    const term = debouncedSearch.trim().toLowerCase();
    const ids = new Set<string>();
    board.statuses.forEach((status) => {
      status.cards.forEach((card) => {
        const matchTitle = !term || card.title.toLowerCase().includes(term);
        const matchPriority =
          !priorityFilter || card.priority === priorityFilter;
        const matchLabel =
          !labelFilter || card.labels?.some((cl) => cl.labelId === labelFilter);
        const matchAssignee =
          !assigneeFilter ||
          card.assignees?.some((a) => a.userId === assigneeFilter);
        const matchDue = matchesDueFilter(card.dueDate, dueFilter, {
          isDone: card.isDone,
        });
        if (matchTitle && matchPriority && matchLabel && matchAssignee && matchDue) {
          ids.add(card.id);
        }
      });
    });
    return ids;
  }, [
    board,
    debouncedSearch,
    priorityFilter,
    labelFilter,
    assigneeFilter,
    dueFilter,
    isFilterActive,
  ]);

  const resetFilters = () => {
    setSearch("");
    setPriorityFilter("");
    setLabelFilter("");
    setAssigneeFilter("");
    setDueFilter("");
  };

  const handleDragStart = (event: DragStartEvent) => {
    const activeIdValue = String(event.active.id);
    for (const status of board?.statuses ?? []) {
      const card = status.cards.find((c) => c.id === activeIdValue);
      if (card) {
        setActiveCard(card);
        break;
      }
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCard(null);

    if (!board || !over) return;

    const activeCardId = String(active.id);
    const overId = String(over.id);
    let sourceStatusId: string | undefined;
    let targetStatusId: string | undefined;
    let targetIndex = 0;

    if (over.data.current?.type === "status") {
      targetStatusId = overId;
      targetIndex = 0;
    } else {
      for (const status of board.statuses) {
        if (status.cards.find((c) => c.id === overId)) {
          targetStatusId = status.id;
          targetIndex = status.cards.findIndex((c) => c.id === overId);
          break;
        }
      }
    }

    for (const status of board.statuses) {
      if (status.cards.find((c) => c.id === activeCardId)) {
        sourceStatusId = status.id;
        break;
      }
    }

    if (!sourceStatusId || !targetStatusId) return;

    // Optimistic update
    setBoard((prev) => {
      if (!prev) return prev;
      const newStatuses: BoardStatus[] = prev.statuses.map((l) => ({
        ...l,
        cards: [...l.cards],
      }));
      const srcStatus = newStatuses.find((l) => l.id === sourceStatusId);
      const tgtStatus = newStatuses.find((l) => l.id === targetStatusId);
      if (!srcStatus || !tgtStatus) return prev;

      const cardIdx = srcStatus.cards.findIndex((c) => c.id === activeCardId);
      if (cardIdx < 0) return prev;
      const [movedCard] = srcStatus.cards.splice(cardIdx, 1);

      if (sourceStatusId === targetStatusId) {
        const insertIndex =
          over.data.current?.type === "status"
            ? tgtStatus.cards.length
            : targetIndex;
        tgtStatus.cards.splice(insertIndex, 0, movedCard);
      } else {
        tgtStatus.cards.splice(targetIndex, 0, movedCard);
      }

      return { ...prev, statuses: newStatuses };
    });

    try {
      await api.patch(`/cards/${activeCardId}`, {
        statusId: targetStatusId,
        position: targetIndex,
      });
    } catch {
      toast.error("Gagal memindahkan card");
      fetchBoard();
    }
  };

  const refreshCard = async () => {
    if (selectedCard) {
      try {
        const { data } = await api.get<{ card: Card }>(
          `/cards/${selectedCard.id}`,
        );
        setSelectedCard((current) => (current ? data.card : current));
      } catch {
        // diamkan — board tetap di-refresh di bawah
      }
    }
    fetchBoard();
  };

  const handleStatusAdded = (status: BoardStatus) => {
    setBoard((prev) =>
      prev
        ? { ...prev, statuses: [...prev.statuses, { ...status, cards: [] }] }
        : prev,
    );
  };

  const handleStatusUpdated = (statusId: string, patch: Partial<BoardStatus>) => {
    setBoard((prev) =>
      prev
        ? {
            ...prev,
            statuses: prev.statuses.map((status) =>
              status.id === statusId ? { ...status, ...patch } : status,
            ),
          }
        : prev,
    );
  };

  const handleStatusDeleted = (statusId: string) => {
    setBoard((prev) =>
      prev
        ? { ...prev, statuses: prev.statuses.filter((status) => status.id !== statusId) }
        : prev,
    );
  };

  // Toggle selesai per card: optimistic update dulu, rollback kalau gagal.
  const handleCardToggledDone = async (card: Card, nextDone: boolean) => {
    const applyDone = (done: boolean) => {
      setBoard((prev) =>
        prev
          ? {
              ...prev,
              statuses: prev.statuses.map((status) => ({
                ...status,
                cards: status.cards.map((existing) =>
                  existing.id === card.id
                    ? {
                        ...existing,
                        isDone: done,
                        completedAt: done ? new Date().toISOString() : null,
                      }
                    : existing,
                ),
              })),
            }
          : prev,
      );
    };

    applyDone(nextDone);
    try {
      await api.patch(`/cards/${card.id}`, { isDone: nextDone });
    } catch {
      applyDone(!nextDone);
      toast.error("Gagal mengubah status card");
    }
  };

  const handleCardAdded = (card: Card) => {
    setBoard((prev) =>
      prev
        ? {
            ...prev,
            statuses: prev.statuses.map((status) =>
              status.id === card.statusId
                ? { ...status, cards: [...status.cards, card] }
                : status,
            ),
          }
        : prev,
    );
  };

  const handleIssuesImported = () => {
    // Card hasil import butuh data relasi lengkap, jadi refetch board.
    fetchBoard();
  };

  if (loading) return <Spinner size="lg" className="h-64" />;
  if (!board)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-slate-500">
        Board tidak ditemukan.
        <Link href="/dashboard" className="font-medium text-brand-700 hover:underline">
          Kembali ke dashboard
        </Link>
      </div>
    );

  return (
    <div className="flex h-full flex-col bg-paper">
      <div className="border-b border-border bg-card">
        <div className="page-shell flex items-center gap-1 py-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-0.5 rounded-md px-1.5 py-1 font-mono text-[12px] text-slate-500 transition-colors hover:bg-secondary hover:text-slate-800"
          >
            <ChevronLeft size={14} /> Dashboard
          </Link>
          <span className="mx-1.5 text-slate-300">/</span>
          <span
            className="size-2 rounded-full"
            style={{ backgroundColor: board.color }}
            aria-hidden="true"
          />
          <h1 className="ml-2 truncate font-display text-lg leading-tight font-semibold tracking-[-0.01em] text-slate-900 sm:text-xl">
            {board.title}
          </h1>
        </div>
      </div>

      <GiteaActivityFeed boardId={board.id} />

      {/* Toolbar: filter di kiri, aksi di kanan. Di layar kecil (Android/tablet)
          toolbar jadi satu baris yang bisa digeser horizontal agar tidak
          memakan tinggi layar; di desktop (xl) kembali wrap normal. */}
      <div className="border-b border-border bg-card">
        <div className="flex items-center gap-2 overflow-x-auto overscroll-x-contain px-5 py-2.5 scrollbar-none [&::-webkit-scrollbar]:hidden sm:px-7 lg:px-9 xl:flex-wrap xl:overflow-visible">
          <div className="flex shrink-0 items-center gap-2 xl:flex-wrap">
            <div className="relative shrink-0">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul card..."
                className="h-9 w-56 pl-8"
              />
            </div>

            <span
              className="hidden h-5 w-px shrink-0 bg-border sm:block"
              aria-hidden="true"
            />

            <NativeSelect
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter prioritas"
              className="w-32 text-sm"
            >
              <option value="">Semua Priority</option>
              {(["low", "normal", "high", "urgent"] as Priority[]).map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </option>
              ))}
            </NativeSelect>

            <NativeSelect
              value={dueFilter}
              onChange={(e) => setDueFilter(e.target.value as DueFilter)}
              aria-label="Filter tenggat"
              className="w-36 text-sm"
            >
              <option value="">Semua Tenggat</option>
              {DUE_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>

            {board.labels?.length > 0 && (
              <NativeSelect
                value={labelFilter}
                onChange={(e) => setLabelFilter(e.target.value)}
                aria-label="Filter label"
                className="w-32 text-sm"
              >
                <option value="">Semua Label</option>
                {board.labels.map((label) => (
                  <option key={label.id} value={label.id}>
                    {label.name}
                  </option>
                ))}
              </NativeSelect>
            )}

            {assigneeOptions.length > 0 && (
              <NativeSelect
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
                aria-label="Filter assignee"
                className="w-36 text-sm"
              >
                <option value="">Semua Assignee</option>
                {assigneeOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </NativeSelect>
            )}

            {isFilterActive && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={resetFilters}
                  title="Bersihkan semua filter"
                  className="h-9 gap-1 px-2.5 text-xs text-slate-500 hover:text-slate-800"
                >
                  <X size={12} /> Reset
                </Button>
                <span
                  className="inline-flex h-7 items-center rounded-full bg-secondary px-2.5 text-[11px] font-medium text-slate-500"
                  title="Drag dinonaktifkan selama filter aktif"
                >
                  {visibleCardIds?.size ?? 0} cocok
                </span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 xl:ml-auto xl:flex-wrap">
            <Button
              type="button"
              onClick={() => setShowAddCard(true)}
              disabled={board.statuses.length === 0}
              title="Tambah card baru"
              className="h-9 gap-1.5 px-3.5"
            >
              <Plus size={16} /> Tambah card
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddStatus(true)}
              title="Tambah status/kolom baru"
              className="h-9 gap-1.5 px-3.5"
            >
              <Plus size={16} /> Tambah status
            </Button>

            <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowLabelManager(true)}
              title="Kelola label board"
              aria-label="Kelola label board"
              className="size-9 text-slate-500 hover:text-slate-900"
            >
              <Tag size={16} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowGuide(true)}
              title="Cara kerja board & integrasi Gitea"
              aria-label="Cara kerja board & integrasi Gitea"
              className="size-9 text-slate-500 hover:text-slate-900"
            >
              <HelpCircle size={16} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowCommitHistory((open) => !open)}
              aria-expanded={showCommitHistory}
              title="Riwayat commit dari Gitea"
              aria-label="Riwayat commit dari Gitea"
              className={`size-9 hover:text-slate-900 ${
                showCommitHistory
                  ? "bg-secondary text-slate-900"
                  : "text-slate-500"
              }`}
            >
              <History size={16} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowImportModal(true)}
              title="Import dari Gitea"
              aria-label="Import dari Gitea"
              className="size-9 text-slate-500 hover:text-slate-900"
            >
              <Download size={16} />
            </Button>
          </div>
        </div>
      </div>

      {showCommitHistory && (
        <CommitHistoryPanel
          boardId={board.id}
          onClose={() => setShowCommitHistory(false)}
        />
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="kanban-scroll flex-1 overflow-x-auto px-5 py-5 sm:px-7 lg:px-9">
          <div className="w-full">
            <BoardView
              board={board}
              onCardClick={setSelectedCard}
              onCardToggledDone={handleCardToggledDone}
              onStatusUpdated={handleStatusUpdated}
              onStatusDeleted={handleStatusDeleted}
              visibleCardIds={visibleCardIds}
              dragDisabled={isFilterActive}
            />
          </div>
        </div>
        <DragOverlay>
          {activeCard ? (
            <div className="rotate-2 rounded-lg border border-brand-300 bg-white p-3 shadow-xl">
              <p className="text-sm font-medium text-slate-800">
                {activeCard.title}
              </p>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <CardModal
        card={selectedCard}
        board={board}
        onClose={() => setSelectedCard(null)}
        onUpdated={refreshCard}
      />

      <AddCardModal
        open={showAddCard}
        onClose={() => setShowAddCard(false)}
        statuses={board.statuses}
        onCardAdded={handleCardAdded}
      />

      <AddStatusModal
        open={showAddStatus}
        onClose={() => setShowAddStatus(false)}
        boardId={board.id}
        onStatusAdded={handleStatusAdded}
      />

      <ImportIssuesModal
        open={showImportModal}
        boardId={board.id}
        statuses={board.statuses}
        onClose={() => setShowImportModal(false)}
        onImported={handleIssuesImported}
      />

      <BoardGuideModal open={showGuide} onClose={() => setShowGuide(false)} />

      <LabelManagerModal
        open={showLabelManager}
        onClose={() => setShowLabelManager(false)}
        boardId={board.id}
        labels={board.labels || []}
        onChanged={fetchBoard}
      />
    </div>
  );
}
