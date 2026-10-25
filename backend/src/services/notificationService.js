const prisma = require("../config/prisma");

async function listForUser(userId) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
}

async function markRead(notificationId, userId) {
  return prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { readAt: new Date() },
  });
}

function firstLineOf(message) {
  const line = String(message || "")
    .split(/\r?\n/)[0]
    .trim();
  return line.length > 100 ? `${line.slice(0, 100)}…` : line;
}

/**
 * Buat SATU notifikasi per push event untuk semua owner + member accepted
 * workspace yang repo Gitea-nya cocok, kecuali orang yang melakukan push.
 */
async function createForPush({ repoOwner, repoName, branch, pusher, commits }) {
  if (!Array.isArray(commits) || commits.length === 0) return;

  const workspaces = await prisma.workspace.findMany({
    where: {
      giteaRepoOwner: { equals: repoOwner, mode: "insensitive" },
      giteaRepoName: { equals: repoName, mode: "insensitive" },
    },
    select: {
      ownerId: true,
      members: {
        where: { status: "accepted" },
        select: { userId: true },
      },
    },
  });

  const recipientIds = new Set();
  for (const workspace of workspaces) {
    recipientIds.add(workspace.ownerId);
    for (const member of workspace.members) {
      recipientIds.add(member.userId);
    }
  }
  if (recipientIds.size === 0) return;

  const users = await prisma.user.findMany({
    where: { id: { in: Array.from(recipientIds) } },
    select: { id: true, giteaUsername: true },
  });

  const pusherLower = pusher ? String(pusher).toLowerCase() : null;
  const recipients = users.filter(
    (user) =>
      !pusherLower ||
      String(user.giteaUsername || "").toLowerCase() !== pusherLower,
  );
  if (recipients.length === 0) return;

  const title = `Push baru di ${repoOwner}/${repoName}`;
  const message = `${pusher || "Seseorang"} push ${commits.length} commit ke ${branch}: ${firstLineOf(commits[0]?.message)}`;

  await prisma.notification.createMany({
    data: recipients.map((user) => ({
      userId: user.id,
      type: "gitea_push",
      title,
      message,
    })),
  });
}

/**
 * Konteks card untuk judul/pesan notifikasi: judul card, kolom, dan board.
 * Null kalau card-nya sudah tidak ada (mis. dihapus permanen) — notifikasi
 * tidak boleh dibuat untuk card yang hilang.
 */
async function cardContext(cardId) {
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    select: {
      title: true,
      list: { select: { title: true, board: { select: { title: true } } } },
    },
  });
  if (!card) return null;
  return {
    title: card.title,
    listTitle: card.list?.title || "Kolom",
    boardTitle: card.list?.board?.title || "Board",
  };
}

async function actorName(userId) {
  if (!userId) return "Seseorang";
  const actor = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  return actor?.name || "Seseorang";
}

/**
 * Notifikasi untuk orang yang baru di-assign ke sebuah card. Assign ke diri
 * sendiri tidak perlu notifikasi.
 */
async function createForCardAssigned({ cardId, assigneeId, actorId }) {
  if (!assigneeId || assigneeId === actorId) return 0;
  const context = await cardContext(cardId);
  if (!context) return 0;

  await prisma.notification.create({
    data: {
      userId: assigneeId,
      type: "card_assigned",
      title: `Kamu di-assign ke "${context.title}"`,
      message: `${await actorName(actorId)} menugaskanmu di ${context.boardTitle} · ${context.listTitle}`,
    },
  });
  return 1;
}

/**
 * Notifikasi komentar baru untuk semua assignee card, kecuali penulis
 * komentar itu sendiri. Member yang tidak di-assign tidak dikirimi supaya
 * lonceng tidak jadi berisik di board ramai.
 */
async function createForCardComment({ cardId, commenterId, content }) {
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    select: {
      title: true,
      list: { select: { title: true, board: { select: { title: true } } } },
      assignees: { select: { userId: true } },
    },
  });
  if (!card) return 0;

  const recipients = [
    ...new Set(card.assignees.map((item) => item.userId)),
  ].filter((userId) => userId !== commenterId);
  if (recipients.length === 0) return 0;

  const snippet = firstLineOf(content) || "(komentar tanpa teks)";
  const title = `Komentar baru di "${card.title}"`;
  const message = `${await actorName(commenterId)}: ${snippet}`;

  await prisma.notification.createMany({
    data: recipients.map((userId) => ({
      userId,
      type: "card_comment",
      title,
      message,
    })),
  });
  return recipients.length;
}

module.exports = {
  listForUser,
  markRead,
  createForPush,
  createForCardAssigned,
  createForCardComment,
};
