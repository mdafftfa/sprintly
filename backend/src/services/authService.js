// src/services/authService.js
const bcrypt = require("bcryptjs");
const prisma = require("../config/prisma");
const ApiError = require("../utils/apiError");
const { encrypt, decrypt } = require("../utils/crypto");

const SALT_ROUNDS = 12;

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

  const { passwordHash, giteaPat, ...safe } = user;
  return safe;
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
  return prisma.user.update({
    where: { id: userId },
    data: {
      giteaPat: encrypted,
      giteaUsername: username || giteaUser?.login || null,
    },
    select: { id: true, email: true, name: true, giteaUsername: true },
  });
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
  return prisma.user.update({
    where: { id: userId },
    data: { giteaPat: null, giteaUsername: null },
    select: { id: true, email: true, name: true, giteaUsername: true },
  });
}

function getDecryptedPat(userRecord) {
  if (!userRecord.giteaPat) return null;
  return decrypt(userRecord.giteaPat);
}

module.exports = {
  register,
  login,
  updateGiteaPat,
  updateAvatar,
  removeGiteaPat,
  getDecryptedPat,
};
