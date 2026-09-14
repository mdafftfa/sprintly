// src/components/time/TimerWidget.jsx
import { Play, Square, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import { useTimer } from "../../hooks/useTimer.jsx";

function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function TimerWidget() {
  const { running, elapsed, loading, stop } = useTimer();

  if (!running) return null;

  return (
    <div className="flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5">
      <Clock size={14} className="shrink-0 text-brand-600" />
      <div className="min-w-0">
        <Link
          to={`/board/${running.card.list.board.id}`}
          className="block max-w-[10rem] truncate text-xs font-medium text-brand-800 hover:underline"
          title={running.card.title}
        >
          {running.card.title}
        </Link>
        <p className="font-mono text-xs tabular-nums text-brand-600">
          {formatDuration(elapsed)}
        </p>
      </div>
      <button
        onClick={() => stop()}
        disabled={loading}
        className="shrink-0 rounded-md bg-brand-600 p-1.5 text-white transition hover:bg-brand-700 disabled:opacity-50"
        title="Hentikan timer"
      >
        <Square size={12} fill="currentColor" />
      </button>
    </div>
  );
}
