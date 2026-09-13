-- CreateTable
CREATE TABLE "list_checklist_items" (
    "id" TEXT NOT NULL,
    "list_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "is_done" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "gitea_issue_id" INTEGER,
    "gitea_repo_owner" TEXT,
    "gitea_repo_name" TEXT,
    "gitea_issue_title" TEXT,
    "gitea_issue_state" TEXT,
    "last_synced_at" TIMESTAMP(3),
    "auto_done_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "list_checklist_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "list_checklist_refs" (
    "id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "issue_number" INTEGER NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'commit',
    "ref_key" TEXT NOT NULL,
    "message" TEXT,
    "author" TEXT,
    "url" TEXT,
    "branch" TEXT,
    "push_event_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "list_checklist_refs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "list_checklist_items_list_id_idx" ON "list_checklist_items"("list_id");

-- CreateIndex
CREATE INDEX "list_checklist_items_issue_idx" ON "list_checklist_items"("gitea_repo_owner", "gitea_repo_name", "gitea_issue_id");

-- CreateIndex
CREATE INDEX "list_checklist_refs_item_id_idx" ON "list_checklist_refs"("item_id");

-- CreateIndex
CREATE UNIQUE INDEX "list_checklist_refs_unique_ref" ON "list_checklist_refs"("item_id", "source", "ref_key");

-- AddForeignKey
ALTER TABLE "list_checklist_items" ADD CONSTRAINT "list_checklist_items_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "list_checklist_refs" ADD CONSTRAINT "list_checklist_refs_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "list_checklist_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "list_checklist_refs" ADD CONSTRAINT "list_checklist_refs_push_event_id_fkey" FOREIGN KEY ("push_event_id") REFERENCES "gitea_push_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;
