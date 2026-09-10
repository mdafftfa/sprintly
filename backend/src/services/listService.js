// src/services/listService.js
const prisma = require("../config/prisma");
const permissionService = require("../services/permissionService");
const ApiError = require("../utils/apiError");

async function create(boardId, userId, { title }) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireMembership(userId, workspaceId);

  const maxPos = await prisma.list.aggregate({
    where: { boardId },
    _max: { position: true },
  });

  return prisma.list.create({
    data: {
      title,
      boardId,
      position: (maxPos._max.position ?? -1) + 1,
    },
  });
}

async function update(listId, userId, data) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
  await permissionService.requireMembership(userId, workspaceId);
  const { title, position } = data;
  return prisma.list.update({
    where: { id: listId },
    data: {
      ...(title !== undefined && { title }),
      ...(position !== undefined && { position }),
    },
  });
}

async function remove(listId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
  // Hapus list = ikut menghapus SEMUA card di dalamnya (cascade). Ini aksi
  // destruktif setara hapus board, jadi standarnya disamakan: wajib admin/owner,
  // bukan sembarang member (sebelumnya cuma requireMembership — celah).
  await permissionService.requireAdmin(userId, workspaceId);
  await prisma.list.delete({ where: { id: listId } });
}

module.exports = { create, update, remove };
