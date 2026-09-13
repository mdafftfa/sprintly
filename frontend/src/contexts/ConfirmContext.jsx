// src/contexts/ConfirmContext.jsx
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import Modal from "../components/ui/Modal";
import Button from "../components/ui/Button";

const ConfirmContext = createContext(null);

/**
 * Pengganti window.confirm() supaya dialog konfirmasi tampil sebagai modal di
 * dalam aplikasi — konsisten dengan tampilan app, bisa dibaca di layar HP, dan
 * tidak memblokir seluruh browser.
 *
 * Pemakaian:
 *   const confirm = useConfirm();
 *   if (!(await confirm({ title: "...", description: "..." }))) return;
 *
 * Promise-nya resolve `true` kalau user menekan tombol konfirmasi, dan `false`
 * kalau memilih Batal / menutup modal (tombol X, tombol Escape, atau klik area
 * gelap di luar modal).
 */
export function ConfirmProvider({ children }) {
  const [options, setOptions] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback((nextOptions) => {
    // Kalau masih ada dialog yang belum dijawab, anggap dibatalkan dulu supaya
    // promise-nya tidak menggantung.
    resolverRef.current?.(false);
    resolverRef.current = null;

    setOptions(nextOptions);
    return new Promise((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const settle = (result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setOptions(null);
    resolve?.(result);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={!!options}
        onClose={() => settle(false)}
        title={options?.title || "Konfirmasi"}
        size="sm"
      >
        {options?.description && (
          <p className="text-sm leading-relaxed text-slate-600">
            {options.description}
          </p>
        )}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => settle(false)}>
            {options?.cancelLabel || "Batal"}
          </Button>
          <Button
            variant={options?.tone || "danger"}
            onClick={() => settle(true)}
          >
            {options?.confirmLabel || "Ya, lanjutkan"}
          </Button>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (context) return context;

  // Fallback kalau provider tidak terpasang (mis. komponen dirender terisolasi
  // di test). Sengaja resolve `false` — bukan memakai window.confirm() — supaya
  // tidak pernah muncul dialog bawaan browser DAN aksi destruktif tidak jalan
  // tanpa konfirmasi. Pasang <ConfirmProvider> di root aplikasi.
  return (options) => {
    console.error(
      `useConfirm() dipanggil tanpa <ConfirmProvider> (konfirmasi: "${
        options?.title || "tanpa judul"
      }"). Aksi dibatalkan.`,
    );
    return Promise.resolve(false);
  };
}
