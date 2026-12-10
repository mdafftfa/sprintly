/**
 * Gabungkan beberapa angka jadi satu frasa, mis. "3 board, 12 kolom dan 40 card".
 * Entri bernilai 0 dibuang; kalau semuanya 0 hasilnya null.
 */
export function joinCounts(parts: Array<[string, number | undefined | null]>) {
  const items = parts
    .filter(([, value]) => Number(value) > 0)
    .map(([label, value]) => `${value} ${label}`);

  if (items.length === 0) return null;
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(", ")} dan ${items[items.length - 1]}`;
}
