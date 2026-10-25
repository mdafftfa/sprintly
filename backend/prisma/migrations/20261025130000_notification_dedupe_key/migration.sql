-- Kunci anti-duplikat untuk notifikasi otomatis (reminder tenggat).
-- Additive: kolom nullable, baris lama tetap NULL dan tidak terpengaruh.
-- Unique (user_id, dedupe_key): di PostgreSQL NULL dianggap berbeda, jadi
-- notifikasi biasa (dedupe_key NULL) tidak dibatasi.
ALTER TABLE "notifications" ADD COLUMN "dedupe_key" TEXT;

CREATE UNIQUE INDEX "notifications_user_id_dedupe_key_key"
  ON "notifications"("user_id", "dedupe_key");
