// src/services/cardService.js
const prisma = require("../config/prisma");
const permissionService = require("../services/permissionService");
const notificationService = require("./notificationService");
const ApiError = require("../utils/apiError");
const { computeInsertOrder } = require("../utils/cardOrder");

async function create(listId, userId, data) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
  await permissionService.requireMembership(userId, workspaceId);

  const maxPos = await prisma.card.aggregate({
    where: { listId },
    _max: { position: true },
  });

  const card = await prisma.card.create({
    data: {
      title: data.title,
      description: data.description,
      priority: data.priority || "normal",
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      listId,
      position: (maxPos._max.position ?? -1) + 1,
    },
  });

  // Create activity log
  await prisma.activityLog.create({
    data: {
      cardId: card.id,
      userId,
      action: "card_created",
      metadata: { title: card.title },
    },
  });

  return card;
}

async function getById(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const card = await prisma.card.findUnique({
    where: { id: cardId },
    include: {
      list: { select: { id: true, title: true, boardId: true } },
      labels: { include: { label: true } },
      assignees: {
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
        },
      },
      giteaLinks: true,
      checklistItems: { orderBy: { position: "asc" } },
    },
  });

  if (!card) throw ApiError.notFound("Card not found");
  return card;
}

async function update(cardId, userId, data) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const current = await prisma.card.findUnique({
    where: { id: cardId },
    select: { listId: true, list: { select: { boardId: true } } },
  });
  if (!current) throw ApiError.notFound("Card not found");

  const { title, description, priority, dueDate, isDone, position, listId } =
    data;
  const targetListId = listId ?? current.listId;

  if (listId != null && listId !== current.listId) {
    const targetList = await prisma.list.findUnique({
      where: { id: listId },
      select: { boardId: true },
    });
    if (!targetList) throw ApiError.notFound("List tujuan tidak ditemukan");
    if (targetList.boardId !== current.list.boardId) {
      throw ApiError.badRequest(
        "List tujuan harus berada di board yang sama",
      );
    }
  }

  const isMove = position !== undefined || targetListId !== current.listId;

  let card;
  if (!isMove) {
    // Bukan perpindahan: perilaku sama seperti sebelumnya.
    card = await prisma.card.update({
      where: { id: cardId },
      data: {
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(priority !== undefined && { priority }),
        ...(dueDate !== undefined && {
          dueDate: dueDate ? new Date(dueDate) : null,
        }),
        ...(isDone !== undefined && {
          isDone,
          completedAt: isDone ? new Date() : null,
        }),
        ...(position !== undefined && { position }),
        ...(listId !== undefined && { listId }),
      },
    });
  } else {
    // Perpindahan: hitung ulang posisi seluruh sibling supaya tidak ada
    // posisi duplikat dan urutan setelah reload sama dengan hasil drag.
    card = await prisma.$transaction(async (tx) => {
      // Card terarsip tidak ikut dihitung ulang posisinya: dia tidak tampil di
      // board dan tidak boleh menahan urutan card aktif.
      const siblings = await tx.card.findMany({
        where: { listId: targetListId, archivedAt: null, NOT: { id: cardId } },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true, position: true },
      });

      const order = computeInsertOrder(
        siblings.map((sibling) => sibling.id),
        cardId,
        position,
      );

      const updatedCard = await tx.card.update({
        where: { id: cardId },
        data: {
          ...(title !== undefined && { title }),
          ...(description !== undefined && { description }),
          ...(priority !== undefined && { priority }),
          ...(dueDate !== undefined && {
            dueDate: dueDate ? new Date(dueDate) : null,
          }),
          ...(isDone !== undefined && {
            isDone,
            completedAt: isDone ? new Date() : null,
          }),
          listId: targetListId,
          position: order.indexOf(cardId),
        },
      });

      // Lewati card yang posisinya sudah benar — cuma nulis yang beneran geser,
      // biar nggak ada ratusan UPDATE sia-sia di list besar.
      const siblingPositions = new Map(
        siblings.map((sibling) => [sibling.id, sibling.position]),
      );
      for (let index = 0; index < order.length; index += 1) {
        const id = order[index];
        if (id === cardId) continue;
        if (siblingPositions.get(id) === index) continue;
        await tx.card.update({ where: { id }, data: { position: index } });
      }

      if (targetListId !== current.listId) {
        // Rapikan posisi card yang tersisa di list asal jadi 0..n-1.
        const sourceCards = await tx.card.findMany({
          where: { listId: current.listId, archivedAt: null, NOT: { id: cardId } },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
          select: { id: true, position: true },
        });
        for (let index = 0; index < sourceCards.length; index += 1) {
          const sourceCard = sourceCards[index];
          if (sourceCard.position === index) continue;
          await tx.card.update({
            where: { id: sourceCard.id },
            data: { position: index },
          });
        }
      }

      return updatedCard;
    });
  }

  await prisma.activityLog.create({
    data: { cardId, userId, action: "card_updated", metadata: data },
  });

  return card;
}

// Arsip = soft delete. Card hilang dari board tapi komentar, checklist, dan
// tautan issue-nya tetap tersimpan untuk dipulihkan.
async function archive(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const card = await prisma.card.update({
    where: { id: cardId },
    data: { archivedAt: new Date() },
  });

  await prisma.activityLog.create({
    data: {
      cardId,
      userId,
      action: "card_archived",
      metadata: { title: card.title },
    },
  });

  return card;
}

async function restore(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const card = await prisma.card.update({
    where: { id: cardId },
    data: { archivedAt: null },
  });

  await prisma.activityLog.create({
    data: {
      cardId,
      userId,
      action: "card_restored",
      metadata: { title: card.title },
    },
  });

  return card;
}

// Hapus permanen — hanya dari modal Arsip, setelah konfirmasi eksplisit.
async function remove(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  await prisma.card.delete({ where: { id: cardId } });
}

async function addLabel(cardId, userId, labelId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const card = await prisma.card.findUnique({
    where: { id: cardId },
    select: { list: { select: { boardId: true } } },
  });
  const label = await prisma.label.findUnique({
    where: { id: labelId },
    select: { boardId: true },
  });
  if (!label || label.boardId !== card?.list?.boardId) {
    throw ApiError.badRequest("Label tidak ada di board ini");
  }

  return prisma.cardLabel.create({
    data: { cardId, labelId },
  });
}

async function removeLabel(cardId, userId, labelId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  await prisma.cardLabel.delete({
    where: { cardId_labelId: { cardId, labelId } },
  });
}

async function addAssignee(cardId, userId, assigneeUserId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      ownerId: true,
      members: {
        where: { userId: assigneeUserId, status: "accepted" },
        select: { id: true },
      },
    },
  });
  if (
    !workspace ||
    (assigneeUserId !== workspace.ownerId && workspace.members.length === 0)
  ) {
    throw ApiError.badRequest("User bukan anggota workspace ini");
  }

  const assignment = await prisma.cardAssignment.create({
    data: { cardId, userId: assigneeUserId },
  });

  // Assignee perlu tahu tanpa harus membuka board. Kegagalan notifikasi tidak
  // boleh membatalkan assignment yang sudah tersimpan.
  try {
    await notificationService.createForCardAssigned({
      cardId,
      assigneeId: assigneeUserId,
      actorId: userId,
    });
  } catch (err) {
    console.warn("[card] notifikasi assign gagal:", err.message);
  }

  return assignment;
}

async function removeAssignee(cardId, userId, assigneeUserId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  await prisma.cardAssignment.delete({
    where: { cardId_userId: { cardId, userId: assigneeUserId } },
  });
}

/**
 * Ambil riwayat aktivitas sebuah card (dibuat, diedit, komentar, event dari
 * webhook Gitea, dll), terbaru duluan — buat ditampilkan sebagai timeline.
 */
async function listActivity(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  return prisma.activityLog.findMany({
    where: { cardId },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
  });
}

async function addChecklistItem(cardId, userId, content) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const maxPos = await prisma.checklistItem.aggregate({
    where: { cardId },
    _max: { position: true },
  });

  return prisma.checklistItem.create({
    data: {
      cardId,
      content,
      position: (maxPos._max.position ?? -1) + 1,
    },
  });
}

async function updateChecklistItem(cardId, userId, itemId, data) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const item = await prisma.checklistItem.findUnique({ where: { id: itemId } });
  if (!item || item.cardId !== cardId)
    throw ApiError.notFound("Checklist item not found");

  const { content, isDone } = data;
  return prisma.checklistItem.update({
    where: { id: itemId },
    data: {
      ...(content !== undefined && { content }),
      ...(isDone !== undefined && { isDone }),
    },
  });
}

async function removeChecklistItem(cardId, userId, itemId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const item = await prisma.checklistItem.findUnique({ where: { id: itemId } });
  if (!item || item.cardId !== cardId)
    throw ApiError.notFound("Checklist item not found");

  await prisma.checklistItem.delete({ where: { id: itemId } });
}

module.exports = {
  create,
  getById,
  update,
  archive,
  restore,
  remove,
  addLabel,
  removeLabel,
  addAssignee,
  removeAssignee,
  listActivity,
  addChecklistItem,
  updateChecklistItem,
  removeChecklistItem,
};
