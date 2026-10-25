// src/services/workspaceService.js  (fixed imports)
const prisma = require("../config/prisma");
const permissionService = require("./permissionService");
const ApiError = require("../utils/apiError");

async function listForUser(userId) {
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId, status: "accepted" },
    include: {
      workspace: {
        include: {
          // Board terarsip tidak dihitung dan tidak dikirim ke dashboard;
          // daftarnya ada di modal Arsip.
          _count: {
            select: { boards: { where: { archivedAt: null } }, members: true },
          },
          boards: {
            where: { archivedAt: null },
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
      _count: {
        select: { boards: { where: { archivedAt: null } }, members: true },
      },
      boards: {
        where: { archivedAt: null },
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
 * Hubungkan workspace ke satu repo Gitea (satu workspace = satu repo).
 * Webhook langsung didaftarkan saat ini juga (bukan nunggu card pertama
 * di-link), pakai PAT admin yang lagi request.
 */
async function connectGiteaRepo(workspaceId, userId, { owner, repo }) {
  await permissionService.requireAdmin(userId, workspaceId);

  // Lazy require biar nggak circular dependency (giteaService juga bisa
  // butuh workspaceService suatu saat).
  const giteaService = require("./giteaService");
  const { client } = await giteaService.getClientForUser(userId);

  // Validasi repo beneran ada & bisa diakses PAT user ini sebelum disimpan.
  try {
    await client.getRepo(owner, repo);
  } catch (err) {
    throw ApiError.badRequest(
      `Repo ${owner}/${repo} tidak ditemukan atau tidak bisa diakses dengan PAT kamu.`,
    );
  }

  const workspace = await prisma.workspace.update({
    where: { id: workspaceId },
    data: { giteaRepoOwner: owner, giteaRepoName: repo },
  });

  const webhook = await giteaService.ensureWebhookRegistered(
    client,
    owner,
    repo,
  );

  return { workspace, webhook };
}

async function disconnectGiteaRepo(workspaceId, userId) {
  await permissionService.requireAdmin(userId, workspaceId);
  return prisma.workspace.update({
    where: { id: workspaceId },
    data: { giteaRepoOwner: null, giteaRepoName: null },
  });
}

/**
 * Ambil daftar member workspace beserta info user (untuk modal "Kelola Member").
 */
/**
 * Cari user terdaftar yang belum jadi member/invited di workspace ini, buat
 * autocomplete di form invite. Match ke name ATAU email, case-insensitive.
 */
async function searchInvitableUsers(workspaceId, userId, query) {
  await permissionService.requireAdmin(userId, workspaceId);

  const q = (query || "").trim();
  if (q.length < 2) return []; // hindari query kosong/1 huruf yang hasilnya kebanyakan

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: { members: { select: { userId: true } } },
  });
  if (!workspace) throw ApiError.notFound("Workspace not found");

  const excludeIds = [
    workspace.ownerId,
    ...workspace.members.map((m) => m.userId),
  ];

  return prisma.user.findMany({
    where: {
      id: { notIn: excludeIds },
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ],
    },
    select: { id: true, name: true, email: true, avatarUrl: true },
    take: 8,
    orderBy: { name: "asc" },
  });
}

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
    (m) => m.userId !== workspace.ownerId && m.status === "accepted",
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
    if (existing.status === "declined") {
      return prisma.workspaceMember.update({
        where: { id: existing.id },
        data: {
          role: role === "admin" ? "admin" : "member",
          status: "pending",
          invitedById: userId,
          joinedAt: new Date(),
        },
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
      });
    }
    throw ApiError.conflict(
      existing.status === "pending"
        ? "User ini sudah diundang dan masih menunggu konfirmasi"
        : "User ini sudah menjadi member workspace",
    );
  }

  return prisma.workspaceMember.create({
    data: {
      workspaceId,
      userId: targetUser.id,
      role: role === "admin" ? "admin" : "member",
      status: "pending",
      invitedById: userId,
    },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
    },
  });
}

/**
 * Daftar undangan workspace yang masih pending buat user yang sedang login —
 * ditampilkan sebagai notifikasi/list undangan masuk.
 */
async function listMyPendingInvites(userId) {
  return prisma.workspaceMember.findMany({
    where: { userId, status: "pending" },
    include: {
      workspace: {
        select: {
          id: true,
          name: true,
          description: true,
          owner: { select: { name: true } },
        },
      },
    },
    orderBy: { joinedAt: "desc" },
  });
}

async function acceptInvite(membershipId, userId) {
  const membership = await prisma.workspaceMember.findUnique({
    where: { id: membershipId },
    include: {
      user: { select: { name: true } },
      workspace: { select: { name: true } },
    },
  });
  if (!membership || membership.userId !== userId) {
    throw ApiError.notFound("Undangan tidak ditemukan");
  }
  if (membership.status !== "pending") {
    throw ApiError.conflict("Undangan ini sudah diproses sebelumnya");
  }
  const updated = await prisma.workspaceMember.update({
    where: { id: membershipId },
    data: { status: "accepted" },
    include: { workspace: { select: { id: true, name: true } } },
  });
  if (membership.invitedById) {
    await prisma.notification.create({
      data: {
        userId: membership.invitedById,
        type: "workspace_invite_accepted",
        title: "Undangan workspace diterima",
        message: `${membership.user.name} menerima undangan workspace ${membership.workspace.name}`,
      },
    });
  }
  return updated;
}

async function declineInvite(membershipId, userId) {
  const membership = await prisma.workspaceMember.findUnique({
    where: { id: membershipId },
    include: {
      user: { select: { name: true } },
      workspace: { select: { name: true } },
    },
  });
  if (!membership || membership.userId !== userId) {
    throw ApiError.notFound("Undangan tidak ditemukan");
  }
  if (membership.status !== "pending") {
    throw ApiError.conflict("Undangan ini sudah diproses sebelumnya");
  }
  await prisma.workspaceMember.update({
    where: { id: membershipId },
    data: { status: "declined" },
  });
  if (membership.invitedById) {
    await prisma.notification.create({
      data: {
        userId: membership.invitedById,
        type: "workspace_invite_declined",
        title: "Undangan workspace ditolak",
        message: `${membership.user.name} menolak undangan workspace ${membership.workspace.name}`,
      },
    });
  }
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

  // Hapus membership SEKALIGUS lepas semua assignment user ini di card mana pun
  // yang berada di workspace ini — kalau tidak, nama/avatar-nya masih nempel
  // di card walaupun dia sudah bukan member.
  await prisma.$transaction([
    prisma.cardAssignment.deleteMany({
      where: {
        userId: targetUserId,
        card: { list: { board: { workspaceId } } },
      },
    }),
    prisma.workspaceMember.delete({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
    }),
  ]);
}

module.exports = {
  listForUser,
  create,
  update,
  remove,
  getWorkspaceOrThrow,
  connectGiteaRepo,
  disconnectGiteaRepo,
  listMembers,
  searchInvitableUsers,
  inviteMember,
  removeMember,
  listMyPendingInvites,
  acceptInvite,
  declineInvite,
};
