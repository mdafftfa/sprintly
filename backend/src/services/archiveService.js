// src/services/archiveService.js
const prisma = require("../config/prisma");
const permissionService = require("./permissionService");

/**
 * Daftar isi arsip sebuah workspace: board dan card yang di-soft-delete.
 *
 * Card yang board-nya ikut diarsipkan tidak dimunculkan di daftar card —
 * keduanya pulih bersama saat board dipulihkan, jadi menampilkannya dua kali
 * hanya bikin bingung.
 */
async function listForWorkspace(workspaceId, userId) {
  await permissionService.requireMembership(userId, workspaceId);

  const [boards, cards] = await Promise.all([
    prisma.board.findMany({
      where: { workspaceId, archivedAt: { not: null } },
      select: {
        id: true,
        title: true,
        color: true,
        archivedAt: true,
        _count: { select: { lists: true } },
      },
      orderBy: { archivedAt: "desc" },
    }),
    prisma.card.findMany({
      where: {
        archivedAt: { not: null },
        list: { board: { workspaceId, archivedAt: null } },
      },
      select: {
        id: true,
        title: true,
        archivedAt: true,
        list: {
          select: {
            title: true,
            board: { select: { id: true, title: true } },
          },
        },
      },
      orderBy: { archivedAt: "desc" },
    }),
  ]);

  return { boards, cards };
}

module.exports = { listForWorkspace };
