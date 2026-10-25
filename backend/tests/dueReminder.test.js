// tests/dueReminder.test.js
// Reminder tenggat otomatis: sekali saat jatuh tempo dan sekali saat lewat.
// Yang diuji: siapa penerimanya, card mana yang dilewati (selesai/arsip/belum
// jatuh tempo), dan bahwa pemanggilan berulang tidak menumpuk notifikasi.

const express = require("express");
const request = require("supertest");
const jwt = require("jsonwebtoken");

const workspaceRoutes = require("../src/routes/workspaceRoutes");
const { errorHandler } = require("../src/middlewares/errorHandler");
const prisma = require("../src/config/prisma");
const dueReminder = require("../src/services/dueReminderService");

const app = express();
app.use(express.json());
app.use("/api/workspaces", workspaceRoutes);
app.use(errorHandler);

const runId = `${Date.now()}-${process.pid}`;

let owner;
let admin;
let worker;
let outsider;
let workspace;
let board;
let list;
let archivedBoard;
let archivedList;

const now = new Date();
const todayNoon = new Date(now);
todayNoon.setHours(12, 0, 0, 0);
const yesterdayNoon = new Date(todayNoon);
yesterdayNoon.setDate(yesterdayNoon.getDate() - 1);
const inFiveDays = new Date(todayNoon);
inFiveDays.setDate(inFiveDays.getDate() + 5);

const notificationsOf = (user) =>
  prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
  });

beforeAll(async () => {
  owner = await prisma.user.create({
    data: { email: `due-owner-${runId}@example.com`, name: "Due Owner" },
  });
  admin = await prisma.user.create({
    data: { email: `due-admin-${runId}@example.com`, name: "Due Admin" },
  });
  worker = await prisma.user.create({
    data: { email: `due-worker-${runId}@example.com`, name: "Due Worker" },
  });
  outsider = await prisma.user.create({
    data: { email: `due-outsider-${runId}@example.com`, name: "Due Outsider" },
  });

  workspace = await prisma.workspace.create({
    data: {
      name: `WS Due ${runId}`,
      ownerId: owner.id,
      members: {
        create: [
          { userId: owner.id, role: "owner", status: "accepted" },
          { userId: admin.id, role: "admin", status: "accepted" },
          { userId: worker.id, role: "member", status: "accepted" },
          { userId: outsider.id, role: "member", status: "accepted" },
        ],
      },
    },
  });
  board = await prisma.board.create({
    data: { title: `Board Due ${runId}`, workspaceId: workspace.id },
  });
  list = await prisma.list.create({
    data: { title: "Backlog", boardId: board.id },
  });

  archivedBoard = await prisma.board.create({
    data: {
      title: `Board Arsip Due ${runId}`,
      workspaceId: workspace.id,
      archivedAt: new Date(),
    },
  });
  archivedList = await prisma.list.create({
    data: { title: "Arsip", boardId: archivedBoard.id },
  });

  const assign = (userId) => ({ create: { userId } });

  await prisma.card.create({
    data: {
      title: "Card jatuh tempo hari ini",
      listId: list.id,
      dueDate: todayNoon,
      assignees: assign(worker.id),
    },
  });
  await prisma.card.create({
    data: {
      title: "Card lewat tenggat",
      listId: list.id,
      dueDate: yesterdayNoon,
      assignees: assign(worker.id),
    },
  });
  await prisma.card.create({
    data: {
      title: "Card belum jatuh tempo",
      listId: list.id,
      dueDate: inFiveDays,
      assignees: assign(worker.id),
    },
  });
  await prisma.card.create({
    data: {
      title: "Card sudah selesai",
      listId: list.id,
      dueDate: todayNoon,
      isDone: true,
      completedAt: new Date(),
      assignees: assign(worker.id),
    },
  });
  await prisma.card.create({
    data: {
      title: "Card terarsip",
      listId: list.id,
      dueDate: todayNoon,
      archivedAt: new Date(),
      assignees: assign(worker.id),
    },
  });
  // Tanpa assignee: hanya owner/admin yang dikabari.
  await prisma.card.create({
    data: {
      title: "Card tanpa assignee",
      listId: list.id,
      dueDate: todayNoon,
    },
  });
  // Board-nya terarsip: tidak boleh ada reminder sama sekali.
  await prisma.card.create({
    data: {
      title: "Card di board arsip",
      listId: archivedList.id,
      dueDate: todayNoon,
      assignees: assign(worker.id),
    },
  });
});

afterAll(async () => {
  await prisma.notification.deleteMany({
    where: {
      userId: { in: [owner.id, admin.id, worker.id, outsider.id] },
    },
  });
  await prisma.workspace.deleteMany({ where: { id: workspace.id } });
  await prisma.user.deleteMany({
    where: { id: { in: [owner.id, admin.id, worker.id, outsider.id] } },
  });
  await prisma.$disconnect();
});

describe("reminder tenggat otomatis", () => {
  test("mengirim ke assignee + owner/admin, melewati card selesai/arsip/belum jatuh tempo", async () => {
    const result = await dueReminder.sendDueReminders({ now });
    expect(result.cards).toBe(3); // today, overdue, tanpa assignee

    const workerRows = await notificationsOf(worker);
    expect(workerRows).toHaveLength(2);
    expect(workerRows.map((row) => row.type)).toEqual([
      "due_reminder",
      "due_reminder",
    ]);
    expect(workerRows[0].title).toContain("Jatuh tempo hari ini");
    expect(workerRows[1].title).toContain("Tenggat lewat");
    expect(workerRows[0].message).toContain("Backlog");
    expect(workerRows[0].message).toContain("Board Due");

    // Tidak ada notifikasi untuk card yang belum jatuh tempo / selesai / arsip.
    const workerTitles = workerRows.map((row) => row.title).join(" | ");
    expect(workerTitles).not.toContain("belum jatuh tempo");
    expect(workerTitles).not.toContain("sudah selesai");
    expect(workerTitles).not.toContain("terarsip");
    expect(workerTitles).not.toContain("board arsip");

    const ownerRows = await notificationsOf(owner);
    expect(ownerRows).toHaveLength(3);
    expect(ownerRows.map((row) => row.title).join(" | ")).toContain(
      "Card tanpa assignee",
    );

    const adminRows = await notificationsOf(admin);
    expect(adminRows).toHaveLength(3);

    // Member biasa yang bukan assignee tidak dikabari.
    expect(await notificationsOf(outsider)).toHaveLength(0);
  });

  test("pemanggilan berulang tidak membuat notifikasi duplikat", async () => {
    const before = await prisma.notification.count({
      where: { userId: { in: [owner.id, admin.id, worker.id] } },
    });

    const second = await dueReminder.sendDueReminders({ now });
    expect(second.created).toBe(0);

    const after = await prisma.notification.count({
      where: { userId: { in: [owner.id, admin.id, worker.id] } },
    });
    expect(after).toBe(before);
  });

  test("notifikasi reminder muncul di feed milik user", async () => {
    const token = jwt.sign(
      { sub: worker.id, email: worker.email },
      process.env.JWT_SECRET,
    );
    const res = await request(app)
      .get("/api/workspaces/notifications/mine")
      .set({ Authorization: `Bearer ${token}` });

    expect(res.status).toBe(200);
    expect(res.body.notifications.map((item) => item.type)).toContain(
      "due_reminder",
    );
  });
});
