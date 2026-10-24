// src/components/ui/Modal.jsx
import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";

const sizes = {
  sm: "max-w-md",
  md: "max-w-2xl",
  lg: "max-w-4xl",
  xl: "max-w-6xl",
};

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({
  open,
  onClose,
  title,
  children,
  size = "md",
  // Panel yang isinya panjang bisa minta tinggi maksimum ~85vh di mobile
  // (bukan full-screen) lewat prop ini. Default tetap sheet penuh.
  compact = false,
}) {
  // Tetap ter-mount sebentar saat menutup supaya animasi keluar bisa jalan.
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(open);
  const panelRef = useRef(null);
  const headingId = useId();
  const previouslyFocused = useRef(null);
  // onClose biasanya dikirim sebagai arrow function inline, jadi identity-nya
  // berubah tiap render. Simpan di ref supaya effect fokus di bawah tidak
  // ikut re-run (dan mencuri fokus) tiap kali parent re-render.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (open) {
      setMounted(true);
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    setVisible(false);
    const timer = setTimeout(() => setMounted(false), 140);
    return () => clearTimeout(timer);
  }, [open]);

  // Kunci scroll body selama modal terbuka.
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);

  // Escape untuk menutup + trap fokus di dalam dialog + kembalikan fokus
  // ke elemen pemicu saat modal ditutup.
  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement;

    const getFocusable = () =>
      Array.from(panelRef.current?.querySelectorAll(FOCUSABLE) || []).filter(
        (el) => el.offsetParent !== null,
      );

    const focusTimer = setTimeout(() => {
      const first = getFocusable()[0];
      (first || panelRef.current)?.focus();
    }, 0);

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        onCloseRef.current?.();
        return;
      }
      if (e.key !== "Tab") return;
      const nodes = getFocusable();
      if (nodes.length === 0) {
        e.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused.current?.focus?.();
    };
  }, [open]);

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-stretch justify-center overflow-y-auto overscroll-contain bg-slate-900/50 p-0 sm:items-start sm:p-4 sm:pt-[10vh] ${
        visible ? "animate-fade-in" : "animate-fade-out"
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={typeof title === "string" ? headingId : undefined}
        tabIndex={-1}
        className={`relative flex w-full flex-col ${
          compact
            ? "max-h-[85vh] self-center sm:max-h-none sm:self-start"
            : "min-h-full"
        } ${sizes[size] || sizes.md} bg-white outline-none sm:min-h-0 sm:rounded-lg sm:border sm:border-slate-200 sm:shadow-modal ${
          visible ? "animate-scale-in" : "animate-scale-out"
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <h2
            id={headingId}
            className="min-w-0 break-words text-base font-semibold text-slate-900 sm:text-lg"
          >
            {title}
          </h2>
          <button
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            title="Tutup"
            aria-label="Tutup"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
}
