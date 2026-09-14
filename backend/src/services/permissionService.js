// src/services/permissionService.js
const prisma = require("../config/prisma");
const ApiError = require("../utils/apiError");

/**
 * Get a user's role in a workspace. Throws 403 if not a member.
 * Returns one of: 'owner', 'admin', 'member'.
 */
async function getUserRoleInWorkspace(userId, workspaceId) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: { members: { where: { userId } } },
  });

  if (!workspace) {
    throw ApiError.notFound("Workspace not found");
  }

  if (workspace.ownerId === userId) return "owner";
  const membership = workspace.members[0];
  if (!membership || membership.status !== "accepted") {
    throw ApiError.forbidden("You are not a member of this workspace");
  }
  return membership.role;
}

/**
 * Ensure user is at least a member of the workspace.
 */
async function requireMembership(userId, workspaceId) {
  return getUserRoleInWorkspace(userId, workspaceId);
}

/**
 * Ensure user is owner or admin.
 */
async function requireAdmin(userId, workspaceId) {
  const role = await getUserRoleInWorkspace(userId, workspaceId);
  if (role === "member") {
    throw ApiError.forbidden("Admin or owner access required");
  }
  return role;
}

/**
 * Ensure user owns the board's workspace (owner only).
 */
async function requireWorkspaceOwner(userId, boardId) {
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { workspaceId: true },
  });
  if (!board) throw ApiError.notFound("Board not found");
  const role = await getUserRoleInWorkspace(userId, board.workspaceId);
  if (role !== "owner") {
    throw ApiError.forbidden("Only workspace owner can perform this action");
  }
  return board;
}

/**
 * Resolve workspaceId from board or list.
 */
async function getWorkspaceIdFromBoard(boardId) {
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { workspaceId: true },
  });
  if (!board) throw ApiError.notFound("Board not found");
  return board.workspaceId;
}

async function getWorkspaceIdFromList(listId) {
  const list = await prisma.list.findUnique({
    where: { id: listId },
    select: { boardId: true },
  });
  if (!list) throw ApiError.notFound("List not found");
  return getWorkspaceIdFromBoard(list.boardId);
}

async function getWorkspaceIdFromCard(cardId) {
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    select: { list: { select: { boardId: true } } },
  });
  if (!card) throw ApiError.notFound("Card not found");
  return getWorkspaceIdFromBoard(card.list.boardId);
}

module.exports = {
  getUserRoleInWorkspace,
  requireMembership,
  requireAdmin,
  requireWorkspaceOwner,
  getWorkspaceIdFromBoard,
  getWorkspaceIdFromList,
  getWorkspaceIdFromCard,
};
