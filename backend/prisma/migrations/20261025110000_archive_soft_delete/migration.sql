-- Arsip (soft delete) untuk board dan card.
-- Additive: hanya menambah kolom nullable, tidak mengubah atau menghapus data
-- yang sudah ada. Baris dengan archived_at NULL = aktif (perilaku lama).
ALTER TABLE "boards" ADD COLUMN "archived_at" TIMESTAMP(3);

ALTER TABLE "cards" ADD COLUMN "archived_at" TIMESTAMP(3);
