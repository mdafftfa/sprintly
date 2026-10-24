// tests/giteaPushTracker.test.js
// Test integration push tracker lewat HTTP (supertest) memakai database test.
//
// Yang dibuktikan:
//   (a) webhook push dengan signature HMAC valid -> 200 + 1 baris GiteaPushEvent
//   (b) signature salah / tidak cocok -> 401 dan TIDAK ada baris baru
//   (c) GET /boards/:boardId/push-events mengembalikan event repo workspace
//   (d) repo di workspace beda huruf besar/kecil tetap ketemu (matching
//       case-insensitive, sama seperti notificationService)
//
// Catatan: secret webhook & JWT di-set di atas sebelum modul aplikasi di-require,
// karena src/config/env membaca process.env saat modul itu dimuat.

process.env.GITEA_WEBHOOK_SECRET = "test-webhook-secret";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret";

const crypto = require("crypto");
const express = require("express");
const request = require("supertest");
const jwt = require("jsonwebtoken");

const giteaRoutes = require("../src/routes/giteaRoutes");
const { errorHandler } = require("../src/middlewares/errorHandler");
const prisma = require("../src/config/prisma");
const giteaService = require("../src/services/giteaService");
const authService = require("../src/services/authService");

const app = express();
app.use(
  express.json({
    verify: (req, res, buf) => {
      // Sama seperti src/index.js — HMAC dihitung dari body mentah.
      req.rawBody = buf;
    },
  }),
);
app.use("/api/gitea", giteaRoutes);
app.use(errorHandler);

const api = request(app);

const WEBHOOK_SECRET = process.env.GITEA_WEBHOOK_SECRET;
const runId = `${Date.now()}-${process.pid}`;

// Repo asli yang dipakai workspace, dan varian huruf besar/kecil yang dikirim
// webhook. Keduanya menunjuk repo yang sama di Gitea.
const REPO_OWNER = "agsatu";
const REPO_NAME = `demo-push-${runId}`;

let owner;
// Dua workspace: satu menyimpan repo PERSIS seperti payload webhook, satu lagi
// menyimpan versi huruf besar.
let sameCaseWorkspace;
let sameCaseBoard;
let upperCaseWorkspace;
let upperCaseBoard;
let token;
let validEventId;
let caseEventId;

function makePayload(overrides = {}) {
  return {
    ref: "refs/heads/main",
    before: "0000000000000000000000000000000000000000",
    after: "0123456789abcdef0123456789abcdef01234567",
    commits: [
      {
        id: "0123456789abcdef0123456789abcdef01234567",
        message: "feat: halaman login (closes #12)",
        url: `https://gitea.agsatu.net/${REPO_OWNER}/${REPO_NAME}/commit/0123456`,
        author: { name: "Alice", email: "alice@agsatu.net" },
        timestamp: "2026-10-20T10:00:00Z",
      },
    ],
    repository: {
      name: REPO_NAME,
      owner: { login: REPO_OWNER, name: "AGSATU" },
    },
    pusher: { login: "alice", username: "alice" },
    sender: { login: "alice" },
    ...overrides,
  };
}

function sign(rawBody, secret = WEBHOOK_SECRET) {
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

async function postWebhook(payload, { signature, secret } = {}) {
  // Body dikirim sebagai string mentah supaya HMAC yang dihitung di sini
  // benar-benar sama dengan byte yang diterima server.
  const raw = JSON.stringify(payload);
  const sig = signature ?? sign(raw, secret);
  return api
    .post("/api/gitea/webhook")
    .set("Content-Type", "application/json")
    .set("X-Gitea-Signature", sig)
    .send(raw);
}

beforeAll(async () => {
  owner = await prisma.user.create({
    data: {
      email: `push-tracker-${runId}@example.com`,
      name: "Push Tracker Owner",
      passwordHash: "not-used-in-this-test",
    },
  });

  sameCaseWorkspace = await prisma.workspace.create({
    data: {
      name: `Push Tracker WS ${runId}`,
      ownerId: owner.id,
      giteaRepoOwner: REPO_OWNER,
      giteaRepoName: REPO_NAME,
    },
  });
  sameCaseBoard = await prisma.board.create({
    data: {
      title: `Push Tracker Board ${runId}`,
      workspaceId: sameCaseWorkspace.id,
    },
  });

  // Skenario (d): owner/name di workspace beda huruf besar/kecil dari payload.
  upperCaseWorkspace = await prisma.workspace.create({
    data: {
      name: `Push Tracker WS Upper ${runId}`,
      ownerId: owner.id,
      giteaRepoOwner: REPO_OWNER.toUpperCase(),
      giteaRepoName: REPO_NAME.toUpperCase(),
    },
  });
  upperCaseBoard = await prisma.board.create({
    data: {
      title: `Push Tracker Board Upper ${runId}`,
      workspaceId: upperCaseWorkspace.id,
    },
  });

  token = jwt.sign(
    { sub: owner.id, email: owner.email },
    process.env.JWT_SECRET,
    { expiresIn: "1h" },
  );
});

afterAll(async () => {
  // Bersihkan hanya data yang dibuat test ini (database test).
  await prisma.giteaPushEvent.deleteMany({
    where: { repoName: { equals: REPO_NAME, mode: "insensitive" } },
  });
  await prisma.board.deleteMany({
    where: { id: { in: [sameCaseBoard.id, upperCaseBoard.id] } },
  });
  await prisma.workspace.deleteMany({
    where: { id: { in: [sameCaseWorkspace.id, upperCaseWorkspace.id] } },
  });
  await prisma.user.deleteMany({ where: { id: owner.id } });
  await prisma.$disconnect();
});

describe("POST /api/gitea/webhook (push)", () => {
  test("(a) push dengan signature valid menyimpan satu GiteaPushEvent", async () => {
    const before = await prisma.giteaPushEvent.count({
      where: { repoName: { equals: REPO_NAME, mode: "insensitive" } },
    });

    const res = await postWebhook(makePayload());

    expect(res.status).toBe(200);

    const events = await prisma.giteaPushEvent.findMany({
      where: { repoName: { equals: REPO_NAME, mode: "insensitive" } },
      orderBy: { createdAt: "desc" },
    });
    expect(events).toHaveLength(before + 1);

    const saved = events[0];
    validEventId = saved.id;
    expect(saved.branch).toBe("main");
    expect(saved.pusherName).toBe("alice");
    expect(Array.isArray(saved.commits)).toBe(true);
    expect(saved.commits).toHaveLength(1);
    // Kondisi nyata saat ini: hanya 7 karakter pertama SHA yang disimpan.
    expect(saved.commits[0].id).toBe("0123456");
    expect(saved.commits[0].url).toContain("/commit/0123456");
    expect(saved.commits[0].author).toBe("Alice");
  });

  test("(b) signature salah ditolak 401 dan tidak menyimpan event", async () => {
    const before = await prisma.giteaPushEvent.count({
      where: { repoName: { equals: REPO_NAME, mode: "insensitive" } },
    });

    const res = await postWebhook(makePayload(), {
      secret: "secret-yang-salah",
    });

    expect(res.status).toBe(401);

    const after = await prisma.giteaPushEvent.count({
      where: { repoName: { equals: REPO_NAME, mode: "insensitive" } },
    });
    expect(after).toBe(before);
  });
});

describe("GET /api/gitea/boards/:boardId/commits", () => {
  // Gitea tidak pernah dipanggil: client-nya di-spy supaya test tidak butuh
  // jaringan/PAT asli.
  let listCommitsSpy;
  let patSpy;

  beforeEach(async () => {
    patSpy = jest
      .spyOn(authService, "getDecryptedPat")
      .mockReturnValue("fake-pat");
    listCommitsSpy = jest
      .spyOn(giteaService.GiteaClient.prototype, "listCommits")
      .mockResolvedValue([
        {
          sha: "abcdef1234567890abcdef1234567890abcdef12",
          html_url: `https://gitea.agsatu.net/${REPO_OWNER}/${REPO_NAME}/commit/abcdef1`,
          commit: {
            message: "fix: validasi email (#12)\n\nbaris kedua tidak ikut tampil",
            author: { name: "Bob", date: "2026-10-21T09:30:00Z" },
          },
        },
      ]);
    await prisma.user.update({
      where: { id: owner.id },
      data: { giteaPat: "dummy-encrypted-pat" },
    });
  });

  afterEach(async () => {
    listCommitsSpy.mockRestore();
    patSpy.mockRestore();
    await prisma.user.update({
      where: { id: owner.id },
      data: { giteaPat: null },
    });
  });

  test("mengembalikan hanya field yang dibutuhkan UI, plus info pagination", async () => {
    const res = await api
      .get(`/api/gitea/boards/${sameCaseBoard.id}/commits?branch=main&page=2&limit=1`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      owner: REPO_OWNER,
      repo: REPO_NAME,
      branch: "main",
      page: 2,
      limit: 1,
      hasMore: true,
    });
    expect(res.body.commits).toEqual([
      {
        sha: "abcdef1234567890abcdef1234567890abcdef12",
        shortSha: "abcdef1",
        message: "fix: validasi email (#12)",
        author: "Bob",
        date: "2026-10-21T09:30:00Z",
        url: `https://gitea.agsatu.net/${REPO_OWNER}/${REPO_NAME}/commit/abcdef1`,
        branch: "main",
      },
    ]);
    expect(listCommitsSpy).toHaveBeenCalledWith(REPO_OWNER, REPO_NAME, {
      branch: "main",
      limit: 1,
      page: 2,
    });
  });

  test("tanpa parameter branch memakai branch default repo (sha tidak dikirim)", async () => {
    const res = await api
      .get(`/api/gitea/boards/${sameCaseBoard.id}/commits`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.branch).toBeNull();
    expect(listCommitsSpy).toHaveBeenCalledWith(
      REPO_OWNER,
      REPO_NAME,
      expect.objectContaining({ branch: null, limit: 20, page: 1 }),
    );
  });

  test("limit di atas 50 ditolak validator", async () => {
    const res = await api
      .get(`/api/gitea/boards/${sameCaseBoard.id}/commits?limit=100`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(listCommitsSpy).not.toHaveBeenCalled();
  });

  test("PAT belum terhubung diteruskan sebagai 403 dengan pesan yang ada", async () => {
    await prisma.user.update({
      where: { id: owner.id },
      data: { giteaPat: null },
    });

    const res = await api
      .get(`/api/gitea/boards/${sameCaseBoard.id}/commits`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error).toContain("Personal Access Token");
  });

  test("workspace belum terhubung ke repo -> 400 dengan pesan Indonesia", async () => {
    const plainWorkspace = await prisma.workspace.create({
      data: { name: `Tanpa Repo ${runId}`, ownerId: owner.id },
    });
    const plainBoard = await prisma.board.create({
      data: { title: `Tanpa Repo Board ${runId}`, workspaceId: plainWorkspace.id },
    });

    try {
      const res = await api
        .get(`/api/gitea/boards/${plainBoard.id}/commits`)
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("belum terhubung ke repo Gitea");
    } finally {
      await prisma.board.deleteMany({ where: { id: plainBoard.id } });
      await prisma.workspace.deleteMany({ where: { id: plainWorkspace.id } });
    }
  });

  test("non-anggota ditolak 403", async () => {
    const outsider = await prisma.user.create({
      data: {
        email: `push-outsider-${runId}@example.com`,
        name: "Outsider",
        passwordHash: "x",
      },
    });
    const outsiderToken = jwt.sign(
      { sub: outsider.id, email: outsider.email },
      process.env.JWT_SECRET,
    );

    try {
      const res = await api
        .get(`/api/gitea/boards/${sameCaseBoard.id}/commits`)
        .set("Authorization", `Bearer ${outsiderToken}`);

      expect(res.status).toBe(403);
    } finally {
      await prisma.user.deleteMany({ where: { id: outsider.id } });
    }
  });
});

describe("GET /api/gitea/boards/:boardId/branches", () => {
  let listBranchesSpy;

  beforeEach(async () => {
    jest
      .spyOn(authService, "getDecryptedPat")
      .mockReturnValue("fake-pat");
    listBranchesSpy = jest
      .spyOn(giteaService.GiteaClient.prototype, "listBranches")
      .mockResolvedValue([{ name: "main" }, { name: "feat/login" }]);
    await prisma.user.update({
      where: { id: owner.id },
      data: { giteaPat: "dummy-encrypted-pat" },
    });
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await prisma.user.update({
      where: { id: owner.id },
      data: { giteaPat: null },
    });
  });

  test("mengembalikan daftar nama cabang repo workspace", async () => {
    const res = await api
      .get(`/api/gitea/boards/${sameCaseBoard.id}/branches`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      owner: REPO_OWNER,
      repo: REPO_NAME,
      branches: ["main", "feat/login"],
    });
    expect(listBranchesSpy).toHaveBeenCalledWith(REPO_OWNER, REPO_NAME);
  });
});

describe("GET /api/gitea/boards/:boardId/push-events", () => {
  test("(c) mengembalikan event push untuk repo workspace yang terhubung", async () => {
    const res = await api
      .get(`/api/gitea/boards/${sameCaseBoard.id}/push-events`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.events)).toBe(true);
    expect(res.body.events.map((e) => e.id)).toContain(validEventId);
  });

  test("(d) repo beda huruf besar/kecil tetap cocok (case-insensitive)", async () => {
    // Payload memakai huruf kecil; workspace menyimpan huruf besar.
    const res = await postWebhook(
      makePayload({
        repository: {
          name: REPO_NAME.toLowerCase(),
          owner: { login: REPO_OWNER.toLowerCase(), name: "AGSATU" },
        },
      }),
    );
    expect(res.status).toBe(200);

    const stored = await prisma.giteaPushEvent.findFirst({
      where: {
        repoOwner: REPO_OWNER,
        repoName: REPO_NAME,
        branch: "main",
      },
      orderBy: { createdAt: "desc" },
    });
    expect(stored).not.toBeNull();
    caseEventId = stored.id;

    const list = await api
      .get(`/api/gitea/boards/${upperCaseBoard.id}/push-events`)
      .set("Authorization", `Bearer ${token}`);

    expect(list.status).toBe(200);
    expect(list.body.events.map((e) => e.id)).toContain(caseEventId);
  });
});
