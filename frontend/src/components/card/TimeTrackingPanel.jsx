// src/components/card/TimeTrackingPanel.jsx
import { useEffect, useState } from "react";
import { Play, Square, Plus, Trash2, Clock, DollarSign } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import api from "../../services/api";
import Avatar from "../ui/Avatar";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import Input from "../ui/Input";
import toast from "react-hot-toast";
import { useTimer } from "../../hooks/useTimer.jsx";
import { useAuth } from "../../contexts/AuthContext";

function formatDuration(seconds) {
  if (!seconds) return "0m";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function TimeTrackingPanel({ cardId }) {
  const { user } = useAuth();
  const { running, start, stop, loading: timerLoading } = useTimer();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showManual, setShowManual] = useState(false);
  const [manualForm, setManualForm] = useState({
    startedAt: "",
    endedAt: "",
    note: "",
  });
  const [saving, setSaving] = useState(false);

  const isRunningOnThisCard = running?.cardId === cardId;
  const totalSeconds = entries
    .filter((e) => e.endedAt)
    .reduce((sum, e) => sum + (e.duration || 0), 0);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/time-tracking/cards/${cardId}`);
      setEntries(data.entries);
    } catch {
      toast.error("Gagal memuat time entries");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [cardId]);

  const handleStart = () => start(cardId);
  const handleStop = async () => {
    await stop();
    load();
  };

  const handleAddManual = async (e) => {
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
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menambah entry");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/time-tracking/${id}`);
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menghapus");
    }
  };

  return (
    <div className="mb-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
          <Clock size={16} /> Pelacakan Waktu
        </p>
        <span className="text-xs text-slate-400">
          Total: {formatDuration(totalSeconds)}
        </span>
      </div>

      <div className="mb-3 flex gap-2">
        {isRunningOnThisCard ? (
          <Button
            onClick={handleStop}
            loading={timerLoading}
            className="flex-1"
          >
            <Square size={16} fill="currentColor" /> Hentikan Timer
          </Button>
        ) : (
          <Button
            onClick={handleStart}
            loading={timerLoading}
            disabled={!!running}
            className="flex-1"
            title={running ? "Hentikan timer lain dulu" : "Mulai timer"}
          >
            <Play size={16} fill="currentColor" /> Mulai Timer
          </Button>
        )}
        <Button variant="secondary" onClick={() => setShowManual(true)}>
          <Plus size={16} /> Manual
        </Button>
      </div>

      <div className="space-y-1.5">
        {loading ? (
          <p className="py-2 text-center text-xs text-slate-400">Memuat...</p>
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
              <Avatar
                name={entry.user.name}
                src={entry.user.avatarUrl}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-700">
                  {entry.user.name}
                  {entry.billable && (
                    <DollarSign
                      size={16}
                      className="ml-1 inline text-emerald-500"
                    />
                  )}
                </p>
                {entry.note && (
                  <p className="truncate text-xs text-slate-400">
                    {entry.note}
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="font-mono text-xs tabular-nums text-slate-700">
                  {entry.endedAt ? formatDuration(entry.duration) : "berjalan"}
                </p>
                <p className="font-mono tabular-nums text-[10px] text-slate-400">
                  {formatDistanceToNow(new Date(entry.startedAt), {
                    addSuffix: true,
                    locale: idLocale,
                  })}
                </p>
              </div>
              {entry.userId === user?.id && (
                <button
                  onClick={() => handleDelete(entry.id)}
                  className="rounded p-1 text-slate-300 transition hover:bg-red-50 hover:text-red-500"
                  title="Hapus entry"
                >
                  <Trash2 size={16} />
                </button>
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
          <Input
            label="Mulai"
            type="datetime-local"
            required
            value={manualForm.startedAt}
            onChange={(e) =>
              setManualForm({ ...manualForm, startedAt: e.target.value })
            }
          />
          <Input
            label="Selesai"
            type="datetime-local"
            required
            value={manualForm.endedAt}
            onChange={(e) =>
              setManualForm({ ...manualForm, endedAt: e.target.value })
            }
          />
          <Input
            label="Catatan (opsional)"
            value={manualForm.note}
            onChange={(e) =>
              setManualForm({ ...manualForm, note: e.target.value })
            }
            placeholder="Apa yang dikerjakan..."
          />
          <div className="mt-2 flex justify-end gap-2">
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
