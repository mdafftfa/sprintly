// src/index.js
const express = require("express");
const cors = require("cors");
const compression = require("compression");
const helmet = require("helmet");
const morgan = require("morgan");
const crypto = require("crypto");
const path = require("path");
const env = require("./config/env");
const prisma = require("./config/prisma");
const { errorHandler, notFoundHandler } = require("./middlewares/errorHandler");
const { createRateLimiter } = require("./middlewares/rateLimit");
const timeTrackingRoutes = require("./routes/timeTrackingRoutes");
const authRoutes = require("./routes/authRoutes");
const workspaceRoutes = require("./routes/workspaceRoutes");
const boardRoutes = require("./routes/boardRoutes");
const listRoutes = require("./routes/listRoutes");
const cardRoutes = require("./routes/cardRoutes");
const labelRoutes = require("./routes/labelRoutes");
const commentRoutes = require("./routes/commentRoutes");
const giteaRoutes = require("./routes/giteaRoutes");
const docRoutes = require("./routes/docRoutes");
const {
  startDueReminderScheduler,
} = require("./services/dueReminderService");

const app = express();

// Di belakang reverse proxy (nginx, dsb.) butuh ini supaya req.ip dan
// req.secure membaca X-Forwarded-For / X-Forwarded-Proto, bukan IP proxy.
if (env.trustProxy) {
  app.set("trust proxy", Number(env.trustProxy) || env.trustProxy);
}

// crossOriginResourcePolicy dibuat cross-origin karena avatar/upload disajikan
// dari origin backend dan di-embed frontend di port/origin berbeda.
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);
app.use(compression());
app.use(cors({ origin: env.frontendUrl, credentials: true }));
app.use(
  express.json({
    limit: "5mb",
    // Simpan body mentah (sebelum di-parse) khusus buat verifikasi signature
    // webhook Gitea — HMAC harus dihitung dari byte asli, bukan hasil
    // JSON.stringify() ulang yang formatnya bisa beda dari yang dikirim Gitea.
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  }),
);
if (env.nodeEnv === "development") {
  app.use(morgan("dev"));
}

// Request id: dipakai di log error 5xx dan dikembalikan ke client lewat header
// supaya satu error bisa ditelusuri tanpa membocorkan detail internal.
app.use((req, res, next) => {
  req.id = req.headers["x-request-id"] || crypto.randomUUID();
  res.setHeader("X-Request-Id", req.id);
  next();
});

// Rate limit global yang longgar. Limit ketat tetap ada di route sensitif
// (login/reset password) lewat createRateLimiter yang sama.
app.use(
  "/api",
  createRateLimiter({
    windowMs: 60 * 1000,
    max: 600,
    message: "Terlalu banyak request. Coba lagi sebentar lagi.",
  }),
);

// File statis (avatar, dll.) — disajikan dari folder backend/uploads
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

// Health check: ikut mengecek koneksi database, bukan cuma proses hidup.
// 200 = sehat, 503 = database tidak bisa dijangkau.
app.get("/api/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "up", time: new Date().toISOString() });
  } catch (err) {
    console.error(`[health] request=${req.id} database check failed:`, err.message);
    res
      .status(503)
      .json({ status: "unavailable", database: "down", time: new Date().toISOString() });
  }
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/boards", boardRoutes);
app.use("/api/lists", listRoutes);
app.use("/api/cards", cardRoutes);
app.use("/api/labels", labelRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/gitea", giteaRoutes);
app.use("/api/time-tracking", timeTrackingRoutes);
app.use("/api", docRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

const FORCE_EXIT_MS = 10 * 1000;
const REQUEST_TIMEOUT_MS = 30 * 1000;

/**
 * Tutup server dan koneksi database dengan rapi. Kalau masih ada koneksi yang
 * menggantung, proses dipaksa keluar setelah 10 detik.
 */
function startServer() {
  const server = app.listen(env.port, () => {
    console.log(`AGSATU Task Manager API running on port ${env.port}`);
  });

  // Reminder tenggat berjalan di proses ini (tanpa cron eksternal). Dedupe
  // di database membuat aman walau server restart atau dijalankan berkali-kali.
  const stopDueReminders = startDueReminderScheduler();

  // Batas waktu request yang wajar supaya koneksi macet tidak menahan proses.
  server.requestTimeout = REQUEST_TIMEOUT_MS;
  server.headersTimeout = REQUEST_TIMEOUT_MS;

  let shuttingDown = false;
  const shutdown = (signal, error) => {
    if (shuttingDown) return;
    shuttingDown = true;

    if (error) {
      console.error(`[server] ${signal}:`, error);
    }
    console.log(`[server] ${signal} diterima, menutup server...`);

    stopDueReminders();

    const forceExit = setTimeout(() => {
      console.error("[server] shutdown melebihi 10 detik, keluar paksa.");
      process.exit(1);
    }, FORCE_EXIT_MS);
    forceExit.unref();

    server.close(async (closeErr) => {
      try {
        await prisma.$disconnect();
      } catch (disconnectErr) {
        console.error("[server] gagal disconnect Prisma:", disconnectErr.message);
        closeErr = closeErr || disconnectErr;
      }
      clearTimeout(forceExit);
      process.exit(closeErr ? 1 : 0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("unhandledRejection", (reason) =>
    shutdown("unhandledRejection", reason),
  );
  process.on("uncaughtException", (err) =>
    shutdown("uncaughtException", err),
  );

  return server;
}

// Hanya listen saat dijalankan langsung (`node src/index.js`), bukan saat
// di-require test — test memakai instance app tanpa membuka port.
if (require.main === module) {
  startServer();
}

module.exports = app;
