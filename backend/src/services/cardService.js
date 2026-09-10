// src/services/cardService.js
const prisma = require("../config/prisma");
const permissionService = require("../services/permissionService");
const ApiError = require("../utils/apiError");

async function create(listId, userId, data) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
  await permissionService.requireMembership(userId, workspaceId);

  const maxPos = await prisma.card.aggregate({
    where: { listId },
    _max: { position: true },
  });

  const card = await prisma.card.create({
    data: {
      title: data.title,
      description: data.description,
      priority: data.priority || "normal",
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      listId,
      position: (maxPos._max.position ?? -1) + 1,
    },
  });

  // Create activity log
  await prisma.activityLog.create({
    data: {
      cardId: card.id,
      userId,
      action: "card_created",
      metadata: { title: card.title },
    },
  });

  return card;
}

async function getById(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const card = await prisma.card.findUnique({
    where: { id: cardId },
    include: {
      list: { select: { id: true, title: true, boardId: true } },
      labels: { include: { label: true } },
      assignees: {
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
        },
      },
      giteaLinks: true,
      checklistItems: { orderBy: { position: "asc" } },
    },
  });

  if (!card) throw ApiError.notFound("Card not found");
  return card;
}

async function update(cardId, userId, data) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const { title, description, priority, dueDate, position, listId } = data;
  const card = await prisma.card.update({
    where: { id: cardId },
    data: {
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(priority !== undefined && { priority }),
      ...(dueDate !== undefined && {
        dueDate: dueDate ? new Date(dueDate) : null,
      }),
      ...(position !== undefined && { position }),
      ...(listId !== undefined && { listId }),
    },
  });

  await prisma.activityLog.create({
    data: { cardId, userId, action: "card_updated", metadata: data },
  });

  return card;
}

async function remove(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  await prisma.card.delete({ where: { id: cardId } });
}

async function addLabel(cardId, userId, labelId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  return prisma.cardLabel.create({
    data: { cardId, labelId },
  });
}

async function removeLabel(cardId, userId, labelId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  await prisma.cardLabel.delete({
    where: { cardId_labelId: { cardId, labelId } },
  });
}

async function addAssignee(cardId, userId, assigneeUserId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  return prisma.cardAssignment.create({
    data: { cardId, userId: assigneeUserId },
  });
}

async function removeAssignee(cardId, userId, assigneeUserId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  await prisma.cardAssignment.delete({
    where: { cardId_userId: { cardId, userId: assigneeUserId } },
  });
}

/**
 * Ambil riwayat aktivitas sebuah card (dibuat, diedit, komentar, event dari
 * webhook Gitea, dll), terbaru duluan — buat ditampilkan sebagai timeline.
 */
async function listActivity(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  return prisma.activityLog.findMany({
    where: { cardId },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
  });
}

async function addChecklistItem(cardId, userId, content) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const maxPos = await prisma.checklistItem.aggregate({
    where: { cardId },
    _max: { position: true },
  });

  return prisma.checklistItem.create({
    data: {
      cardId,
      content,
      position: (maxPos._max.position ?? -1) + 1,
    },
  });
}

async function updateChecklistItem(cardId, userId, itemId, data) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const item = await prisma.checklistItem.findUnique({ where: { id: itemId } });
  if (!item || item.cardId !== cardId)
    throw ApiError.notFound("Checklist item not found");

  const { content, isDone } = data;
  return prisma.checklistItem.update({
    where: { id: itemId },
    data: {
      ...(content !== undefined && { content }),
      ...(isDone !== undefined && { isDone }),
    },
  });
}

async function removeChecklistItem(cardId, userId, itemId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const item = await prisma.checklistItem.findUnique({ where: { id: itemId } });
  if (!item || item.cardId !== cardId)
    throw ApiError.notFound("Checklist item not found");

  await prisma.checklistItem.delete({ where: { id: itemId } });
}

module.exports = {
  create,
  getById,
  update,
  remove,
  addLabel,
  removeLabel,
  addAssignee,
  removeAssignee,
  listActivity,
  addChecklistItem,
  updateChecklistItem,
  removeChecklistItem,
};
