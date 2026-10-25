// tests/archive.test.js
// Test integrasi arsip (soft delete) board & card lewat HTTP memakai database
// test. Yang diuji: DELETE mengarsipkan (bukan menghapus), item hilang dari
// board/dashboard, muncul di daftar arsip, bisa dipulihkan, dan hanya hilang
// permanen kalau diminta eksplisit dengan ?permanent=true.

const express = require("express");
const request = require("supertest");
const jwt = require("jsonwebtoken");

const cardRoutes = require("../src/routes/cardRoutes");
const boardRoutes = require("../src/routes/boardRoutes");
const workspaceRoutes = require("../src/routes/workspaceRoutes");
const { errorHandler } = require("../src/middlewares/errorHandler");
const prisma = require("../src/config/prisma");

const app = express();
app.use(express.json());
app.use("/api/cards", cardRoutes);
app.use("/api/boards", boardRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use(errorHandler);

const runId = `${Date.now()}-${process.pid}`;

let owner;
let member;
let workspace;
let board;
let list;

function authHeader(user = owner) {
  const token = jwt.sign(
    { sub: user.id, email: user.email },
    process.env.JWT_SECRET,
  );
  return { Authorization: `Bearer ${token}` };
}

async function createCard(title) {
  return prisma.card.create({ data: { title, listId: list.id } });
}

function findCardInBoardPayload(payload, cardId) {
  return (payload.lists || [])
    .flatMap((item) => item.cards || [])
    .some((card) => card.id === cardId);
}

beforeAll(async () => {
  owner = await prisma.user.create({
    data: { email: `archive-owner-${runId}@example.com`, name: "Archive Owner" },
  });
  member = await prisma.user.create({
    data: { email: `archive-member-${runId}@example.com`, name: "Archive Member" },
  });
  workspace = await prisma.workspace.create({
    data: {
      name: `WS Arsip ${runId}`,
      ownerId: owner.id,
      members: {
        create: [
          { userId: owner.id, role: "owner", status: "accepted" },
          { userId: member.id, role: "member", status: "accepted" },
        ],
      },
    },
  });
  board = await prisma.board.create({
    data: { title: `Board Arsip ${runId}`, workspaceId: workspace.id },
  });
  list = await prisma.list.create({
    data: { title: `List Arsip ${runId}`, boardId: board.id },
  });
});

afterAll(async () => {
  // Workspace -> board -> list -> card ikut cascade.
  await prisma.workspace.deleteMany({ where: { id: workspace.id } });
  await prisma.user.deleteMany({ where: { id: { in: [owner.id, member.id] } } });
  await prisma.$disconnect();
});

describe("arsip card", () => {
  test("DELETE card mengarsipkan: hilang dari board, tetap ada di database", async () => {
    const card = await createCard(`Card arsip ${runId}`);

    const res = await request(app)
      .delete(`/api/cards/${card.id}`)
      .set(authHeader());

    expect(res.status).toBe(204);

    const stored = await prisma.card.findUnique({ where: { id: card.id } });
    expect(stored).not.toBeNull();
    expect(stored.archivedAt).toBeInstanceOf(Date);

    const boardRes = await request(app)
      .get(`/api/boards/${board.id}`)
      .set(authHeader());
    expect(boardRes.status).toBe(200);
    expect(findCardInBoardPayload(boardRes.body.board, card.id)).toBe(false);

    const archiveRes = await request(app)
      .get(`/api/workspaces/${workspace.id}/archive`)
      .set(authHeader());
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.cards.map((item) => item.id)).toContain(card.id);
  });

  test("POST restore mengembalikan card ke board", async () => {
    const card = await createCard(`Card pulih ${runId}`);
    await request(app).delete(`/api/cards/${card.id}`).set(authHeader());

    const res = await request(app)
      .post(`/api/cards/${card.id}/restore`)
      .set(authHeader());
    expect(res.status).toBe(200);

    const stored = await prisma.card.findUnique({ where: { id: card.id } });
    expect(stored.archivedAt).toBeNull();

    const boardRes = await request(app)
      .get(`/api/boards/${board.id}`)
      .set(authHeader());
    expect(findCardInBoardPayload(boardRes.body.board, card.id)).toBe(true);
  });

  test("member (bukan admin) boleh mengarsipkan card-nya sendiri", async () => {
    const card = await createCard(`Card member ${runId}`);
    const res = await request(app)
      .delete(`/api/cards/${card.id}`)
      .set(authHeader(member));
    expect(res.status).toBe(204);
  });

  test("DELETE ?permanent=true benar-benar menghapus card", async () => {
    const card = await createCard(`Card hapus permanen ${runId}`);

    const res = await request(app)
      .delete(`/api/cards/${card.id}`)
      .query({ permanent: true })
      .set(authHeader());
    expect(res.status).toBe(204);

    const stored = await prisma.card.findUnique({ where: { id: card.id } });
    expect(stored).toBeNull();
  });
});

describe("arsip board", () => {
  test("DELETE board mengarsipkan: hilang dari daftar & halaman board, card tetap ada", async () => {
    // Card aktif (bukan sisa arsip dari test sebelumnya).
    const card = await prisma.card.findFirst({
      where: { listId: list.id, archivedAt: null },
    });

    const res = await request(app)
      .delete(`/api/boards/${board.id}`)
      .set(authHeader());
    expect(res.status).toBe(204);

    const stored = await prisma.board.findUnique({ where: { id: board.id } });
    expect(stored).not.toBeNull();
    expect(stored.archivedAt).toBeInstanceOf(Date);

    const listRes = await request(app)
      .get("/api/boards")
      .query({ workspaceId: workspace.id })
      .set(authHeader());
    expect(listRes.status).toBe(200);
    expect(listRes.body.boards.map((item) => item.id)).not.toContain(board.id);

    // Halaman board terarsip diperlakukan seperti tidak ada.
    const boardRes = await request(app)
      .get(`/api/boards/${board.id}`)
      .set(authHeader());
    expect(boardRes.status).toBe(404);

    // Card-nya tidak ikut terhapus/terarsip.
    const cardsLeft = await prisma.card.count({ where: { listId: list.id } });
    expect(cardsLeft).toBeGreaterThan(0);
    if (card) {
      const stillThere = await prisma.card.findUnique({ where: { id: card.id } });
      expect(stillThere).not.toBeNull();
      expect(stillThere.archivedAt).toBeNull();
    }

    // Board muncul di daftar arsip, card-nya tidak (ikut pulih bersama board).
    const archiveRes = await request(app)
      .get(`/api/workspaces/${workspace.id}/archive`)
      .set(authHeader());
    expect(archiveRes.body.boards.map((item) => item.id)).toContain(board.id);
    expect(archiveRes.body.cards).toHaveLength(0);
  });

  test("member tidak boleh mengarsipkan board (403)", async () => {
    const res = await request(app)
      .delete(`/api/boards/${board.id}`)
      .set(authHeader(member));
    expect(res.status).toBe(403);
  });

  test("POST restore memunculkan board lagi beserta isinya", async () => {
    const res = await request(app)
      .post(`/api/boards/${board.id}/restore`)
      .set(authHeader());
    expect(res.status).toBe(200);

    const listRes = await request(app)
      .get("/api/boards")
      .query({ workspaceId: workspace.id })
      .set(authHeader());
    expect(listRes.body.boards.map((item) => item.id)).toContain(board.id);

    const boardRes = await request(app)
      .get(`/api/boards/${board.id}`)
      .set(authHeader());
    expect(boardRes.status).toBe(200);
  });

  test("DELETE ?permanent=true menghapus board beserta kolom dan card-nya", async () => {
    const res = await request(app)
      .delete(`/api/boards/${board.id}`)
      .query({ permanent: true })
      .set(authHeader());
    expect(res.status).toBe(204);

    expect(await prisma.board.findUnique({ where: { id: board.id } })).toBeNull();
    expect(await prisma.list.count({ where: { boardId: board.id } })).toBe(0);
  });
});
