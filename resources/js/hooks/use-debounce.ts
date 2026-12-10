"use client";

import * as React from "react";

/**
 * Debounce sebuah value. Berguna buat search input biar nggak nge-filter
 * ulang di setiap keystroke — cuma update setelah user berhenti ngetik
 * selama `delay` ms.
 */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = React.useState(value);

  React.useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timeout);
  }, [value, delay]);

  return debounced;
}
