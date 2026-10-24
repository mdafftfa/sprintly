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

module.exports = { listForUser, markRead, createForPush };
