// tests/cardOrder.test.js
// Unit test murni untuk computeInsertOrder — tanpa database.

const { computeInsertOrder } = require("../src/utils/cardOrder");

describe("computeInsertOrder", () => {
  test("menyisipkan di tengah", () => {
    expect(computeInsertOrder(["a", "b", "c"], "x", 1)).toEqual([
      "a",
      "x",
      "b",
      "c",
    ]);
  });

  test("menyisipkan di index 0", () => {
    expect(computeInsertOrder(["a", "b", "c"], "x", 0)).toEqual([
      "x",
      "a",
      "b",
      "c",
    ]);
  });

  test("menyisipkan di akhir", () => {
    expect(computeInsertOrder(["a", "b", "c"], "x", 3)).toEqual([
      "a",
      "b",
      "c",
      "x",
    ]);
  });

  test("posisi melebihi panjang list di-clamp ke akhir", () => {
    expect(computeInsertOrder(["a", "b"], "x", 99)).toEqual(["a", "b", "x"]);
  });

  test("posisi undefined menambahkan di akhir", () => {
    expect(computeInsertOrder(["a", "b"], "x")).toEqual(["a", "b", "x"]);
  });

  test("cardId yang sudah ada di siblingIds tidak terduplikasi", () => {
    expect(computeInsertOrder(["a", "b", "c"], "b", 0)).toEqual([
      "b",
      "a",
      "c",
    ]);
  });
});
