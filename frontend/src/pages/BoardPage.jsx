// src/pages/BoardPage.jsx
import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams } from "react-router-dom";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Search, X } from "lucide-react";
import api from "../services/api";
import BoardView from "../components/board/BoardView";
import GiteaActivityFeed from "../components/board/GiteaActivityFeed";
import CardModal from "../components/card/CardModal";
import Spinner from "../components/ui/Spinner";
import toast from "react-hot-toast";
import { useDebounce } from "../hooks/useDebounce";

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

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const fetchBoard = useCallback(async () => {
    try {
      const { data } = await api.get(`/boards/${boardId}`);
      setBoard(data.board);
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
    assigneeFilter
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
        if (matchTitle && matchPriority && matchLabel && matchAssignee) {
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
    isFilterActive,
  ]);

  const resetFilters = () => {
    setSearch("");
    setPriorityFilter("");
    setLabelFilter("");
    setAssigneeFilter("");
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
        position: targetIndex,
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
        setSelectedCard(data.card);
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

  if (loading) return <Spinner size="lg" />;
  if (!board)
    return <div className="p-8 text-center">Board tidak ditemukan</div>;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-6 py-3">
        <div
          className="h-4 w-1 rounded"
          style={{ backgroundColor: board.color }}
        />
        <h1 className="text-lg font-semibold text-slate-900">{board.title}</h1>
      </div>

      <GiteaActivityFeed boardId={board.id} />

      {/* Toolbar search & filter */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-6 py-2.5">
        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul card..."
            className="input w-56 pl-8 text-sm"
          />
        </div>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="input w-32 text-sm"
        >
          <option value="">Semua Priority</option>
          <option value="low">Low</option>
          <option value="normal">Normal</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>

        {board.labels?.length > 0 && (
          <select
            value={labelFilter}
            onChange={(e) => setLabelFilter(e.target.value)}
            className="input w-36 text-sm"
          >
            <option value="">Semua Label</option>
            {board.labels.map((label) => (
              <option key={label.id} value={label.id}>
                {label.name}
              </option>
            ))}
          </select>
        )}

        {assigneeOptions.length > 0 && (
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="input w-40 text-sm"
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
            <X size={12} /> Reset filter
          </button>
        )}

        {isFilterActive && (
          <span className="text-xs text-slate-400">
            {visibleCardIds?.size ?? 0} card cocok — drag dinonaktifkan
            sementara filter aktif
          </span>
        )}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex-1 overflow-x-auto p-6">
          <BoardView
            board={board}
            onCardClick={setSelectedCard}
            onListAdded={handleListAdded}
            onCardAdded={handleCardAdded}
            visibleCardIds={visibleCardIds}
            dragDisabled={isFilterActive}
          />
        </div>
        <DragOverlay>
          {activeCard ? (
            <div className="rotate-3 rounded-lg border border-brand-300 bg-white p-3 shadow-lg">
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
    </div>
  );
}
