// src/services/giteaOAuthService.js
const crypto = require("crypto");
const fetch = require("node-fetch");
const prisma = require("../config/prisma");
const env = require("../config/env");
const ApiError = require("../utils/apiError");
const { encrypt, decrypt } = require("../utils/crypto");

// Penyimpanan "state" OAuth sementara buat proteksi CSRF, in-memory saja
// (cukup untuk backend single-instance; state cuma hidup beberapa menit).
const pendingStates = new Map(); // state -> timestamp
const STATE_TTL_MS = 5 * 60 * 1000;

// Gitea default ACCESS_TOKEN_EXPIRATION_TIME = 3600 detik. Dipakai cuma kalau
// respons token tidak mengirim expires_in.
const ACCESS_TOKEN_FALLBACK_SECONDS = 3600;

function cleanupExpiredStates() {
  const now = Date.now();
  for (const [state, ts] of pendingStates.entries()) {
    if (now - ts > STATE_TTL_MS) pendingStates.delete(state);
  }
}

function createState() {
  cleanupExpiredStates();
  const state = crypto.randomBytes(16).toString("hex");
  pendingStates.set(state, Date.now());
  return state;
}

function consumeState(state) {
  cleanupExpiredStates();
  if (!state || !pendingStates.has(state)) return false;
  pendingStates.delete(state);
  return true;
}

function assertConfigured() {
  const { clientId, clientSecret, redirectUri } = env.gitea.oauth;
  if (!clientId || !clientSecret || !redirectUri) {
    throw ApiError.internal(
      "Login Gitea belum dikonfigurasi di server (GITEA_OAUTH_CLIENT_ID / CLIENT_SECRET / REDIRECT_URI belum diisi)",
    );
  }
}

/** URL buat redirect browser user ke halaman authorize Gitea. */
function buildAuthorizeUrl() {
  assertConfigured();
  const state = createState();
  const base = env.gitea.baseUrl.replace(/\/+$/, "");
  const params = new URLSearchParams({
    client_id: env.gitea.oauth.clientId,
    redirect_uri: env.gitea.oauth.redirectUri,
    response_type: "code",
    state,
  });
  return `${base}/login/oauth/authorize?${params.toString()}`;
}

function tokenEndpointUrl() {
  const base = env.gitea.baseUrl.replace(/\/+$/, "");
  return `${base}/login/oauth/access_token`;
}

/**
 * Hitung waktu kedaluwarsa dari respons token Gitea.
 * Kalau `expires_in` tidak dikirim, pakai default Gitea (1 jam) supaya token
 * tetap di-refresh sebelum benar-benar mati.
 */
function expiresAtFromResponse(data) {
  const seconds = Number(data?.expires_in);
  const ttl =
    Number.isFinite(seconds) && seconds > 0
      ? seconds
      : ACCESS_TOKEN_FALLBACK_SECONDS;
  return new Date(Date.now() + ttl * 1000);
}

async function requestToken(body) {
  const res = await fetch(tokenEndpointUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Gitea OAuth ${body.grant_type} gagal (${res.status}): ${text.slice(0, 200)}`,
    );
  }
  const data = await res.json();
  if (!data?.access_token) {
    throw new Error("Gitea OAuth tidak mengembalikan access_token");
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || null,
    expiresAt: expiresAtFromResponse(data),
  };
}

/**
 * Tukar authorization code dari Gitea jadi paket token.
 *
 * Gitea mengirim access_token + refresh_token + expires_in. Access token OAuth
 * berumur pendek (default 1 jam), jadi refresh_token WAJIB ikut disimpan —
 * kalau tidak, user OAuth harus login ulang tiap jam (dan tetap tidak punya
 * akses API tanpa PAT).
 */
async function exchangeCodeForToken(code) {
  assertConfigured();
  return requestToken({
    client_id: env.gitea.oauth.clientId,
    client_secret: env.gitea.oauth.clientSecret,
    code,
    grant_type: "authorization_code",
    redirect_uri: env.gitea.oauth.redirectUri,
  });
}

/**
 * Tukar refresh token jadi access token baru.
 * Gitea merotasi refresh token, jadi hasilnya selalu dipakai untuk mengganti
 * nilai yang tersimpan (kalau respons tidak mengirim refresh baru, nilai lama
 * dipertahankan).
 */
async function refreshAccessToken(refreshToken) {
  assertConfigured();
  if (!refreshToken) {
    throw new Error("Refresh token Gitea tidak tersedia");
  }
  const tokens = await requestToken({
    client_id: env.gitea.oauth.clientId,
    client_secret: env.gitea.oauth.clientSecret,
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
  return { ...tokens, refreshToken: tokens.refreshToken || refreshToken };
}

/** Simpan paket token OAuth (terenkripsi AES-256-GCM) ke user. */
async function saveTokens(userId, tokens) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      giteaOAuthAccessToken: encrypt(tokens.accessToken),
      giteaOAuthRefreshToken: tokens.refreshToken
        ? encrypt(tokens.refreshToken)
        : null,
      giteaOAuthExpiresAt: tokens.expiresAt,
    },
  });
}

/** Baca token OAuth user dalam bentuk terdekripsi; null kalau belum ada. */
function readTokens(user) {
  return {
    accessToken: user?.giteaOAuthAccessToken
      ? decrypt(user.giteaOAuthAccessToken)
      : null,
    refreshToken: user?.giteaOAuthRefreshToken
      ? decrypt(user.giteaOAuthRefreshToken)
      : null,
    expiresAt: user?.giteaOAuthExpiresAt || null,
  };
}

/** Ambil profil Gitea pemilik access token. */
async function fetchGiteaProfile(accessToken) {
  const base = env.gitea.baseUrl.replace(/\/+$/, "");
  const res = await fetch(`${base}/api/v1/user`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Gagal mengambil profil Gitea (${res.status})`);
  }
  return res.json();
}

/**
 * Cari user existing berdasarkan giteaOAuthId, atau link ke akun dengan
 * email yang sama kalau sudah ada, atau buat user baru kalau belum ada
 * sama sekali. Akun hasil register via Gitea tidak punya password (login
 * password biasa jadi tidak bisa dipakai sampai user set password sendiri).
 */
async function findOrCreateUserFromGiteaProfile(profile) {
  const giteaOAuthId = String(profile.id);

  let user = await prisma.user.findUnique({ where: { giteaOAuthId } });
  if (user) return user;

  if (profile.email) {
    const existingByEmail = await prisma.user.findUnique({
      where: { email: profile.email },
    });
    if (existingByEmail) {
      return prisma.user.update({
        where: { id: existingByEmail.id },
        data: {
          giteaOAuthId,
          giteaUsername: existingByEmail.giteaUsername || profile.login,
          avatarUrl: existingByEmail.avatarUrl || profile.avatar_url || null,
        },
      });
    }
  }

  return prisma.user.create({
    data: {
      email: profile.email || `${profile.login}@gitea.local`,
      name: profile.full_name?.trim() || profile.login,
      passwordHash: null,
      avatarUrl: profile.avatar_url || null,
      giteaOAuthId,
      giteaUsername: profile.login,
    },
  });
}

async function loginOrRegisterViaGitea(code, state) {
  if (!consumeState(state)) {
    throw ApiError.unauthorized(
      "State OAuth tidak valid atau sudah kedaluwarsa, coba login lagi",
    );
  }
  const tokens = await exchangeCodeForToken(code);
  const profile = await fetchGiteaProfile(tokens.accessToken);
  const user = await findOrCreateUserFromGiteaProfile(profile);
  // Token langsung disimpan supaya user OAuth bisa memakai Gitea API tanpa PAT.
  return saveTokens(user.id, tokens);
}

module.exports = {
  buildAuthorizeUrl,
  loginOrRegisterViaGitea,
  exchangeCodeForToken,
  refreshAccessToken,
  saveTokens,
  readTokens,
};
