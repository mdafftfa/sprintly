// src/services/listService.js
const prisma = require("../config/prisma");
const permissionService = require("../services/permissionService");
const giteaService = require("../services/giteaService");
const ApiError = require("../utils/apiError");

async function create(boardId, userId, { title }) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireMembership(userId, workspaceId);

  const maxPos = await prisma.list.aggregate({
    where: { boardId },
    _max: { position: true },
  });

  return prisma.list.create({
    data: {
      title,
      boardId,
      position: (maxPos._max.position ?? -1) + 1,
    },
  });
}

async function update(listId, userId, data) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
  await permissionService.requireMembership(userId, workspaceId);
  const { title, position } = data;
  return prisma.list.update({
    where: { id: listId },
    data: {
      ...(title !== undefined && { title }),
      ...(position !== undefined && { position }),
    },
  });
}

async function remove(listId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
  // Hapus list = ikut menghapus SEMUA card di dalamnya (cascade). Ini aksi
  // destruktif setara hapus board, jadi standarnya disamakan: wajib admin/owner,
  // bukan sembarang member (sebelumnya cuma requireMembership — celah).
  await permissionService.requireAdmin(userId, workspaceId);
  await prisma.list.delete({ where: { id: listId } });
}

// --- Checklist level list (kolom board) ---------------------------------
// Beda dari checklist card: ini nempel ke LIST, dan tiap item boleh ditautkan
// ke satu issue Gitea (auto-done saat ada commit/PR yang menyebut issue itu).

async function listChecklist(listId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
  await permissionService.requireMembership(userId, workspaceId);
  return prisma.listChecklistItem.findMany({
    where: { listId },
    orderBy: { position: "asc" },
  });
}

async function addChecklistItem(listId, userId, { content, giteaIssueId }) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
  await permissionService.requireMembership(userId, workspaceId);

  // Kalau item langsung ditautkan ke issue, ambil title/state-nya dari Gitea
  // sekarang juga supaya UI nggak perlu fetch terpisah.
  const issueLink =
    giteaIssueId != null
      ? await giteaService.fetchIssueForList(listId, userId, giteaIssueId)
      : {};

  const maxPos = await prisma.listChecklistItem.aggregate({
    where: { listId },
    _max: { position: true },
  });

  return prisma.listChecklistItem.create({
    data: {
      listId,
      content,
      position: (maxPos._max.position ?? -1) + 1,
      ...issueLink,
    },
  });
}

async function updateChecklistItem(listId, userId, itemId, data) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
  await permissionService.requireMembership(userId, workspaceId);

  const item = await prisma.listChecklistItem.findUnique({
    where: { id: itemId },
  });
  if (!item || item.listId !== listId)
    throw ApiError.notFound("Checklist item not found");

  const patch = {};

  if (data.content !== undefined) patch.content = data.content;
  if (data.isDone !== undefined) {
    patch.isDone = data.isDone;
    // Dibalik jadi belum selesai = bukan hasil auto-done lagi.
    if (!data.isDone) patch.autoDoneAt = null;
  }

  // giteaIssueId: null = lepas tautan, angka = tautkan (atau ganti) issue.
  if (data.giteaIssueId !== undefined) {
    if (data.giteaIssueId === null) {
      Object.assign(patch, {
        giteaIssueId: null,
        giteaRepoOwner: null,
        giteaRepoName: null,
        giteaIssueTitle: null,
        giteaIssueState: null,
        lastSyncedAt: null,
      });
    } else {
      Object.assign(
        patch,
        await giteaService.fetchIssueForList(listId, userId, data.giteaIssueId),
      );
    }
  }

  return prisma.listChecklistItem.update({ where: { id: itemId }, data: patch });
}

async function removeChecklistItem(listId, userId, itemId) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
  await permissionService.requireMembership(userId, workspaceId);

  const item = await prisma.listChecklistItem.findUnique({
    where: { id: itemId },
  });
  if (!item || item.listId !== listId)
    throw ApiError.notFound("Checklist item not found");

  await prisma.listChecklistItem.delete({ where: { id: itemId } });
}

async function pushTracker(listId, userId) {
  return giteaService.listPushTrackerForList(listId, userId);
}

module.exports = {
  create,
  update,
  remove,
  listChecklist,
  addChecklistItem,
  updateChecklistItem,
  removeChecklistItem,
  pushTracker,
};
