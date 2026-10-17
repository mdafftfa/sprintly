// src/index.js
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const path = require("path");
const env = require("./config/env");
const { errorHandler, notFoundHandler } = require("./middlewares/errorHandler");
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

const app = express();

// Di belakang reverse proxy (nginx, dsb.) butuh ini supaya req.ip dan
// req.secure membaca X-Forwarded-For / X-Forwarded-Proto, bukan IP proxy.
if (env.trustProxy) {
  app.set("trust proxy", Number(env.trustProxy) || env.trustProxy);
}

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

// File statis (avatar, dll.) — disajikan dari folder backend/uploads
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

// Health check
app.get("/api/health", (req, res) =>
  res.json({ status: "ok", time: new Date().toISOString() }),
);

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

const server = app.listen(env.port, () => {
  console.log(`AGSATU Task Manager API running on port ${env.port}`);
});

// Graceful shutdown
process.on("SIGTERM", () => server.close(() => process.exit(0)));
process.on("SIGINT", () => server.close(() => process.exit(0)));

module.exports = app;
