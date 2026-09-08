// src/pages/BoardPage.jsx
import { useState, useEffect, useCallback } from "react";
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
import api from "../services/api";
import BoardView from "../components/board/BoardView";
import CardModal from "../components/card/CardModal";
import Spinner from "../components/ui/Spinner";
import toast from "react-hot-toast";

export default function BoardPage() {
  const { boardId } = useParams();
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [activeCard, setActiveCard] = useState(null);
  const [selectedCard, setSelectedCard] = useState(null);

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
