// src/hooks/useTimer.jsx
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import api from "../services/api";
import toast from "react-hot-toast";

const TimerContext = createContext(null);

export function TimerProvider({ children }) {
  const [running, setRunning] = useState(null); // timeEntry dengan card
  const [elapsed, setElapsed] = useState(0); // detik berjalan
  const [loading, setLoading] = useState(false);
  const tickRef = useRef(null);

  // Restore timer saat app pertama load (mis. setelah reload halaman)
  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get("/time-tracking/running");
      setRunning(data.entry);
      if (data.entry) {
        setElapsed(
          Math.floor((Date.now() - new Date(data.entry.startedAt)) / 1000),
        );
      }
    } catch {
      // diam saja — timer bukan hal kritis
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Tick setiap detik selama ada timer berjalan
  useEffect(() => {
    if (!running) {
      clearInterval(tickRef.current);
      return;
    }
    tickRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - new Date(running.startedAt)) / 1000));
    }, 1000);
    return () => clearInterval(tickRef.current);
  }, [running]);

  const start = async (cardId, note) => {
    setLoading(true);
    try {
      const { data } = await api.post(`/time-tracking/cards/${cardId}/start`, {
        note,
      });
      setRunning(data.entry);
      setElapsed(0);
      toast.success("Timer dimulai");
      return data.entry;
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal memulai timer");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const stop = async (note) => {
    setLoading(true);
    try {
      const { data } = await api.post("/time-tracking/stop", { note });
      setRunning(null);
      setElapsed(0);
      toast.success("Timer dihentikan");
      return data.entry;
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menghentikan timer");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return (
    <TimerContext.Provider
      value={{ running, elapsed, loading, start, stop, refresh }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export const useTimer = () => useContext(TimerContext);
