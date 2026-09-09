/*
  Warnings:

  - A unique constraint covering the columns `[gitea_oauth_id]` on the table `users` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "users" ADD COLUMN     "gitea_oauth_id" TEXT,
ALTER COLUMN "password_hash" DROP NOT NULL;

-- AlterTable
ALTER TABLE "workspace_members" ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'accepted';

-- CreateTable
CREATE TABLE "gitea_push_events" (
    "id" TEXT NOT NULL,
    "repo_owner" TEXT NOT NULL,
    "repo_name" TEXT NOT NULL,
    "branch" TEXT NOT NULL,
    "pusher_name" TEXT,
    "commits" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gitea_push_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "gitea_push_events_repo_owner_repo_name_idx" ON "gitea_push_events"("repo_owner", "repo_name");

-- CreateIndex
CREATE UNIQUE INDEX "users_gitea_oauth_id_key" ON "users"("gitea_oauth_id");
