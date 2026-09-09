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

/**
 * Ambil daftar member workspace beserta info user (untuk modal "Kelola Member").
 */
async function listMembers(workspaceId, userId) {
  await permissionService.requireMembership(userId, workspaceId);

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      owner: { select: { id: true, name: true, email: true, avatarUrl: true } },
      members: {
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
        orderBy: { joinedAt: "asc" },
      },
    },
  });
  if (!workspace) throw ApiError.notFound("Workspace not found");

  // Owner selalu punya baris WorkspaceMember juga (dibuat otomatis saat
  // workspace dibuat), tapi sudah ditampilkan terpisah lewat field `owner`.
  // Buang dari daftar `members` supaya tidak muncul dobel di UI.
  workspace.members = workspace.members.filter(
    (m) => m.userId !== workspace.ownerId,
  );

  return workspace;
}

/**
 * Undang user yang SUDAH punya akun (dicari via email) untuk join workspace.
 * Hanya owner/admin yang boleh invite. Tidak ada email invite link — user
 * yang diundang harus sudah register duluan.
 */
async function inviteMember(workspaceId, userId, { email, role }) {
  await permissionService.requireAdmin(userId, workspaceId);

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });
  if (!workspace) throw ApiError.notFound("Workspace not found");

  const targetUser = await prisma.user.findUnique({ where: { email } });
  if (!targetUser) {
    throw ApiError.notFound(
      "User dengan email tersebut belum terdaftar. Minta dia register dulu, baru bisa diundang.",
    );
  }

  if (targetUser.id === workspace.ownerId) {
    throw ApiError.conflict("User ini sudah menjadi owner workspace");
  }

  const existing = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: targetUser.id } },
  });
  if (existing) {
    throw ApiError.conflict("User ini sudah menjadi member workspace");
  }

  return prisma.workspaceMember.create({
    data: {
      workspaceId,
      userId: targetUser.id,
      role: role === "admin" ? "admin" : "member",
    },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
    },
  });
}

/**
 * Keluarkan member dari workspace. Owner/admin bisa keluarkan orang lain;
 * seorang member juga boleh keluarkan dirinya sendiri (leave workspace).
 * Owner workspace tidak bisa dikeluarkan (harus transfer/hapus workspace dulu).
 */
async function removeMember(workspaceId, userId, targetUserId) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });
  if (!workspace) throw ApiError.notFound("Workspace not found");

  if (targetUserId === workspace.ownerId) {
    throw ApiError.forbidden("Owner tidak bisa dikeluarkan dari workspace");
  }

  if (userId !== targetUserId) {
    await permissionService.requireAdmin(userId, workspaceId);
  } else {
    await permissionService.requireMembership(userId, workspaceId);
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
  });
  if (!membership) throw ApiError.notFound("Membership not found");

  await prisma.workspaceMember.delete({
    where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
  });
}

module.exports = {
  listForUser,
  create,
  update,
  remove,
  getWorkspaceOrThrow,
  listMembers,
  inviteMember,
  removeMember,
};
