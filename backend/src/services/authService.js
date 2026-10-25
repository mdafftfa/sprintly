// src/services/authService.js
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const prisma = require("../config/prisma");
const ApiError = require("../utils/apiError");
const { encrypt, decrypt } = require("../utils/crypto");
const { sendMail } = require("../utils/mailer");
const env = require("../config/env");

const SALT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 jam

async function register({ email, name, password }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw ApiError.conflict("Email already registered");
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: { email, name, passwordHash },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      giteaUsername: true,
    },
  });
  return user;
}

async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  if (!user.passwordHash) {
    throw ApiError.unauthorized(
      'Akun ini terdaftar via Gitea dan belum punya password. Silakan login dengan tombol "Masuk dengan Gitea".',
    );
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  // Token Gitea (PAT & OAuth) tidak boleh ikut ke response/JWT.
  const {
    passwordHash,
    giteaPat,
    giteaOAuthAccessToken,
    giteaOAuthRefreshToken,
    giteaOAuthExpiresAt,
    ...safe
  } = user;
  return {
    ...safe,
    hasGiteaPat: !!giteaPat,
    // true kalau API Gitea bisa dipakai: lewat PAT atau lewat login Gitea (OAuth).
    hasGiteaAccess: !!(giteaPat || giteaOAuthAccessToken),
  };
}

async function updateGiteaPat(userId, pat, username) {
  // Lazy require untuk menghindari circular dependency (giteaService juga
  // require authService untuk decrypt PAT saat bikin GiteaClient).
  const { GiteaClient } = require("./giteaService");
  const client = new GiteaClient(pat);

  let giteaUser;
  try {
    giteaUser = await client.testConnection();
  } catch (err) {
    throw ApiError.badRequest(
      "PAT tidak valid atau gagal terhubung ke Gitea. Periksa kembali token-nya.",
    );
  }

  const encrypted = encrypt(pat);
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      giteaPat: encrypted,
      giteaUsername: username || giteaUser?.login || null,
    },
    select: { id: true, email: true, name: true, giteaUsername: true },
  });
  return { ...user, hasGiteaPat: true, hasGiteaAccess: true };
}

async function updateAvatar(userId, avatarUrl) {
  return prisma.user.update({
    where: { id: userId },
    data: { avatarUrl },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      giteaUsername: true,
    },
  });
}

async function removeGiteaPat(userId) {
  // Untuk akun hasil OAuth Gitea, giteaUsername adalah identitas login-nya
  // (dipakai juga untuk mengecualikan pusher dari notifikasi push). Jadi hanya
  // dihapus kalau akun ini tidak terhubung lewat OAuth.
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { giteaOAuthId: true, giteaOAuthAccessToken: true },
  });

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      giteaPat: null,
      ...(!existing?.giteaOAuthId && { giteaUsername: null }),
    },
    select: { id: true, email: true, name: true, giteaUsername: true },
  });
  // Memutus PAT TIDAK menghapus token OAuth: user yang login lewat Gitea tetap
  // punya akses API sampai dia logout / refresh token-nya mati.
  return {
    ...user,
    hasGiteaPat: false,
    hasGiteaAccess: !!existing?.giteaOAuthAccessToken,
  };
}

// Helper lokal (tidak diekspor): nama user bisa dipilih sendiri saat register,
// jadi harus di-escape sebelum ditempel ke HTML email.
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getDecryptedPat(userRecord) {
  if (!userRecord.giteaPat) return null;
  return decrypt(userRecord.giteaPat);
}

/**
 * Minta reset password. SELALU sukses tanpa membedakan email terdaftar atau
 * tidak (mencegah orang lain mengetes email siapa saja yang punya akun).
 */
async function requestPasswordReset(email) {
  const user = await prisma.user.findUnique({ where: { email } });

  // Akun sengaja tidak diberi tahu kalau emailnya tidak ketemu — endpoint
  // ini selalu "berhasil" dari sudut pandang pemanggil.
  if (!user) return;

  // Akun hasil OAuth Gitea tanpa password: reset password tetap diperbolehkan
  // (jadi cara dia "menambahkan" password kalau nanti mau login manual juga).
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordResetToken: tokenHash,
      passwordResetExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    },
  });

  const resetUrl = `${env.frontendUrl.replace(/\/+$/, "")}/reset-password?token=${rawToken}`;
  // Sengaja TIDAK di-await: kalau SMTP gagal, respons tetap generic & cepat
  // sama seperti email yang tidak terdaftar (hindari account enumeration).
  sendMail({
    to: user.email,
    subject: "Reset Password — AGSATU Task Manager",
    text: `Halo ${user.name},\n\nAda permintaan reset password untuk akun ini. Klik link berikut untuk membuat password baru (berlaku 1 jam):\n${resetUrl}\n\nKalau kamu tidak meminta ini, abaikan saja email ini.`,
    html: `<p>Halo ${escapeHtml(user.name)},</p><p>Ada permintaan reset password untuk akun ini. Klik link berikut untuk membuat password baru (berlaku 1 jam):</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>Kalau kamu tidak meminta ini, abaikan saja email ini.</p>`,
  }).catch((err) =>
    console.warn("[mailer] gagal kirim email reset password:", err.message),
  );
}

async function resetPassword(rawToken, newPassword) {
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

  const user = await prisma.user.findUnique({
    where: { passwordResetToken: tokenHash },
  });
  if (
    !user ||
    !user.passwordResetExpires ||
    user.passwordResetExpires < new Date()
  ) {
    throw ApiError.badRequest(
      "Link reset password tidak valid atau sudah kedaluwarsa. Minta link baru.",
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      passwordResetToken: null,
      passwordResetExpires: null,
    },
  });
}

module.exports = {
  register,
  login,
  updateGiteaPat,
  updateAvatar,
  removeGiteaPat,
  getDecryptedPat,
  requestPasswordReset,
  resetPassword,
};
