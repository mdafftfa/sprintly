"use client";

import * as React from "react";
import { toast } from "sonner";

import api from "@/lib/api";

export interface RunningTimeEntry {
  id: string;
  cardId: string;
  userId: string;
  startedAt: string;
  note?: string | null;
  card?: {
    id: string;
    title: string;
    status?: {
      id: string;
      title: string;
      board?: { id: string; title: string; workspaceId: string };
    };
  };
}

interface TimerContextValue {
  running: RunningTimeEntry | null;
  elapsed: number;
  loading: boolean;
  refresh: () => Promise<void>;
  start: (cardId: string, note?: string) => Promise<RunningTimeEntry>;
  stop: (note?: string) => Promise<void>;
}

const TimerContext = React.createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const [running, setRunning] = React.useState<RunningTimeEntry | null>(null);
  const [elapsed, setElapsed] = React.useState(0);
  const [loading, setLoading] = React.useState(false);

  const refresh = React.useCallback(async () => {
    try {
      const { data } = await api.get<{ entry: RunningTimeEntry | null }>(
        "/time-tracking/running",
      );
      setRunning(data.entry);
      if (data.entry) {
        setElapsed(
          Math.max(
            0,
            Math.floor(
              (Date.now() - new Date(data.entry.startedAt).getTime()) / 1000,
            ),
          ),
        );
      }
    } catch {
      // Timer bukan hal kritis; diamkan kegagalan.
    }
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  React.useEffect(() => {
    if (!running) return;

    const tick = () => {
      setElapsed(
        Math.max(
          0,
          Math.floor(
            (Date.now() - new Date(running.startedAt).getTime()) / 1000,
          ),
        ),
      );
    };

    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  const start = async (cardId: string, note?: string) => {
    setLoading(true);
    try {
      const { data } = await api.post<{ entry: RunningTimeEntry }>(
        `/time-tracking/cards/${cardId}/start`,
        { note },
      );
      setRunning(data.entry);
      setElapsed(0);
      toast.success("Timer dimulai");
      return data.entry;
    } catch (error) {
      toast.error(
        (error as { response?: { data?: { error?: string } } }).response?.data
          ?.error || "Gagal memulai timer",
      );
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const stop = async (note?: string) => {
    setLoading(true);
    try {
      await api.post("/time-tracking/stop", { note });
      setRunning(null);
      setElapsed(0);
      toast.success("Timer dihentikan");
    } catch (error) {
      toast.error(
        (error as { response?: { data?: { error?: string } } }).response?.data
          ?.error || "Gagal menghentikan timer",
      );
      throw error;
    } finally {
      setLoading(false);
    }
  };

  return (
    <TimerContext.Provider
      value={{ running, elapsed, loading, refresh, start, stop }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export function useTimer() {
  const context = React.useContext(TimerContext);
  if (!context) {
    throw new Error("useTimer harus dipakai di dalam TimerProvider");
  }
  return context;
}
