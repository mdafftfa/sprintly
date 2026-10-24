// src/services/giteaOAuthService.js
const crypto = require("crypto");
const fetch = require("node-fetch");
const prisma = require("../config/prisma");
const env = require("../config/env");
const ApiError = require("../utils/apiError");

// Penyimpanan "state" OAuth sementara buat proteksi CSRF, in-memory saja
// (cukup untuk backend single-instance; state cuma hidup beberapa menit).
const pendingStates = new Map(); // state -> timestamp
const STATE_TTL_MS = 5 * 60 * 1000;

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

/** Tukar authorization code dari Gitea jadi access token. */
async function exchangeCodeForToken(code) {
  const base = env.gitea.baseUrl.replace(/\/+$/, "");
  const res = await fetch(`${base}/login/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: env.gitea.oauth.clientId,
      client_secret: env.gitea.oauth.clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: env.gitea.oauth.redirectUri,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Gitea OAuth token exchange gagal (${res.status}): ${body.slice(0, 200)}`,
    );
  }
  const data = await res.json();
  return data.access_token;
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
  const accessToken = await exchangeCodeForToken(code);
  const profile = await fetchGiteaProfile(accessToken);
  const user = await findOrCreateUserFromGiteaProfile(profile);
  return user;
}

module.exports = {
  buildAuthorizeUrl,
  loginOrRegisterViaGitea,
};
