// src/services/impactService.js
const prisma = require("../config/prisma");
const permissionService = require("../services/permissionService");
const ApiError = require("../utils/apiError");

/**
 * Ringkasan "dampak" sebuah aksi destruktif / putus-koneksi, dipakai frontend
 * buat menampilkan peringatan yang spesifik ("X kolom, Y card, Z tautan issue")
 * sesaat sebelum user menekan tombol konfirmasi.
 *
 * Semua query di sini read-only dan murah (COUNT saja), jadi aman dipanggil
 * tepat sebelum dialog konfirmasi muncul. Angka-nya dihitung live, bukan dari
 * data dashboard yang bisa sudah basi.
 */

async function forWorkspace(workspaceId, userId) {
  await permissionService.requireAdmin(userId, workspaceId);

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { giteaRepoOwner: true, giteaRepoName: true },
  });
  if (!workspace) throw ApiError.notFound("Workspace not found");

  // Filter untuk List berdasarkan workspace pemiliknya — dipakai berulang di
  // query turunan (list / card / link / checklist item).
  const listFilter = { board: { workspaceId } };

  const [boards, lists, cards, members, linkedIssues, linkedChecklistItems] =
    await Promise.all([
      prisma.board.count({ where: { workspaceId } }),
      prisma.list.count({ where: listFilter }),
      prisma.card.count({ where: { list: listFilter } }),
      prisma.workspaceMember.count({ where: { workspaceId } }),
      prisma.giteaLink.count({ where: { card: { list: listFilter } } }),
      prisma.listChecklistItem.count({
        where: { list: listFilter, giteaIssueId: { not: null } },
      }),
    ]);

  return {
    boards,
    lists,
    cards,
    members,
    linkedIssues,
    linkedChecklistItems,
    giteaRepo: workspace.giteaRepoOwner
      ? `${workspace.giteaRepoOwner}/${workspace.giteaRepoName}`
      : null,
  };
}

async function forBoard(boardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireAdmin(userId, workspaceId);

  const [lists, cards, linkedIssues, linkedChecklistItems] = await Promise.all([
    prisma.list.count({ where: { boardId } }),
    // Card terarsip tidak ikut dihitung: yang hilang saat board dihapus
    // permanen memang seluruhnya, tapi angka di peringatan arsip sebaiknya
    // mencerminkan isi board yang terlihat.
    prisma.card.count({ where: { list: { boardId }, archivedAt: null } }),
    prisma.giteaLink.count({ where: { card: { list: { boardId } } } }),
    prisma.listChecklistItem.count({
      where: { list: { boardId }, giteaIssueId: { not: null } },
    }),
  ]);

  return { lists, cards, linkedIssues, linkedChecklistItems };
}

/**
 * Dampak memutuskan akun Gitea (PAT) milik user, dihitung dari semua workspace
 * yang dia ikuti — baik sebagai owner maupun member aktif.
 */
async function forUserGitea(userId) {
  const workspaces = await prisma.workspace.findMany({
    where: {
      OR: [
        { ownerId: userId },
        { members: { some: { userId, status: "accepted" } } },
      ],
    },
    select: { id: true, giteaRepoOwner: true },
  });

  const listFilter = {
    board: { workspaceId: { in: workspaces.map((w) => w.id) } },
  };

  const [linkedIssues, linkedChecklistItems] = await Promise.all([
    prisma.giteaLink.count({ where: { card: { list: listFilter } } }),
    prisma.listChecklistItem.count({
      where: { list: listFilter, giteaIssueId: { not: null } },
    }),
  ]);

  return {
    linkedIssues,
    linkedChecklistItems,
    workspacesWithRepo: workspaces.filter((w) => w.giteaRepoOwner).length,
  };
}

module.exports = { forWorkspace, forBoard, forUserGitea };
