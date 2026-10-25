// src/services/commentService.js
const prisma = require("../config/prisma");
const permissionService = require("../services/permissionService");
const notificationService = require("./notificationService");
const ApiError = require("../utils/apiError");

async function listByCard(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  return prisma.comment.findMany({
    where: { cardId },
    orderBy: { createdAt: "asc" },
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
    data: { cardId, userId, action: "comment_added" },
  });

  // Assignee card dikabari lewat lonceng; penulis komentar tidak dikirimi
  // notifikasi untuk komentarnya sendiri. Gagal kirim tidak membatalkan
  // komentar yang sudah tersimpan.
  try {
    await notificationService.createForCardComment({
      cardId,
      commenterId: userId,
      content,
    });
  } catch (err) {
    console.warn("[comment] notifikasi komentar gagal:", err.message);
  }

  return comment;
}

async function remove(commentId, userId) {
  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment) throw ApiError.notFound("Comment not found");
  const workspaceId = await permissionService.getWorkspaceIdFromCard(
    comment.cardId,
  );
  await permissionService.requireMembership(userId, workspaceId);

  // Sebelumnya requireMembership doang cukup buat hapus komentar — artinya
  // member A bisa hapus komentar member B. Sekarang dibatasi: cuma penulis
  // komentar itu sendiri, atau admin/owner workspace (buat moderasi), yang boleh.
  const isAuthor = comment.userId === userId;
  if (!isAuthor) {
    const role = await permissionService.getUserRoleInWorkspace(
      userId,
      workspaceId,
    );
    if (role !== "owner" && role !== "admin") {
      throw ApiError.forbidden(
        "Kamu cuma bisa menghapus komentar milikmu sendiri",
      );
    }
  }

  await prisma.comment.delete({ where: { id: commentId } });
}

module.exports = { listByCard, create, remove };
