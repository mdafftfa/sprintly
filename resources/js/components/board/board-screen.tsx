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
  Search,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";

import api from "@/lib/api";
import { DUE_FILTER_OPTIONS, matchesDueFilter, type DueFilter } from "@/lib/due-date";
import { useDebounce } from "@/hooks/use-debounce";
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
import type { Board, BoardList, Card, Priority, User } from "@/types";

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
    board.lists.forEach((list) => {
      list.cards.forEach((card) => {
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
    board.lists.forEach((list) => {
      list.cards.forEach((card) => {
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
    for (const list of board?.lists ?? []) {
      const card = list.cards.find((c) => c.id === activeIdValue);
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
    let sourceListId: string | undefined;
    let targetListId: string | undefined;
    let targetIndex = 0;

    if (over.data.current?.type === "list") {
      targetListId = overId;
      targetIndex = 0;
    } else {
      for (const list of board.lists) {
        if (list.cards.find((c) => c.id === overId)) {
          targetListId = list.id;
          targetIndex = list.cards.findIndex((c) => c.id === overId);
          break;
        }
      }
    }

    for (const list of board.lists) {
      if (list.cards.find((c) => c.id === activeCardId)) {
        sourceListId = list.id;
        break;
      }
    }

    if (!sourceListId || !targetListId) return;

    // Optimistic update
    setBoard((prev) => {
      if (!prev) return prev;
      const newLists: BoardList[] = prev.lists.map((l) => ({
        ...l,
        cards: [...l.cards],
      }));
      const srcList = newLists.find((l) => l.id === sourceListId);
      const tgtList = newLists.find((l) => l.id === targetListId);
      if (!srcList || !tgtList) return prev;

      const cardIdx = srcList.cards.findIndex((c) => c.id === activeCardId);
      if (cardIdx < 0) return prev;
      const [movedCard] = srcList.cards.splice(cardIdx, 1);

      if (sourceListId === targetListId) {
        const insertIndex =
          over.data.current?.type === "list"
            ? tgtList.cards.length
            : targetIndex;
        tgtList.cards.splice(insertIndex, 0, movedCard);
      } else {
        tgtList.cards.splice(targetIndex, 0, movedCard);
      }

      return { ...prev, lists: newLists };
    });

    try {
      await api.patch(`/cards/${activeCardId}`, {
        listId: targetListId,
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

  const handleListAdded = (list: BoardList) => {
    setBoard((prev) =>
      prev
        ? { ...prev, lists: [...prev.lists, { ...list, cards: [] }] }
        : prev,
    );
  };

  const handleListUpdated = (listId: string, patch: Partial<BoardList>) => {
    setBoard((prev) =>
      prev
        ? {
            ...prev,
            lists: prev.lists.map((list) =>
              list.id === listId ? { ...list, ...patch } : list,
            ),
          }
        : prev,
    );
  };

  const handleListDeleted = (listId: string) => {
    setBoard((prev) =>
      prev
        ? { ...prev, lists: prev.lists.filter((list) => list.id !== listId) }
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
              lists: prev.lists.map((list) => ({
                ...list,
                cards: list.cards.map((existing) =>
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
            lists: prev.lists.map((list) =>
              list.id === card.listId
                ? { ...list, cards: [...list.cards, card] }
                : list,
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
          <h1 className="ml-2 truncate font-display text-[1.6rem] leading-tight font-semibold tracking-[-0.02em] text-slate-900">
            {board.title}
          </h1>
        </div>
      </div>

      <GiteaActivityFeed boardId={board.id} />

      {/* Toolbar search & filter */}
      <div className="border-b border-border bg-card">
        <div className="page-shell flex flex-wrap items-center gap-2 py-3">
        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul card..."
            className="w-56 pl-8"
          />
        </div>

        <NativeSelect
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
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
            className="w-36 text-sm"
          >
            <option value="">Semua Label</option>
            {board.labels.map((label) => (
              <option key={label.id} value={label.id}>
                {label.name}
              </option>
            ))}
          </NativeSelect>
        )}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setShowLabelManager(true)}
          title="Kelola label board"
          className="gap-1 px-2 text-xs text-slate-500 [&_svg]:size-3.5"
        >
          <Tag size={14} /> Label
        </Button>

        {assigneeOptions.length > 0 && (
          <NativeSelect
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="w-40 text-sm"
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
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            className="gap-1 px-2 py-1.5 text-xs text-slate-500 [&_svg]:size-3"
          >
            <X size={12} /> Reset filter
          </Button>
        )}

        {isFilterActive && (
          <span className="text-xs text-slate-400">
            {visibleCardIds?.size ?? 0} card cocok — drag dinonaktifkan sementara
            filter aktif
          </span>
        )}

        <div className="flex flex-wrap gap-1 sm:ml-auto">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowGuide(true)}
            title="Cara kerja board & integrasi Gitea"
            className="gap-1 px-2 text-xs text-slate-500 [&_svg]:size-3.5"
          >
            <HelpCircle size={14} /> Cara kerja
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowCommitHistory((open) => !open)}
            aria-expanded={showCommitHistory}
            title="Riwayat commit dari Gitea"
            className="gap-1 px-2 text-xs text-slate-500 [&_svg]:size-3.5"
          >
            <History size={14} /> Riwayat Gitea
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowImportModal(true)}
            className="gap-1 px-2 text-xs text-slate-500 [&_svg]:size-3.5"
          >
            <Download size={14} /> Import dari Gitea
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
              onListAdded={handleListAdded}
              onCardAdded={handleCardAdded}
              onCardToggledDone={handleCardToggledDone}
              onListUpdated={handleListUpdated}
              onListDeleted={handleListDeleted}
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

      <ImportIssuesModal
        open={showImportModal}
        boardId={board.id}
        lists={board.lists}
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
