// src/services/dueReminderService.js
const prisma = require("../config/prisma");

const REMINDER_TYPE = "due_reminder";
// Cukup sering untuk menangkap pergantian hari tanpa membebani database:
// query-nya kecil (card aktif dengan tenggat) dan dedupe mencegah duplikat.
const DEFAULT_INTERVAL_MS = 15 * 60 * 1000;
const START_DELAY_MS = 5 * 1000;

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

function startOfDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function startOfNextDay(date) {
  const copy = startOfDay(date);
  copy.setDate(copy.getDate() + 1);
  return copy;
}

/**
 * Owner + admin workspace yang menerima reminder tenggat, dipetakan per
 * workspace. Anggota biasa hanya menerima kalau dia assignee card-nya.
 */
async function managersByWorkspace(workspaceIds) {
  const map = new Map();
  if (workspaceIds.length === 0) return map;

  const workspaces = await prisma.workspace.findMany({
    where: { id: { in: workspaceIds } },
    select: {
      id: true,
      ownerId: true,
      members: {
        where: { status: "accepted", role: { in: ["owner", "admin"] } },
        select: { userId: true },
      },
    },
  });

  for (const workspace of workspaces) {
    const ids = new Set(workspace.members.map((member) => member.userId));
    ids.add(workspace.ownerId);
    map.set(workspace.id, ids);
  }
  return map;
}

/**
 * Kirim reminder tenggat sekali saat card jatuh tempo dan sekali lagi saat
 * sudah lewat. Card yang selesai, diarsipkan (card atau board-nya), atau belum
 * jatuh tempo tidak diapa-apakan.
 *
 * Dedupe memakai kolom `Notification.dedupeKey` yang unik per user, jadi
 * pemanggilan berulang (scheduler tiap 15 menit) tidak menumpuk notifikasi.
 */
async function sendDueReminders({ now = new Date() } = {}) {
  const dayStart = startOfDay(now);
  const dayEnd = startOfNextDay(now);

  const cards = await prisma.card.findMany({
    where: {
      archivedAt: null,
      isDone: false,
      dueDate: { not: null, lt: dayEnd },
      list: { board: { archivedAt: null } },
    },
    select: {
      id: true,
      title: true,
      dueDate: true,
      list: {
        select: {
          title: true,
          board: { select: { title: true, workspaceId: true } },
        },
      },
      assignees: { select: { userId: true } },
    },
  });

  if (cards.length === 0) return { cards: 0, created: 0 };

  const managers = await managersByWorkspace([
    ...new Set(cards.map((card) => card.list.board.workspaceId)),
  ]);

  let created = 0;

  for (const card of cards) {
    const overdue = card.dueDate.getTime() < dayStart.getTime();
    const dedupeKey = `due:${overdue ? "overdue" : "today"}:${card.id}`;

    const recipients = new Set(
      card.assignees.map((assignee) => assignee.userId),
    );
    for (const userId of managers.get(card.list.board.workspaceId) || []) {
      recipients.add(userId);
    }
    if (recipients.size === 0) continue;

    const dueLabel = dateFormatter.format(card.dueDate);
    const context = `${card.list.board.title} · ${card.list.title}`;
    const title = overdue
      ? `Tenggat lewat: "${card.title}"`
      : `Jatuh tempo hari ini: "${card.title}"`;
    const message = `${overdue ? "Tenggat" : "Tenggat hari ini"} ${dueLabel} · ${context}`;

    const result = await prisma.notification.createMany({
      data: [...recipients].map((userId) => ({
        userId,
        type: REMINDER_TYPE,
        title,
        message,
        dedupeKey,
      })),
      // Unique (userId, dedupeKey): user yang sudah pernah dikirimi untuk
      // fase ini dilewati, jadi aman dipanggil berkali-kali.
      skipDuplicates: true,
    });
    created += result.count;
  }

  return { cards: cards.length, created };
}

/**
 * Jalankan reminder secara berkala di proses ini (tidak ada cron eksternal).
 * Aman untuk single-instance; kalau nanti backend di-scale, jadikan worker
 * terpisah atau pakai advisory lock.
 */
function startDueReminderScheduler({
  intervalMs = DEFAULT_INTERVAL_MS,
  immediate = true,
} = {}) {
  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      const result = await sendDueReminders();
      if (result.created > 0) {
        console.log(
          `[reminder] ${result.created} notifikasi tenggat dikirim (${result.cards} card diperiksa)`,
        );
      }
    } catch (err) {
      console.error("[reminder] gagal mengirim reminder tenggat:", err.message);
    } finally {
      running = false;
    }
  };

  const firstRun = setTimeout(run, START_DELAY_MS);
  firstRun.unref?.();

  const timer = setInterval(run, intervalMs);
  timer.unref?.();

  return () => {
    clearTimeout(firstRun);
    clearInterval(timer);
  };
}

module.exports = { sendDueReminders, startDueReminderScheduler, REMINDER_TYPE };
