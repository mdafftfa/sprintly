-- Additive only: penanda selesai per card.
-- Tabel list_checklist_items / list_checklist_refs sengaja TIDAK dihapus pada
-- pass ini; penghapusan data adalah pekerjaan terpisah.
ALTER TABLE "cards" ADD COLUMN "is_done" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "cards" ADD COLUMN "completed_at" TIMESTAMP(3);
