// src/hooks/useDebounce.js
import { useState, useEffect } from "react";

/**
 * Debounce sebuah value. Berguna buat search input biar nggak nge-filter
 * ulang di setiap keystroke — cuma update setelah user berhenti ngetik
 * selama `delay` ms.
 *
 * @example
 * const [search, setSearch] = useState('')
 * const debouncedSearch = useDebounce(search, 300)
 */
export function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timeout);
  }, [value, delay]);

  return debounced;
}
