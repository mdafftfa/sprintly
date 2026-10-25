// src/services/boardService.js
const prisma = require("../config/prisma");
const permissionService = require("../services/permissionService");
const ApiError = require("../utils/apiError");

async function listByWorkspace(workspaceId, userId) {
  await permissionService.requireMembership(userId, workspaceId);
  return prisma.board.findMany({
    // Board yang diarsipkan tidak muncul di dashboard; daftarnya ada di
    // GET /workspaces/:id/archive dan bisa dipulihkan dari sana.
    where: { workspaceId, archivedAt: null },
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

  const board = await prisma.board.findUnique({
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
          cards: {
            // Card yang diarsipkan tidak ikut dikirim ke board.
            where: { archivedAt: null },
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

  // Board terarsip diperlakukan seperti tidak ada: halaman board tidak bisa
  // dibuka sampai dipulihkan dari daftar arsip.
  if (!board || board.archivedAt) return null;
  return board;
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

// Arsip = soft delete. Baris tidak dihapus, jadi kolom, card, dan riwayatnya
// bisa dipulihkan kapan saja dari modal Arsip di dashboard.
async function archive(boardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireAdmin(userId, workspaceId);
  return prisma.board.update({
    where: { id: boardId },
    data: { archivedAt: new Date() },
  });
}

async function restore(boardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireAdmin(userId, workspaceId);
  return prisma.board.update({
    where: { id: boardId },
    data: { archivedAt: null },
  });
}

// Hapus permanen (purge) — hanya dipakai dari modal Arsip, setelah user
// mengonfirmasi bahwa isinya memang tidak dibutuhkan lagi.
async function remove(boardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireAdmin(userId, workspaceId);
  await prisma.board.delete({ where: { id: boardId } });
}

module.exports = {
  listByWorkspace,
  create,
  getById,
  update,
  archive,
  restore,
  remove,
};
