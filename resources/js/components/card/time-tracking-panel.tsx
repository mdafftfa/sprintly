"use client";

import * as React from "react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { Clock, DollarSign, Play, Plus, Square, Trash2 } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/auth-context";
import { useTimer } from "@/contexts/timer-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { UserAvatar } from "@/components/ui/avatar";
import type { TimeEntry } from "@/types";

function formatDuration(seconds?: number) {
  if (!seconds) return "0m";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function TimeTrackingPanel({ cardId }: { cardId: string }) {
  const { user } = useAuth();
  const { running, start, stop, loading: timerLoading } = useTimer();
  const [entries, setEntries] = React.useState<TimeEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showManual, setShowManual] = React.useState(false);
  const [manualForm, setManualForm] = React.useState({
    startedAt: "",
    endedAt: "",
    note: "",
  });
  const [saving, setSaving] = React.useState(false);
  const previousRunningId = React.useRef<string | null>(null);

  const isRunningOnThisCard = running?.cardId === cardId;
  const totalSeconds = entries
    .filter((entry) => entry.endedAt)
    .reduce((sum, entry) => sum + (entry.duration || 0), 0);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ entries: TimeEntry[] }>(
        `/time-tracking/cards/${cardId}`,
      );
      setEntries(data.entries);
    } catch {
      toast.error("Gagal memuat time entries");
    } finally {
      setLoading(false);
    }
  }, [cardId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    const nextRunningId = running?.id ?? null;
    if (previousRunningId.current === nextRunningId) {
      return;
    }
    previousRunningId.current = nextRunningId;
    void load();
  }, [running, load]);

  const handleStart = async () => {
    try {
      await start(cardId);
    } catch {
      // toast sudah ditampilkan context
    }
  };

  const handleStop = async () => {
    try {
      await stop();
    } catch {
      // toast sudah ditampilkan context
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/time-tracking/cards/${cardId}/manual`, {
        startedAt: new Date(manualForm.startedAt).toISOString(),
        endedAt: new Date(manualForm.endedAt).toISOString(),
        note: manualForm.note,
      });
      toast.success("Entry ditambahkan");
      setShowManual(false);
      setManualForm({ startedAt: "", endedAt: "", note: "" });
      await load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menambah entry"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/time-tracking/${id}`);
      setEntries((prev) => prev.filter((entry) => entry.id !== id));
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menghapus"));
    }
  };

  return (
    <div className="mb-4">
      <div className="mb-2 flex items-center justify-between">
        <Label className="flex items-center gap-1.5">
          <Clock size={12} /> Pelacakan Waktu
        </Label>
        <span className="text-xs text-slate-400">
          Total: {formatDuration(totalSeconds)}
        </span>
      </div>

      <div className="mb-3 flex gap-2">
        {isRunningOnThisCard ? (
          <Button
            type="button"
            onClick={handleStop}
            loading={timerLoading}
            className="flex-1"
          >
            <Square size={16} fill="currentColor" /> Hentikan Timer
          </Button>
        ) : (
          <Button
            type="button"
            onClick={handleStart}
            loading={timerLoading}
            disabled={!!running}
            className="flex-1"
            title={running ? "Hentikan timer lain dulu" : "Mulai timer"}
          >
            <Play size={16} fill="currentColor" /> Mulai Timer
          </Button>
        )}
        <Button
          type="button"
          variant="secondary"
          onClick={() => setShowManual(true)}
        >
          <Plus size={16} /> Manual
        </Button>
      </div>

      <div className="space-y-1.5">
        {loading ? (
          <Spinner size="sm" className="py-2" />
        ) : entries.length === 0 ? (
          <p className="py-2 text-center text-xs text-slate-400">
            Belum ada catatan waktu. Mulai timer atau tambah manual.
          </p>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center gap-2 rounded-md border border-slate-100 px-2 py-1.5"
            >
              <UserAvatar
                name={entry.user?.name}
                src={entry.user?.avatarUrl}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-700">
                  {entry.user?.name || "User"}
                  {entry.billable && (
                    <DollarSign
                      size={13}
                      className="ml-1 inline text-emerald-500"
                    />
                  )}
                </p>
                {entry.note && (
                  <p className="truncate text-xs text-slate-400">{entry.note}</p>
                )}
              </div>
              <div className="text-right">
                <p className="font-mono text-xs text-slate-700 tabular-nums">
                  {entry.endedAt ? formatDuration(entry.duration) : "berjalan"}
                </p>
                <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                  {formatDistanceToNow(new Date(entry.startedAt), {
                    addSuffix: true,
                    locale: idLocale,
                  })}
                </p>
              </div>
              {entry.userId === user?.id && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(entry.id)}
                  className="size-6 text-slate-300 hover:bg-red-50 hover:text-red-500 [&_svg]:size-3.5"
                  title="Hapus entry"
                >
                  <Trash2 size={14} />
                </Button>
              )}
            </div>
          ))
        )}
      </div>

      <Modal
        open={showManual}
        onClose={() => setShowManual(false)}
        title="Tambah Catatan Waktu Manual"
        size="sm"
      >
        <form onSubmit={handleAddManual}>
          <div className="mb-3">
            <Label htmlFor="manual-start">Mulai</Label>
            <Input
              id="manual-start"
              type="datetime-local"
              required
              value={manualForm.startedAt}
              onChange={(e) =>
                setManualForm({ ...manualForm, startedAt: e.target.value })
              }
            />
          </div>
          <div className="mb-3">
            <Label htmlFor="manual-end">Selesai</Label>
            <Input
              id="manual-end"
              type="datetime-local"
              required
              value={manualForm.endedAt}
              onChange={(e) =>
                setManualForm({ ...manualForm, endedAt: e.target.value })
              }
            />
          </div>
          <div className="mb-3">
            <Label htmlFor="manual-note">Catatan (opsional)</Label>
            <Input
              id="manual-note"
              value={manualForm.note}
              onChange={(e) =>
                setManualForm({ ...manualForm, note: e.target.value })
              }
              placeholder="Apa yang dikerjakan..."
            />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setShowManual(false)}
            >
              Batal
            </Button>
            <Button type="submit" loading={saving}>
              Tambah
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
