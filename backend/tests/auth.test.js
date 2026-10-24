// tests/auth.test.js
// Test integration alur auth lewat HTTP (supertest), memakai instance Express
// yang sama dengan produksi: router auth + express.json + errorHandler.
// Database yang dipakai adalah database test (lihat tests/setupEnv.js).

const express = require("express");
const request = require("supertest");
const jwt = require("jsonwebtoken");

const authRoutes = require("../src/routes/authRoutes");
const { errorHandler } = require("../src/middlewares/errorHandler");
const prisma = require("../src/config/prisma");

const app = express();
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use(errorHandler);

const PASSWORD = "rahasia123";
const runId = `${Date.now()}-${process.pid}`;
const seededEmail = `test-register-${runId}@example.com`;
const unknownEmail = `test-missing-${runId}@example.com`;
const createdEmails = [seededEmail];

const api = request(app);

// Hasil register pertama dipakai ulang oleh test "register sukses".
let registerResponse;

beforeAll(async () => {
  registerResponse = await api
    .post("/api/auth/register")
    .send({ email: seededEmail, name: "Test User", password: PASSWORD });
});

afterAll(async () => {
  // Bersihkan hanya data yang dibuat test ini (di database test).
  await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
  await prisma.$disconnect();
});

describe("POST /api/auth/register", () => {
  test("register sukses mengembalikan 201, data user tanpa passwordHash, dan token JWT valid", async () => {
    expect(registerResponse.status).toBe(201);

    const { user, token } = registerResponse.body;
    expect(user).toBeDefined();
    expect(user.email).toBe(seededEmail);
    expect(user.name).toBe("Test User");
    expect(user.id).toBeTruthy();
    expect(user).not.toHaveProperty("passwordHash");
    expect(user).not.toHaveProperty("password_hash");
    expect(typeof token).toBe("string");

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    expect(payload.sub).toBe(user.id);
    expect(payload.email).toBe(seededEmail);

    // Benar-benar tersimpan di database test.
    const stored = await prisma.user.findUnique({ where: { email: seededEmail } });
    expect(stored).not.toBeNull();
    expect(stored.passwordHash).toBeTruthy();
    expect(stored.passwordHash).not.toBe(PASSWORD);
  });

  test("register dengan email yang sudah dipakai gagal dengan 409", async () => {
    const res = await api
      .post("/api/auth/register")
      .send({ email: seededEmail, name: "User Lain", password: PASSWORD });

    expect(res.status).toBe(409);
    expect(res.body.error).toBeDefined();

    // Tidak ada duplikat user dengan email yang sama.
    const count = await prisma.user.count({ where: { email: seededEmail } });
    expect(count).toBe(1);
  });
});

describe("POST /api/auth/login", () => {
  test("login sukses mengembalikan 200 dan token JWT", async () => {
    const res = await api
      .post("/api/auth/login")
      .send({ email: seededEmail, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe(seededEmail);
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(typeof res.body.token).toBe("string");

    const payload = jwt.verify(res.body.token, process.env.JWT_SECRET);
    expect(payload.sub).toBe(res.body.user.id);
  });

  test("login dengan password salah gagal dengan 401", async () => {
    const res = await api
      .post("/api/auth/login")
      .send({ email: seededEmail, password: "password-salah" });

    expect(res.status).toBe(401);
    expect(res.body.token).toBeUndefined();
    expect(res.body.error).toBeDefined();
  });

  test("login dengan email tidak terdaftar gagal dengan 401", async () => {
    const res = await api
      .post("/api/auth/login")
      .send({ email: unknownEmail, password: PASSWORD });

    expect(res.status).toBe(401);
    expect(res.body.token).toBeUndefined();
  });
});
