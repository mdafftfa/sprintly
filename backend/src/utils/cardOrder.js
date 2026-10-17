// src/utils/cardOrder.js

/**
 * Hitung urutan id card di satu list setelah `cardId` dipindahkan.
 * Fungsi murni: tidak menyentuh database sama sekali.
 *
 * @param {string[]} siblingIds id card lain di list tujuan (tanpa cardId)
 * @param {string} cardId card yang dipindah
 * @param {number|null|undefined} position posisi yang diinginkan
 * @returns {string[]} urutan id baru, termasuk cardId
 */
function computeInsertOrder(siblingIds, cardId, position) {
  const order = siblingIds.filter((id) => id !== cardId);

  // Tanpa posisi eksplisit (mis. pindah list) -> taruh di paling akhir.
  if (position === undefined || position === null) {
    order.push(cardId);
    return order;
  }

  const index = Math.min(Math.max(Math.trunc(position), 0), order.length);
  order.splice(index, 0, cardId);
  return order;
}

module.exports = { computeInsertOrder };
