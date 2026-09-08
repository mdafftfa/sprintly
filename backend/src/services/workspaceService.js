// src/services/workspaceService.js  (fixed imports)
const prisma = require("../config/prisma");
const permissionService = require("./permissionService");
const ApiError = require("../utils/apiError");

async function listForUser(userId) {
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId },
    include: {
      workspace: {
        include: {
          _count: { select: { boards: true, members: true } },
          boards: {
            include: { _count: { select: { lists: true } } },
            orderBy: { createdAt: "asc" },
          },
          owner: { select: { id: true, name: true } },
        },
      },
    },
  });

  const owned = await prisma.workspace.findMany({
    where: { ownerId: userId },
    include: {
      _count: { select: { boards: true, members: true } },
      boards: {
        include: { _count: { select: { lists: true } } },
        orderBy: { createdAt: "asc" },
      },
      owner: { select: { id: true, name: true } },
    },
  });

  const membershipWorkspaces = memberships.map((m) => ({
    ...m.workspace,
    role: m.role,
  }));

  const ownedWorkspaces = owned.map((w) => ({ ...w, role: "owner" }));

  const seen = new Set();
  return [...ownedWorkspaces, ...membershipWorkspaces].filter((w) => {
    if (seen.has(w.id)) return false;
    seen.add(w.id);
    return true;
  });
}

async function create(userId, { name, description }) {
  return prisma.workspace.create({
    data: {
      name,
      description,
      ownerId: userId,
      members: {
        create: { userId, role: "owner" },
      },
    },
  });
}

async function update(workspaceId, userId, data) {
  await permissionService.requireAdmin(userId, workspaceId);
  const { name, description } = data;
  return prisma.workspace.update({
    where: { id: workspaceId },
    data: {
      ...(name !== undefined && { name }),
      ...(description !== undefined && { description }),
    },
  });
}

async function remove(workspaceId, userId) {
  const role = await permissionService.getUserRoleInWorkspace(
    userId,
    workspaceId,
  );
  if (role !== "owner") {
    throw ApiError.forbidden("Only owner can delete workspace");
  }
  await prisma.workspace.delete({ where: { id: workspaceId } });
}

async function getWorkspaceOrThrow(workspaceId) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: { owner: { select: { id: true, name: true, email: true } } },
  });
  if (!ws) throw ApiError.notFound("Workspace not found");
  return ws;
}

module.exports = { listForUser, create, update, remove, getWorkspaceOrThrow };
