// tests/giteaOAuthToken.test.js
// Test integrasi token OAuth Gitea ke database test, tanpa jaringan nyata:
// modul `node-fetch` di-mock seluruhnya.
//
// Yang dibuktikan:
//   (a) callback OAuth menyimpan access + refresh token TERENKRIPSI + expiry
//   (b) getClientForUser memakai token OAuth (skema Bearer) saat PAT kosong
//   (c) 401 dari Gitea memicu refresh token, lalu request diulang sekali
//   (d) token yang hampir kedaluwarsa di-refresh sebelum request
//   (e) refresh gagal -> 401 dengan pesan Indonesia + code GITEA_SESSION_EXPIRED,
//       tanpa ada token nyata di DB
//   (f) PAT tetap prioritas di atas token OAuth
//   (g) middleware auth menandai hasGiteaAccess tanpa membocorkan token
//   (h) memutus PAT tidak menghapus token OAuth

// Env HARUS di-set sebelum modul aplikasi di-require: config/env membaca
// process.env sekali saat modul dimuat (setupFiles sudah memuat .env lebih dulu).
const GITEA_BASE = "https://gitea.test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret";
process.env.GITEA_BASE_URL = GITEA_BASE;
process.env.GITEA_OAUTH_CLIENT_ID =
  process.env.GITEA_OAUTH_CLIENT_ID || "test-client-id";
process.env.GITEA_OAUTH_CLIENT_SECRET =
  process.env.GITEA_OAUTH_CLIENT_SECRET || "test-client-secret";
process.env.GITEA_OAUTH_REDIRECT_URI =
  process.env.GITEA_OAUTH_REDIRECT_URI ||
  "http://localhost:5000/api/auth/gitea/callback";

jest.mock("node-fetch", () => jest.fn());

const jwt = require("jsonwebtoken");
const fetchMock = require("node-fetch");

const prisma = require("../src/config/prisma");
const { encrypt, decrypt } = require("../src/utils/crypto");

const giteaOAuthService = require("../src/services/giteaOAuthService");
const giteaService = require("../src/services/giteaService");
const authService = require("../src/services/authService");
const { authenticate } = require("../src/middlewares/auth");

const runId = `${Date.now()}-${process.pid}`;
const EMAIL_PREFIX = `oauth-token-${runId}`;

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  };
}

function authHeaderOf(callIndex = -1) {
  const call = fetchMock.mock.calls.at(callIndex);
  return call?.[1]?.headers?.Authorization;
}

function urlOf(callIndex = -1) {
  return fetchMock.mock.calls.at(callIndex)?.[0];
}

async function createUser({
  pat = null,
  accessToken = null,
  refreshToken = null,
  expiresAt = null,
  giteaOAuthId = null,
} = {}) {
  return prisma.user.create({
    data: {
      email: `${EMAIL_PREFIX}-${Math.random().toString(36).slice(2, 8)}@example.com`,
      name: "OAuth Token Tester",
      passwordHash: "not-used-in-this-test",
      giteaPat: pat ? encrypt(pat) : null,
      giteaOAuthId,
      giteaOAuthAccessToken: accessToken ? encrypt(accessToken) : null,
      giteaOAuthRefreshToken: refreshToken ? encrypt(refreshToken) : null,
      giteaOAuthExpiresAt: expiresAt,
    },
  });
}

beforeEach(() => {
  fetchMock.mockReset();
});

afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { startsWith: EMAIL_PREFIX } },
  });
  await prisma.$disconnect();
});

describe("token OAuth Gitea", () => {
  test("(a) callback OAuth menyimpan access & refresh token terenkripsi", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, {
          access_token: "oauth-access-1",
          refresh_token: "oauth-refresh-1",
          expires_in: 3600,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          id: 900000 + Math.floor(Math.random() * 1000),
          login: "alice",
          email: `${EMAIL_PREFIX}-callback@example.com`,
          full_name: "Alice",
          avatar_url: null,
        }),
      );

    // State dibuat lewat buildAuthorizeUrl supaya test memakai alur yang sama
    // dengan endpoint /auth/gitea/authorize.
    const authorizeUrl = new URL(giteaOAuthService.buildAuthorizeUrl());
    const state = authorizeUrl.searchParams.get("state");
    expect(state).toBeTruthy();

    const returned = await giteaOAuthService.loginOrRegisterViaGitea(
      "kode-otorisasi",
      state,
    );

    // Nilai mentah tidak boleh tersimpan / terbaca dari objek user.
    expect(returned.giteaOAuthAccessToken).not.toBe("oauth-access-1");
    expect(decrypt(returned.giteaOAuthAccessToken)).toBe("oauth-access-1");
    expect(decrypt(returned.giteaOAuthRefreshToken)).toBe("oauth-refresh-1");

    const stored = await prisma.user.findUnique({ where: { id: returned.id } });
    expect(stored.giteaOAuthAccessToken).not.toBe("oauth-access-1");
    expect(decrypt(stored.giteaOAuthAccessToken)).toBe("oauth-access-1");
    expect(decrypt(stored.giteaOAuthRefreshToken)).toBe("oauth-refresh-1");
    expect(stored.giteaOAuthExpiresAt.getTime()).toBeGreaterThan(Date.now());

    // Token exchange memakai grant authorization_code.
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.grant_type).toBe("authorization_code");
  });

  test("(b) getClientForUser memakai token OAuth (Bearer) saat PAT kosong", async () => {
    const user = await createUser({
      accessToken: "oauth-access-2",
      refreshToken: "oauth-refresh-2",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    fetchMock.mockResolvedValueOnce(jsonResponse(200, { login: "alice" }));

    const { client, giteaUsername } = await giteaService.getClientForUser(
      user.id,
    );
    const me = await client.testConnection();

    expect(me.login).toBe("alice");
    expect(urlOf()).toBe(`${GITEA_BASE}/api/v1/user`);
    expect(authHeaderOf()).toBe("Bearer oauth-access-2");
    expect(giteaUsername).toBeNull();
  });

  test("(c) 401 dari Gitea memicu refresh token lalu request diulang", async () => {
    const user = await createUser({
      accessToken: "oauth-access-lama",
      refreshToken: "oauth-refresh-lama",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // belum kedaluwarsa
    });

    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { message: "token is expired" }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          access_token: "oauth-access-baru",
          refresh_token: "oauth-refresh-baru",
          expires_in: 3600,
        }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { login: "alice" }));

    const { client } = await giteaService.getClientForUser(user.id);
    const me = await client.testConnection();

    expect(me.login).toBe("alice");
    // Request ke-2 = refresh token, request ke-3 = ulangan dengan token baru.
    expect(urlOf(1)).toBe(`${GITEA_BASE}/login/oauth/access_token`);
    const refreshBody = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(refreshBody.grant_type).toBe("refresh_token");
    expect(refreshBody.refresh_token).toBe("oauth-refresh-lama");
    expect(authHeaderOf(2)).toBe("Bearer oauth-access-baru");

    // Token hasil rotasi disimpan (terenkripsi).
    const stored = await prisma.user.findUnique({ where: { id: user.id } });
    expect(decrypt(stored.giteaOAuthAccessToken)).toBe("oauth-access-baru");
    expect(decrypt(stored.giteaOAuthRefreshToken)).toBe("oauth-refresh-baru");
  });

  test("(d) token yang hampir kedaluwarsa di-refresh sebelum request", async () => {
    const user = await createUser({
      accessToken: "oauth-access-hampir",
      refreshToken: "oauth-refresh-hampir",
      expiresAt: new Date(Date.now() + 30 * 1000), // < 2 menit
    });

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, {
          access_token: "oauth-access-segar",
          refresh_token: "oauth-refresh-segar",
          expires_in: 3600,
        }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { login: "alice" }));

    const { client } = await giteaService.getClientForUser(user.id);
    await client.testConnection();

    expect(urlOf(0)).toBe(`${GITEA_BASE}/login/oauth/access_token`);
    expect(authHeaderOf(1)).toBe("Bearer oauth-access-segar");

    const stored = await prisma.user.findUnique({ where: { id: user.id } });
    expect(decrypt(stored.giteaOAuthAccessToken)).toBe("oauth-access-segar");
  });

  test("(e) refresh gagal -> 401 GITEA_SESSION_EXPIRED dengan pesan Indonesia", async () => {
    const user = await createUser({
      accessToken: "oauth-access-mati",
      refreshToken: "oauth-refresh-mati",
      expiresAt: new Date(Date.now() - 60 * 1000),
    });

    fetchMock.mockResolvedValueOnce(
      jsonResponse(400, { error: "invalid_grant" }),
    );

    await expect(giteaService.getClientForUser(user.id)).rejects.toMatchObject({
      statusCode: 401,
      message: "Sesi Gitea berakhir, login ulang dengan Gitea",
      details: { code: "GITEA_SESSION_EXPIRED" },
    });
  });

  test("(f) PAT tetap prioritas di atas token OAuth", async () => {
    const user = await createUser({
      pat: "pat-asli",
      accessToken: "oauth-access-abaikan",
      refreshToken: "oauth-refresh-abaikan",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    fetchMock.mockResolvedValueOnce(jsonResponse(200, { login: "alice" }));

    const { client } = await giteaService.getClientForUser(user.id);
    await client.testConnection();

    expect(authHeaderOf()).toBe("token pat-asli");
  });

  test("(g) middleware auth menandai hasGiteaAccess tanpa membocorkan token", async () => {
    const user = await createUser({
      accessToken: "oauth-access-mw",
      refreshToken: "oauth-refresh-mw",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET);
    const req = { headers: { authorization: `Bearer ${token}` } };

    await new Promise((resolve, reject) => {
      authenticate(req, {}, (err) => (err ? reject(err) : resolve()));
    });

    expect(req.user.hasGiteaAccess).toBe(true);
    expect(req.user.hasGiteaPat).toBe(false);
    expect(req.user.giteaOAuthAccessToken).toBeUndefined();
    expect(req.user.giteaOAuthRefreshToken).toBeUndefined();
    expect(req.user.giteaOAuthExpiresAt).toBeUndefined();
  });

  test("(h) memutus PAT tidak menghapus token OAuth", async () => {
    const user = await createUser({
      pat: "pat-untuk-diputus",
      accessToken: "oauth-access-tetap",
      refreshToken: "oauth-refresh-tetap",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    const result = await authService.removeGiteaPat(user.id);

    expect(result.hasGiteaPat).toBe(false);
    expect(result.hasGiteaAccess).toBe(true);

    const stored = await prisma.user.findUnique({ where: { id: user.id } });
    expect(stored.giteaPat).toBeNull();
    expect(decrypt(stored.giteaOAuthAccessToken)).toBe("oauth-access-tetap");
  });
});
