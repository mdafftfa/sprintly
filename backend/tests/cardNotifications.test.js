// tests/cardNotifications.test.js
// Notifikasi in-app saat card di-assign atau dikomentari. Menguji lewat HTTP
// (supertest) dengan database test: siapa yang dapat notifikasi, siapa yang
// tidak, dan apakah notifikasinya muncul di feed milik user.

const express = require("express");
const request = require("supertest");
const jwt = require("jsonwebtoken");

const cardRoutes = require("../src/routes/cardRoutes");
const commentRoutes = require("../src/routes/commentRoutes");
const workspaceRoutes = require("../src/routes/workspaceRoutes");
const { errorHandler } = require("../src/middlewares/errorHandler");
const prisma = require("../src/config/prisma");

const app = express();
app.use(express.json());
app.use("/api/cards", cardRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use(errorHandler);

const runId = `${Date.now()}-${process.pid}`;

let owner;
let assignee;
let outsider;
let workspace;
let board;
let list;
let card;

function authHeader(user) {
  const token = jwt.sign(
    { sub: user.id, email: user.email },
    process.env.JWT_SECRET,
  );
  return { Authorization: `Bearer ${token}` };
}

const notificationsOf = (user) =>
  prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
  });

beforeAll(async () => {
  owner = await prisma.user.create({
    data: { email: `notif-owner-${runId}@example.com`, name: "Notif Owner" },
  });
  assignee = await prisma.user.create({
    data: { email: `notif-assignee-${runId}@example.com`, name: "Notif Assignee" },
  });
  outsider = await prisma.user.create({
    data: { email: `notif-outsider-${runId}@example.com`, name: "Notif Outsider" },
  });

  workspace = await prisma.workspace.create({
    data: {
      name: `WS Notif ${runId}`,
      ownerId: owner.id,
      members: {
        create: [
          { userId: owner.id, role: "owner", status: "accepted" },
          { userId: assignee.id, role: "member", status: "accepted" },
          { userId: outsider.id, role: "member", status: "accepted" },
        ],
      },
    },
  });
  board = await prisma.board.create({
    data: { title: `Board Notif ${runId}`, workspaceId: workspace.id },
  });
  list = await prisma.list.create({
    data: { title: "Backlog", boardId: board.id },
  });
  card = await prisma.card.create({
    data: { title: "Perbaiki login", listId: list.id },
  });
});

afterAll(async () => {
  await prisma.notification.deleteMany({
    where: { userId: { in: [owner.id, assignee.id, outsider.id] } },
  });
  await prisma.workspace.deleteMany({ where: { id: workspace.id } });
  await prisma.user.deleteMany({
    where: { id: { in: [owner.id, assignee.id, outsider.id] } },
  });
  await prisma.$disconnect();
});

describe("notifikasi assign card", () => {
  test("assignee menerima notifikasi berisi card dan konteks board", async () => {
    const res = await request(app)
      .post(`/api/cards/${card.id}/assignees`)
      .set(authHeader(owner))
      .send({ userId: assignee.id });
    expect(res.status).toBe(201);

    const rows = await notificationsOf(assignee);
    expect(rows).toHaveLength(1);
    expect(rows[0].type).toBe("card_assigned");
    expect(rows[0].title).toContain("Perbaiki login");
    expect(rows[0].message).toContain("Notif Owner");
    expect(rows[0].message).toContain("Board Notif");
    expect(rows[0].readAt).toBeNull();

    // Yang melakukan assign tidak dapat notifikasi.
    expect(await notificationsOf(owner)).toHaveLength(0);
    // Member lain yang tidak di-assign juga tidak.
    expect(await notificationsOf(outsider)).toHaveLength(0);
  });

  test("assign ke diri sendiri tidak membuat notifikasi", async () => {
    const otherCard = await prisma.card.create({
      data: { title: `Card self-assign ${runId}`, listId: list.id },
    });

    const res = await request(app)
      .post(`/api/cards/${otherCard.id}/assignees`)
      .set(authHeader(owner))
      .send({ userId: owner.id });
    expect(res.status).toBe(201);

    expect(await notificationsOf(owner)).toHaveLength(0);
  });
});

describe("notifikasi komentar card", () => {
  test("assignee menerima notifikasi komentar, penulis tidak", async () => {
    // Assignee sudah ter-assign dari test sebelumnya.
    const res = await request(app)
      .post(`/api/comments/card/${card.id}`)
      .set(authHeader(owner))
      .send({ content: "Sudah dicek, lanjut ya" });
    expect(res.status).toBe(201);

    const rows = await notificationsOf(assignee);
    const commentRows = rows.filter((row) => row.type === "card_comment");
    expect(commentRows).toHaveLength(1);
    expect(commentRows[0].title).toContain("Perbaiki login");
    expect(commentRows[0].message).toContain("Notif Owner");
    expect(commentRows[0].message).toContain("Sudah dicek");

    // Penulis komentar bukan assignee, jadi tidak dapat notifikasi apa pun.
    expect(await notificationsOf(owner)).toHaveLength(0);
  });

  test("komentar oleh assignee sendiri tidak menotifikasi dirinya", async () => {
    const before = await notificationsOf(assignee);

    const res = await request(app)
      .post(`/api/comments/card/${card.id}`)
      .set(authHeader(assignee))
      .send({ content: "Aku yang mengerjakan" });
    expect(res.status).toBe(201);

    const after = await notificationsOf(assignee);
    expect(after).toHaveLength(before.length);
  });
});

describe("feed notifikasi", () => {
  test("GET /workspaces/notifications/mine mengembalikan notifikasi milik user", async () => {
    const res = await request(app)
      .get("/api/workspaces/notifications/mine")
      .set(authHeader(assignee));

    expect(res.status).toBe(200);
    const types = res.body.notifications.map((item) => item.type);
    expect(types).toContain("card_assigned");
    expect(types).toContain("card_comment");

    const outsiderRes = await request(app)
      .get("/api/workspaces/notifications/mine")
      .set(authHeader(outsider));
    expect(outsiderRes.body.notifications).toHaveLength(0);
  });
});
