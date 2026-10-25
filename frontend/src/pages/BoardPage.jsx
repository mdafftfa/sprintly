// src/pages/BoardPage.jsx
import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams } from "react-router-dom";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Search, X, Download, HelpCircle, Tag, History } from "lucide-react";
import api from "../services/api";
import BoardView from "../components/board/BoardView";
import CommitHistoryPanel from "../components/board/CommitHistoryPanel";
import ImportIssuesModal from "../components/board/ImportIssuesModal";
import BoardGuideModal from "../components/board/BoardGuideModal";
import LabelManagerModal from "../components/board/LabelManagerModal";
import CardModal from "../components/card/CardModal";
import Spinner from "../components/ui/Spinner";
import toast from "react-hot-toast";
import { useDebounce } from "../hooks/useDebounce";
import { DUE_FILTER_OPTIONS, matchesDueFilter } from "../utils/dueDate";

export default function BoardPage() {
  const { boardId } = useParams();
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [activeCard, setActiveCard] = useState(null);
  const [selectedCard, setSelectedCard] = useState(null);

  // --- Search & filter ---
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [priorityFilter, setPriorityFilter] = useState("");
  const [labelFilter, setLabelFilter] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [dueFilter, setDueFilter] = useState("");
  const [showImportModal, setShowImportModal] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showLabelManager, setShowLabelManager] = useState(false);
  const [showCommitHistory, setShowCommitHistory] = useState(false);

  // Mouse: drag mulai setelah geser 5px. Touch: tahan 250ms dulu supaya
  // scroll vertikal di dalam kolom tetap bisa dilakukan di HP.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const fetchBoard = useCallback(async () => {
    try {
      const { data } = await api.get(`/boards/${boardId}`);
      setBoard(data.board);
      // Kalau label yang sedang difilter sudah tidak ada (mis. dihapus lewat
      // modal Kelola label), filter-nya ikut direset supaya board tidak tampil kosong.
      setLabelFilter((prev) =>
        prev && !data.board.labels?.some((label) => label.id === prev)
          ? ""
          : prev,
      );
    } catch (err) {
      toast.error("Gagal memuat board");
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  // Kumpulan assignee unik yang muncul di board ini — buat opsi dropdown filter
  const assigneeOptions = useMemo(() => {
    if (!board) return [];
    const map = new Map();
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
  const visibleCardIds = useMemo(() => {
    if (!board || !isFilterActive) return null;
    const term = debouncedSearch.trim().toLowerCase();
    const ids = new Set();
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

  const handleDragStart = (event) => {
    const { active } = event;
    setActiveId(active.id);
    // Find the card being dragged
    for (const list of board.lists) {
      const card = list.cards.find((c) => c.id === active.id);
      if (card) {
        setActiveCard(card);
        break;
      }
    }
  };

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    setActiveId(null);
    setActiveCard(null);

    if (!over) return;

    const activeCardId = active.id;
    let sourceListId, targetListId, targetIndex;

    // Determine target: either another card or a list (empty column)
    if (over.data.current?.type === "list") {
      targetListId = over.id;
      targetIndex = 0;
    } else {
      // Find the over card's list
      for (const list of board.lists) {
        if (list.cards.find((c) => c.id === over.id)) {
          targetListId = list.id;
          targetIndex = list.cards.findIndex((c) => c.id === over.id);
          break;
        }
      }
    }

    // Abaikan drop di area "Tambah List" (droppable ber-id "add-list-..."):
    // itu bukan kolom nyata, jadi tidak ada list yang cocok.
    if (!board.lists.some((list) => list.id === targetListId)) return;

    // Find source list
    for (const list of board.lists) {
      if (list.cards.find((c) => c.id === activeCardId)) {
        sourceListId = list.id;
        break;
      }
    }

    if (!sourceListId || !targetListId) return;

    // Optimistic update
    setBoard((prev) => {
      const newLists = prev.lists.map((l) => ({ ...l, cards: [...l.cards] }));
      const srcList = newLists.find((l) => l.id === sourceListId);
      const tgtList = newLists.find((l) => l.id === targetListId);
      if (!srcList || !tgtList) return prev;

      const cardIdx = srcList.cards.findIndex((c) => c.id === activeCardId);
      const [movedCard] = srcList.cards.splice(cardIdx, 1);

      if (sourceListId === targetListId) {
        // Reorder within same list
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
        // Drop di area kosong kolom sendiri menaruh card di paling bawah,
        // jadi posisi yang dikirim harus sama dengan hasil optimistic update.
        position:
          over.data.current?.type === "list" && sourceListId === targetListId
            ? board.lists.find((list) => list.id === targetListId).cards
                .length - 1
            : targetIndex,
      });
    } catch (err) {
      toast.error("Gagal memindahkan card");
      fetchBoard();
    }
  };

  const refreshCard = async () => {
    if (selectedCard) {
      try {
        const { data } = await api.get(`/cards/${selectedCard.id}`);
        // Modal yang sudah ditutup harus tetap tertutup: card yang baru
        // diarsipkan masih ada di API, jadi hasil GET-nya tidak boleh
        // membuka ulang modal yang baru ditutup.
        setSelectedCard((current) => (current ? data.card : current));
      } catch {}
    }
    fetchBoard();
  };

  const handleListAdded = (list) => {
    setBoard((prev) => ({
      ...prev,
      lists: [...prev.lists, { ...list, cards: [] }],
    }));
  };

  const handleListUpdated = (listId, patch) => {
    setBoard((prev) => ({
      ...prev,
      lists: prev.lists.map((list) =>
        list.id === listId ? { ...list, ...patch } : list,
      ),
    }));
  };

  const handleListDeleted = (listId) => {
    setBoard((prev) => ({
      ...prev,
      lists: prev.lists.filter((list) => list.id !== listId),
    }));
  };

  // Toggle selesai per card: optimistic update dulu, rollback kalau request
  // gagal. Progress bar kolom ikut berubah langsung karena dihitung dari
  // list.cards yang sama.
  const handleCardToggledDone = async (card, nextDone) => {
    const applyDone = (done) => {
      setBoard((prev) => ({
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
      }));
    };

    applyDone(nextDone);
    try {
      await api.patch(`/cards/${card.id}`, { isDone: nextDone });
    } catch {
      applyDone(!nextDone);
      toast.error("Gagal mengubah status card");
    }
  };

  const handleCardAdded = (card) => {
    setBoard((prev) => ({
      ...prev,
      lists: prev.lists.map((list) =>
        list.id === card.listId
          ? { ...list, cards: [...list.cards, card] }
          : list,
      ),
    }));
  };

  const handleIssuesImported = () => {
    // Card hasil import butuh data lengkap (giteaLinks, dll) yang nggak
    // dikirim balik dari endpoint import, jadi paling gampang refetch board.
    fetchBoard();
  };

  if (loading)
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Spinner size="lg" />
      </div>
    );
  if (!board)
    return <div className="p-8 text-center">Board tidak ditemukan</div>;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-6">
        <h1 className="min-w-0 truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
          {board.title}
        </h1>
      </div>

      {/* Toolbar search & filter */}
      <div className="flex min-w-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-6">
        <div className="relative w-full sm:w-auto">
          <Search
            size={16}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul card..."
            className="input max-w-full pl-8 text-sm sm:w-56"
          />
        </div>

        {/* Lebar select dipilih supaya label terpanjangnya ("Semua Prioritas",
            "Semua Tenggat") tidak terpotong di desktop. */}
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="input w-[calc(50%-0.25rem)] max-w-full text-sm sm:w-40"
        >
          <option value="">Semua Prioritas</option>
          <option value="low">Rendah</option>
          <option value="normal">Normal</option>
          <option value="high">Tinggi</option>
          <option value="urgent">Urgent</option>
        </select>

        <select
          value={dueFilter}
          onChange={(e) => setDueFilter(e.target.value)}
          aria-label="Filter tenggat"
          className="input w-[calc(50%-0.25rem)] max-w-full text-sm sm:w-44"
        >
          <option value="">Semua Tenggat</option>
          {DUE_FILTER_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        {board.labels?.length > 0 && (
          <select
            value={labelFilter}
            onChange={(e) => setLabelFilter(e.target.value)}
            className="input w-[calc(50%-0.25rem)] max-w-full text-sm sm:w-36"
          >
            <option value="">Semua Label</option>
            {board.labels.map((label) => (
              <option key={label.id} value={label.id}>
                {label.name}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={() => setShowLabelManager(true)}
          title="Kelola label board"
          className="btn-ghost gap-1 px-2 py-2 text-xs"
        >
          <Tag size={14} /> Label
        </button>

        {assigneeOptions.length > 0 && (
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="input w-[calc(50%-0.25rem)] max-w-full text-sm sm:w-40"
          >
            <option value="">Semua Assignee</option>
            {assigneeOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        )}

        {isFilterActive && (
          <button
            onClick={resetFilters}
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-100"
          >
            <X size={16} /> Reset filter
          </button>
        )}

        {isFilterActive && (
          <span className="w-full text-xs text-slate-400 sm:w-auto">
            {visibleCardIds?.size ?? 0} card cocok — drag dinonaktifkan
            sementara filter aktif
          </span>
        )}

        {/* flex-wrap: di 375px tiga tombol aksi tidak lagi muat satu baris. */}
        <div className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto">
          <button
            onClick={() => setShowGuide(true)}
            title="Cara kerja board & integrasi Gitea"
            className="flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 sm:flex-none"
          >
            <HelpCircle size={16} />{" "}
            <span className="whitespace-nowrap">Cara kerja</span>
          </button>
          <button
            onClick={() => setShowCommitHistory((open) => !open)}
            aria-expanded={showCommitHistory}
            aria-controls="board-commit-history"
            title="Riwayat commit dari Gitea"
            className="flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 sm:flex-none"
          >
            <History size={16} />{" "}
            <span className="whitespace-nowrap">Riwayat Gitea</span>
          </button>
          <button
            onClick={() => setShowImportModal(true)}
            className="flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 sm:flex-none"
          >
            <Download size={16} />{" "}
            <span className="whitespace-nowrap">Import dari Gitea</span>
          </button>
        </div>
      </div>

      <div id="board-commit-history">
        {showCommitHistory && (
          <CommitHistoryPanel
            boardId={board.id}
            onClose={() => setShowCommitHistory(false)}
          />
        )}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div className="h-full min-h-0 snap-x snap-mandatory overflow-auto p-2 pb-3 sm:p-4 sm:snap-none">
            <BoardView
              board={board}
              onCardClick={setSelectedCard}
              onListAdded={handleListAdded}
              onListUpdated={handleListUpdated}
              onListDeleted={handleListDeleted}
              onCardAdded={handleCardAdded}
              onCardToggledDone={handleCardToggledDone}
              visibleCardIds={visibleCardIds}
              dragDisabled={isFilterActive}
            />
          </div>
          {/* Petunjuk bahwa kolom bisa digeser ke samping (khusus layar kecil). */}
          <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-slate-900/15 to-transparent sm:hidden" />
        </div>
        <DragOverlay>
          {activeCard ? (
            <div className="rotate-3 rounded-lg border border-brand-300 bg-white p-3">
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
