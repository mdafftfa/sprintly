// src/services/labelService.js
const prisma = require('../config/prisma');
const permissionService = require('../services/permissionService');
const ApiError = require('../utils/apiError');

async function listByBoard(boardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireMembership(userId, workspaceId);
  return prisma.label.findMany({ where: { boardId } });
}

async function create(boardId, userId, { name, color }) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireAdmin(userId, workspaceId);
  return prisma.label.create({ data: { name, color, boardId } });
}

async function update(labelId, userId, data) {
  const label = await prisma.label.findUnique({ where: { id: labelId } });
  if (!label) throw ApiError.notFound('Label not found');
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(label.boardId);
  await permissionService.requireAdmin(userId, workspaceId);
  const { name, color } = data;
  return prisma.label.update({
    where: { id: labelId },
    data: {
      ...(name !== undefined && { name }),
      ...(color !== undefined && { color }),
    },
  });
}

async function remove(labelId, userId) {
  const label = await prisma.label.findUnique({ where: { id: labelId } });
  if (!label) throw ApiError.notFound('Label not found');
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(label.boardId);
  await permissionService.requireAdmin(userId, workspaceId);
  await prisma.label.delete({ where: { id: labelId } });
}

module.exports = { listByBoard, create, update, remove };
