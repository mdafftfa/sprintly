"use client";

import * as React from "react";
import { CheckSquare, Plus, X } from "lucide-react";
import { toast } from "sonner";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import type { ChecklistItem } from "@/types";

export function ChecklistPanel({
  cardId,
  items = [],
  onReload,
}: {
  cardId: string;
  items?: ChecklistItem[];
  onReload?: () => void;
}) {
  const [newContent, setNewContent] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);
  const [removingId, setRemovingId] = React.useState<string | null>(null);

  const total = items.length;
  const done = items.filter((i) => i.isDone).length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    setAdding(true);
    try {
      await api.post(`/cards/${cardId}/checklist`, {
        content: newContent.trim(),
      });
      setNewContent("");
      onReload?.();
    } catch {
      toast.error("Gagal menambah item checklist");
    } finally {
      setAdding(false);
    }
  };

  const toggleItem = async (item: ChecklistItem) => {
    setTogglingId(item.id);
    try {
      await api.patch(`/cards/${cardId}/checklist/${item.id}`, {
        isDone: !item.isDone,
      });
      onReload?.();
    } catch {
      toast.error("Gagal update item");
    } finally {
      setTogglingId(null);
    }
  };

  const removeItem = async (itemId: string) => {
    setRemovingId(itemId);
    try {
      await api.delete(`/cards/${cardId}/checklist/${itemId}`);
      onReload?.();
    } catch {
      toast.error("Gagal menghapus item");
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="mb-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
          <CheckSquare size={14} /> Checklist
        </p>
        {total > 0 && (
          <span className="text-xs text-slate-400">
            {done}/{total} selesai
          </span>
        )}
      </div>

      {total > 0 && <Progress value={progress} className="mb-2" />}

      <div className="mb-2 space-y-1">
        {items.map((item) => (
          <div
            key={item.id}
            className="group flex items-center gap-2 rounded px-1 py-0.5 hover:bg-slate-50"
          >
            <Checkbox
              checked={item.isDone}
              disabled={togglingId === item.id}
              onCheckedChange={() => toggleItem(item)}
            />
            <span
              className={`flex-1 text-sm ${
                item.isDone
                  ? "text-slate-400 line-through"
                  : "text-slate-700"
              }`}
            >
              {item.content}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => removeItem(item.id)}
              disabled={removingId === item.id}
              className="size-5 text-slate-300 opacity-0 group-hover:opacity-100 hover:bg-transparent hover:text-red-500 [&_svg]:size-3.5"
            >
              <X size={13} />
            </Button>
          </div>
        ))}
      </div>

      <form onSubmit={addItem} className="flex gap-2">
        <Input
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Tambah item checklist..."
          className="flex-1"
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          disabled={adding || !newContent.trim()}
        >
          <Plus size={16} />
        </Button>
      </form>
    </div>
  );
}
