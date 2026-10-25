-- Token OAuth Gitea (login "Masuk dengan Gitea") disimpan terenkripsi.
-- Semua kolom nullable & additive: baris user lama tidak tersentuh.
ALTER TABLE "users" ADD COLUMN "gitea_oauth_access_token" TEXT;
ALTER TABLE "users" ADD COLUMN "gitea_oauth_refresh_token" TEXT;
ALTER TABLE "users" ADD COLUMN "gitea_oauth_expires_at" TIMESTAMP(3);
