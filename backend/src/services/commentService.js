// src/services/commentService.js
const prisma = require('../config/prisma');
const permissionService = require('../services/permissionService');
const ApiError = require('../utils/apiError');

async function listByCard(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  return prisma.comment.findMany({
    where: { cardId },
    orderBy: { createdAt: 'asc' },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
  });
}

async function create(cardId, userId, { content }) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  const comment = await prisma.comment.create({
    data: { content, cardId, userId },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
  });

  await prisma.activityLog.create({
    data: { cardId, userId, action: 'comment_added' },
  });

  return comment;
}

async function remove(commentId, userId) {
  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment) throw ApiError.notFound('Comment not found');
  const workspaceId = await permissionService.getWorkspaceIdFromCard(comment.cardId);
  await permissionService.requireMembership(userId, workspaceId);
  await prisma.comment.delete({ where: { id: commentId } });
}

module.exports = { listByCard, create, remove };
