// tests/cardDone.test.js
// Test integrasi toggle selesai card lewat HTTP (supertest) memakai database
// test. Menguji isDone -> completedAt terisi dan sebaliknya.

const express = require("express");
const request = require("supertest");
const jwt = require("jsonwebtoken");

const cardRoutes = require("../src/routes/cardRoutes");
const { errorHandler } = require("../src/middlewares/errorHandler");
const prisma = require("../src/config/prisma");

const app = express();
app.use(express.json());
app.use("/api/cards", cardRoutes);
app.use(errorHandler);

const runId = `${Date.now()}-${process.pid}`;
let user;
let workspace;
let board;
let list;
let card;

function authHeader() {
  const token = jwt.sign(
    { sub: user.id, email: user.email },
    process.env.JWT_SECRET,
  );
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  user = await prisma.user.create({
    data: {
      email: `card-done-${runId}@example.com`,
      name: "Card Done Test",
    },
  });
  workspace = await prisma.workspace.create({
    data: { name: `WS ${runId}`, ownerId: user.id },
  });
  board = await prisma.board.create({
    data: { title: `Board ${runId}`, workspaceId: workspace.id },
  });
  list = await prisma.list.create({
    data: { title: `List ${runId}`, boardId: board.id },
  });
  card = await prisma.card.create({
    data: { title: `Card ${runId}`, listId: list.id },
  });
});

afterAll(async () => {
  // Workspace -> board -> list -> card ikut cascade.
  await prisma.workspace.deleteMany({ where: { id: workspace.id } });
  await prisma.user.deleteMany({ where: { id: user.id } });
  await prisma.$disconnect();
});

describe("PATCH /api/cards/:id (isDone)", () => {
  test("menandai selesai mengisi isDone dan completedAt", async () => {
    const res = await request(app)
      .patch(`/api/cards/${card.id}`)
      .set(authHeader())
      .send({ isDone: true });

    expect(res.status).toBe(200);
    expect(res.body.card.isDone).toBe(true);
    expect(res.body.card.completedAt).toBeTruthy();

    const stored = await prisma.card.findUnique({ where: { id: card.id } });
    expect(stored.isDone).toBe(true);
    expect(stored.completedAt).toBeInstanceOf(Date);
  });

  test("membatalkan selesai mengosongkan completedAt", async () => {
    const res = await request(app)
      .patch(`/api/cards/${card.id}`)
      .set(authHeader())
      .send({ isDone: false });

    expect(res.status).toBe(200);
    expect(res.body.card.isDone).toBe(false);
    expect(res.body.card.completedAt).toBeNull();

    const stored = await prisma.card.findUnique({ where: { id: card.id } });
    expect(stored.isDone).toBe(false);
    expect(stored.completedAt).toBeNull();
  });

  test("isDone non-boolean ditolak validator dengan 400", async () => {
    const res = await request(app)
      .patch(`/api/cards/${card.id}`)
      .set(authHeader())
      .send({ isDone: "yes" });

    expect(res.status).toBe(400);
  });
});
