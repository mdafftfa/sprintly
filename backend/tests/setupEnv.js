// tests/setupEnv.js
// Dijalankan sebelum setiap file test dieksekusi (jest setupFiles), supaya
// modul aplikasi (config/env, config/prisma) membaca env test, bukan env dev.

const path = require("path");
const dotenv = require("dotenv");

process.env.NODE_ENV = "test";

// Muat backend/.env untuk ambil DATABASE_URL, JWT_SECRET, PAT_ENCRYPTION_KEY,
// dst. dotenv tidak menimpa env yang sudah ada, jadi nilai dari command line
// tetap menang.
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const { getTestDatabaseUrl } = require("./testDatabase");

// Kunci penting: arahkan PrismaClient ke database test.
process.env.DATABASE_URL = getTestDatabaseUrl();

// Nilai fallback supaya test tetap jalan walau .env tidak lengkap.
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret";
process.env.PAT_ENCRYPTION_KEY =
  process.env.PAT_ENCRYPTION_KEY || "0".repeat(64);
