// src/services/timeTrackingService.js
const prisma = require("../config/prisma");
const permissionService = require("./permissionService");
const ApiError = require("../utils/apiError");

/**
 * Ambil timer yang sedang berjalan milik user (kalau ada). Dipakai frontend
 * untuk restore state saat reload halaman.
 */
async function getRunningTimer(userId) {
  return prisma.timeEntry.findFirst({
    where: { userId, endedAt: null },
    include: {
      card: {
        select: {
          id: true,
          title: true,
          list: {
            select: {
              id: true,
              title: true,
              board: { select: { id: true, title: true, workspaceId: true } },
            },
          },
        },
      },
    },
  });
}

/**
 * Mulai timer di sebuah card. Tolak kalau user sudah punya timer berjalan —
 * supaya laporan jam tidak overlap dan tidak bingung saat stop.
 */
async function startTimer(cardId, userId, { note } = {}) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const running = await prisma.timeEntry.findFirst({
    where: { userId, endedAt: null },
  });
  if (running) {
    throw ApiError.conflict(
      "Kamu masih punya timer berjalan. Hentikan dulu sebelum memulai yang baru.",
    );
  }

  const entry = await prisma.timeEntry.create({
    data: { cardId, userId, note: note || null },
  });

  await prisma.activityLog.create({
    data: {
      cardId,
      userId,
      action: "timer_started",
      metadata: { entryId: entry.id },
    },
  });

  return entry;
}

/**
 * Hentikan timer yang sedang berjalan. Hitung durasi dari startedAt sampai
 * sekarang (bukan dari input user) supaya konsisten.
 */
async function stopTimer(userId, { note } = {}) {
  const running = await prisma.timeEntry.findFirst({
    where: { userId, endedAt: null },
  });
  if (!running) {
    throw ApiError.badRequest("Tidak ada timer yang sedang berjalan");
  }

  const endedAt = new Date();
  const duration = Math.max(
    1,
    Math.round((endedAt - running.startedAt) / 1000),
  );

  const entry = await prisma.timeEntry.update({
    where: { id: running.id },
    data: {
      endedAt,
      duration,
      ...(note !== undefined && { note }),
    },
  });

  await prisma.activityLog.create({
    data: {
      cardId: running.cardId,
      userId,
      action: "timer_stopped",
      metadata: { entryId: entry.id, duration },
    },
  });

  return entry;
}

/**
 * Tambah entry manual (tanpa timer) — buat catat jam yang sudah lewat.
 */
async function addManualEntry(
  cardId,
  userId,
  { startedAt, endedAt, note, billable },
) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  const start = new Date(startedAt);
  const end = new Date(endedAt);
  if (end <= start) {
    throw ApiError.badRequest("Waktu selesai harus setelah waktu mulai");
  }
  const duration = Math.round((end - start) / 1000);

  const entry = await prisma.timeEntry.create({
    data: {
      cardId,
      userId,
      startedAt: start,
      endedAt: end,
      duration,
      note: note || null,
      billable: !!billable,
    },
  });

  await prisma.activityLog.create({
    data: {
      cardId,
      userId,
      action: "time_logged_manual",
      metadata: { entryId: entry.id, duration },
    },
  });

  return entry;
}

async function updateEntry(entryId, userId, data) {
  const entry = await prisma.timeEntry.findUnique({ where: { id: entryId } });
  if (!entry) throw ApiError.notFound("Time entry not found");
  if (entry.userId !== userId) {
    throw ApiError.forbidden("Kamu cuma bisa edit entry milikmu sendiri");
  }

  const patch = {};
  if (data.note !== undefined) patch.note = data.note;
  if (data.billable !== undefined) patch.billable = data.billable;

  if (data.startedAt !== undefined || data.endedAt !== undefined) {
    const start = data.startedAt ? new Date(data.startedAt) : entry.startedAt;
    const end = data.endedAt ? new Date(data.endedAt) : entry.endedAt;
    if (!end || end <= start) {
      throw ApiError.badRequest("Waktu selesai harus setelah waktu mulai");
    }
    patch.startedAt = start;
    patch.endedAt = end;
    patch.duration = Math.round((end - start) / 1000);
  }

  return prisma.timeEntry.update({ where: { id: entryId }, data: patch });
}

async function removeEntry(entryId, userId) {
  const entry = await prisma.timeEntry.findUnique({ where: { id: entryId } });
  if (!entry) throw ApiError.notFound("Time entry not found");
  if (entry.userId !== userId) {
    throw ApiError.forbidden("Kamu cuma bisa hapus entry milikmu sendiri");
  }
  await prisma.timeEntry.delete({ where: { id: entryId } });
}

/**
 * Daftar time entry untuk sebuah card (semua user, biar kelihatan kontribusi tim).
 */
async function listByCard(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);

  return prisma.timeEntry.findMany({
    where: { cardId },
    orderBy: { startedAt: "desc" },
    include: {
      user: { select: { id: true, name: true, avatarUrl: true } },
    },
  });
}

/**
 * Ringkasan total waktu per card dalam satu board — untuk badge "3h 20m" di
 * card item di board view.
 */
async function summaryByBoard(boardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromBoard(boardId);
  await permissionService.requireMembership(userId, workspaceId);

  const rows = await prisma.timeEntry.groupBy({
    by: ["cardId"],
    where: {
      endedAt: { not: null },
      card: { list: { boardId } },
    },
    _sum: { duration: true },
  });

  return Object.fromEntries(rows.map((r) => [r.cardId, r._sum.duration || 0]));
}

/**
 * Laporan agregat: total detik per user per card dalam rentang tanggal,
 * dikelompokkan per card. Dipakai di halaman Reports.
 */
async function report({ workspaceId, from, to, userId, cardId }) {
  await permissionService.requireMembership(userId, workspaceId);

  const where = {
    endedAt: { not: null },
    startedAt: {
      ...(from && { gte: new Date(from) }),
      ...(to && { lte: new Date(to) }),
    },
    card: { list: { board: { workspaceId } } },
    ...(cardId && { cardId }),
  };

  const entries = await prisma.timeEntry.findMany({
    where,
    include: {
      user: { select: { id: true, name: true, avatarUrl: true } },
      card: {
        select: {
          id: true,
          title: true,
          list: { select: { board: { select: { id: true, title: true } } } },
        },
      },
    },
    orderBy: { startedAt: "desc" },
  });

  // Total per user & per card, dihitung di sini biar frontend tinggal render.
  const perUser = {};
  const perCard = {};
  const total = { duration: 0, billableDuration: 0, entries: entries.length };

  for (const e of entries) {
    total.duration += e.duration;
    if (e.billable) total.billableDuration += e.duration;

    perUser[e.userId] = perUser[e.userId] || {
      user: e.user,
      duration: 0,
      billableDuration: 0,
      entries: 0,
    };
    perUser[e.userId].duration += e.duration;
    perUser[e.userId].entries += 1;
    if (e.billable) perUser[e.userId].billableDuration += e.duration;

    perCard[e.cardId] = perCard[e.cardId] || {
      card: e.card,
      duration: 0,
      billableDuration: 0,
      entries: 0,
    };
    perCard[e.cardId].duration += e.duration;
    perCard[e.cardId].entries += 1;
    if (e.billable) perCard[e.cardId].billableDuration += e.duration;
  }

  return {
    total,
    perUser: Object.values(perUser).sort((a, b) => b.duration - a.duration),
    perCard: Object.values(perCard).sort((a, b) => b.duration - a.duration),
    entries,
  };
}

module.exports = {
  getRunningTimer,
  startTimer,
  stopTimer,
  addManualEntry,
  updateEntry,
  removeEntry,
  listByCard,
  summaryByBoard,
  report,
};
