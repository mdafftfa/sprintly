-- CreateTable
CREATE TABLE "docs" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "parent_id" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMP(3),
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "docs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "docs_workspace_id_parent_id_position_idx"
    ON "docs"("workspace_id", "parent_id", "position");
CREATE INDEX "docs_workspace_id_deleted_at_idx"
    ON "docs"("workspace_id", "deleted_at");

-- AddForeignKey
ALTER TABLE "docs" ADD CONSTRAINT "docs_workspace_id_fkey"
    FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "docs" ADD CONSTRAINT "docs_parent_id_fkey"
    FOREIGN KEY ("parent_id") REFERENCES "docs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "docs" ADD CONSTRAINT "docs_created_by_id_fkey"
    FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;