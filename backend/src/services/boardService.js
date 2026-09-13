// src/services/boardService.js
const prisma = require("../config/prisma");
const permissionService = require("../services/permissionService");
const ApiError = require("../utils/apiError");

async function listByWorkspace(workspaceId, userId) {
  await permissionService.requireMembership(userId, workspaceId);
  return prisma.board.findMany({
    where: { workspaceId },
    include: {
      _count: { select: { lists: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

async function create(workspaceId, userId, { title, color }) {
  await permissionService.requireMembership(userId, workspaceId);
  return prisma.board.create({
    data: { title, color, workspaceId },
  });
}

async function getById(boardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireMembership(userId, workspaceId);

  return prisma.board.findUnique({
    where: { id: boardId },
    include: {
      labels: true,
      // Repo Gitea workspace dibawa sekalian supaya kolom bisa kasih tahu
      // issue-nya berasal dari repo mana (dan kalau belum terhubung).
      workspace: {
        select: { giteaRepoOwner: true, giteaRepoName: true },
      },
      lists: {
        orderBy: { position: "asc" },
        include: {
          // Checklist level list (kolom) — dibawa sekalian di payload board
          // supaya kolom nggak perlu request terpisah saat render.
          checklistItems: { orderBy: { position: "asc" } },
          cards: {
            orderBy: { position: "asc" },
            include: {
              labels: { include: { label: true } },
              assignees: {
                include: {
                  user: { select: { id: true, name: true, avatarUrl: true } },
                },
              },
              checklistItems: { select: { isDone: true } },
              _count: { select: { comments: true, giteaLinks: true } },
            },
          },
        },
      },
    },
  });
}

async function update(boardId, userId, data) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireAdmin(userId, workspaceId);
  const { title, color } = data;
  return prisma.board.update({
    where: { id: boardId },
    data: {
      ...(title !== undefined && { title }),
      ...(color !== undefined && { color }),
    },
  });
}

async function remove(boardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireAdmin(userId, workspaceId);
  await prisma.board.delete({ where: { id: boardId } });
}

module.exports = { listByWorkspace, create, getById, update, remove };
