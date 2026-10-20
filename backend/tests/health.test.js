// tests/health.test.js
// /api/health harus mengecek koneksi database, bukan cuma proses hidup.
// Prisma dimock supaya kondisi DB mati bisa diuji tanpa mematikan Postgres.

const request = require("supertest");

jest.mock("../src/config/prisma", () => ({
  $queryRaw: jest.fn(),
  $disconnect: jest.fn(),
}));

const prisma = require("../src/config/prisma");
const app = require("../src/index");

describe("GET /api/health", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("200 dan status ok saat database sehat", async () => {
    prisma.$queryRaw.mockResolvedValue([{ "?column?": 1 }]);

    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.database).toBe("up");
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  test("503 saat database tidak bisa dijangkau", async () => {
    prisma.$queryRaw.mockRejectedValue(new Error("database mati"));

    const res = await request(app).get("/api/health");

    expect(res.status).toBe(503);
    expect(res.body.status).toBe("unavailable");
    expect(res.body.database).toBe("down");
  });
});
