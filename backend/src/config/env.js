// src/config/env.js
const dotenv = require("dotenv");
dotenv.config();

const env = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  // Jumlah hop reverse proxy (mis. 1 di belakang nginx) supaya req.ip/
  // req.secure membaca X-Forwarded-* dengan benar. Kosong = tidak di-set.
  trustProxy: process.env.TRUST_PROXY,
  databaseUrl: process.env.DATABASE_URL,
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  },
  gitea: {
    baseUrl: process.env.GITEA_BASE_URL || "https://gitea.agsatu.net",
    webhookSecret: process.env.GITEA_WEBHOOK_SECRET,
    oauth: {
      clientId: process.env.GITEA_OAUTH_CLIENT_ID,
      clientSecret: process.env.GITEA_OAUTH_CLIENT_SECRET,
      // URL callback backend ini yang didaftarkan sebagai "Redirect URI" di
      // pengaturan OAuth2 App pada Gitea. Wajib persis sama (termasuk trailing slash).
      redirectUri: process.env.GITEA_OAUTH_REDIRECT_URI,
    },
  },
  // URL publik backend ini, dipakai sebagai target saat auto-register webhook
  // ke Gitea (harus bisa diakses dari server Gitea, bukan cuma localhost).
  backendUrl:
    process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5000}`,
  patEncryptionKey: process.env.PAT_ENCRYPTION_KEY,
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
  smtp: {
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM,
  },
};

// Validasi env wajib saat start — gagal cepat dengan pesan jelas, bukan
// error membingungkan saat request pertama masuk.
const required = [
  { key: "DATABASE_URL", value: env.databaseUrl },
  { key: "JWT_SECRET", value: env.jwt.secret },
  { key: "PAT_ENCRYPTION_KEY", value: env.patEncryptionKey },
];
const missing = required.filter((item) => !item.value).map((item) => item.key);
if (missing.length > 0) {
  console.error(
    `[env] Variabel wajib belum diisi: ${missing.join(", ")}. ` +
      "Isi di backend/.env (lihat backend/.env.example) lalu jalankan ulang.",
  );
  process.exit(1);
}

module.exports = env;
