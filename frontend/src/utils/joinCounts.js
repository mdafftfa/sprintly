// src/utils/joinCounts.js

/**
 * Gabungkan beberapa angka jadi satu frasa yang enak dibaca, mis.
 * "3 board, 12 kolom dan 40 card".
 *
 * Entri yang bernilai 0 otomatis dibuang supaya kalimatnya tidak jadi
 * "0 board, 0 kolom". Kalau semuanya 0, kembaliannya null — pemanggil bisa
 * pakai kalimat peringatan umum sebagai gantinya.
 *
 * Tidak ada koma sebelum "dan" (EYD tidak memakai serial comma), jadi hasilnya
 * "4 kolom dan 5 card", bukan "4 kolom, dan 5 card".
 *
 * @param {Array<[string, number]>} parts - pasangan [label, jumlah]
 * @returns {string|null}
 */
export function joinCounts(parts) {
  const items = parts
    .filter(([, value]) => Number(value) > 0)
    .map(([label, value]) => `${value} ${label}`);

  if (items.length === 0) return null;
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(", ")} dan ${items[items.length - 1]}`;
}
