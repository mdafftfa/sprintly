// src/services/giteaService.js
const fetch = require("node-fetch");
const env = require("../config/env");
const prisma = require("../config/prisma");
const permissionService = require("../services/permissionService");
const authService = require("../services/authService");
const giteaOAuthService = require("../services/giteaOAuthService");
const notificationService = require("../services/notificationService");
const ApiError = require("../utils/apiError");

/**
 * Gitea REST API client.
 *
 * NOTE ON ENDPOINTS: The following endpoints are based on Gitea's standard
 * REST API (compatible with GitHub-style APIs). If your Gitea instance
 * uses a custom prefix or different paths, adjust GITEA_BASE_URL accordingly.
 *
 * - GET  /api/v1/repos/{owner}/{repo}                          [perlu verifikasi]
 * - GET  /api/v1/repos/{owner}/{repo}/issues/{index}           [perlu verifikasi]
 * - POST /api/v1/repos/{owner}/{repo}/issues                   [perlu verifikasi]
 * - GET  /api/v1/repos/{owner}/{repo}/issues/{index}/comments  [perlu verifikasi]
 * - GET  /api/v1/repos/{owner}/{repo}/hooks                    [perlu verifikasi]
 * - POST /api/v1/repos/{owner}/{repo}/hooks                    [perlu verifikasi]
 */

class GiteaClient {
  /**
   * @param {string} token PAT atau access token hasil login Gitea
   * @param {{scheme?: 'token'|'Bearer', onUnauthorized?: () => Promise<string|null>}} options
   *   `scheme: 'Bearer'` dipakai untuk access token OAuth (gaya OAuth2), PAT
   *   tetap memakai skema `token` seperti sebelumnya. `onUnauthorized` dipanggil
   *   sekali kalau Gitea membalas 401 (mis. token OAuth kedaluwarsa): harus
   *   mengembalikan token baru, lalu request diulang sekali.
   */
  constructor(token, { scheme = "token", onUnauthorized = null } = {}) {
    this.token = token;
    this.scheme = scheme;
    this.onUnauthorized = onUnauthorized;
    this.baseUrl = env.gitea.baseUrl.replace(/\/+$/, "");
  }

  async _fetch(path, options = {}) {
    const url = `${this.baseUrl}/api/v1${path}`;
    const headers = {
      "Content-Type": "application/json",
      Authorization: `${this.scheme} ${this.token}`,
      ...(options.headers || {}),
    };
    return fetch(url, { ...options, headers });
  }

  async _request(path, options = {}) {
    let res = await this._fetch(path, options);

    // Token OAuth bisa kedaluwarsa sebelum perkiraan kita; kalau Gitea bilang
    // 401, minta token baru lalu ulangi request SEKALI dengan body yang sama.
    if (res.status === 401 && this.onUnauthorized) {
      const freshToken = await this.onUnauthorized();
      if (freshToken) {
        this.token = freshToken;
        res = await this._fetch(path, options);
      }
    }

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Gitea API ${res.status}: ${body.slice(0, 200)}`);
    }
    if (res.status === 204) return null;
    return res.json();
  }

  async testConnection() {
    return this._request("/user");
  }

  async getRepo(owner, repo) {
    return this._request(`/repos/${owner}/${repo}`);
  }

  async getIssue(owner, repo, index) {
    return this._request(`/repos/${owner}/${repo}/issues/${index}`);
  }

  async createIssue(owner, repo, { title, body }) {
    return this._request(`/repos/${owner}/${repo}/issues`, {
      method: "POST",
      body: JSON.stringify({ title, body }),
    });
  }

  async listIssues(owner, repo, { state = "open", page = 1, limit = 30 } = {}) {
    return this._request(
      `/repos/${owner}/${repo}/issues?state=${state}&page=${page}&limit=${limit}`,
    );
  }

  async listRepos({ page = 1, limit = 50, signal } = {}) {
    // Repo yang bisa diakses PAT user ini (punya sendiri + yang di-share/org)
    return this._request(`/user/repos?page=${page}&limit=${limit}`, { signal });
  }

  async listBranches(owner, repo) {
    return this._request(`/repos/${owner}/${repo}/branches`);
  }

  async listCommits(owner, repo, { branch = "main", limit = 10, page = 1 } = {}) {
    const params = new URLSearchParams({
      limit: String(limit),
      page: String(page),
    });
    // branch null/kosong = pakai branch default repo (Gitea memakai default
    // branch kalau parameter sha tidak dikirim).
    if (branch) params.set("sha", branch);
    return this._request(`/repos/${owner}/${repo}/commits?${params.toString()}`);
  }

  async listPullRequests(owner, repo, { state = "open" } = {}) {
    return this._request(`/repos/${owner}/${repo}/pulls?state=${state}`);
  }

  async listWebhooks(owner, repo) {
    return this._request(`/repos/${owner}/${repo}/hooks`);
  }

  async createWebhook(owner, repo, { url, secret, events }) {
    return this._request(`/repos/${owner}/${repo}/hooks`, {
      method: "POST",
      body: JSON.stringify({
        type: "gitea",
        config: {
          url,
          content_type: "json",
          secret: secret || "",
        },
        events: events || ["issues", "issue_comment", "pull_request", "push"],
        active: true,
      }),
    });
  }
}

// Refresh lebih awal sedikit supaya token tidak mati di tengah request.
const OAUTH_REFRESH_SKEW_MS = 2 * 60 * 1000;

/** Pesan + kode error saat sesi OAuth Gitea tidak bisa dipulihkan lagi. */
function giteaSessionExpired() {
  return ApiError.unauthorized("Sesi Gitea berakhir, login ulang dengan Gitea", {
    code: "GITEA_SESSION_EXPIRED",
  });
}

/**
 * Tukar refresh token user jadi access token baru, lalu simpan (terenkripsi)
 * ke database. Gagal => sesi dianggap berakhir (401), bukan 500.
 */
async function refreshUserOAuthToken(user) {
  const { refreshToken } = giteaOAuthService.readTokens(user);
  if (!refreshToken) throw giteaSessionExpired();

  let tokens;
  try {
    tokens = await giteaOAuthService.refreshAccessToken(refreshToken);
  } catch (err) {
    console.warn("[gitea] refresh token OAuth gagal:", err.message);
    throw giteaSessionExpired();
  }

  await giteaOAuthService.saveTokens(user.id, tokens);
  return tokens.accessToken;
}

/**
 * Buat GiteaClient untuk user: PAT tetap prioritas (perilaku lama), kalau tidak
 * ada PAT pakai access token hasil login "Masuk dengan Gitea". Token OAuth
 * di-refresh otomatis saat hampir/sudah kedaluwarsa, atau saat Gitea membalas
 * 401 (client mengulang request sekali dengan token baru).
 */
async function getClientForUser(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw ApiError.forbidden(
      "Akun Gitea belum terhubung. Login dengan Gitea atau tambahkan Personal Access Token di Settings.",
    );
  }

  if (user.giteaPat) {
    const pat = authService.getDecryptedPat(user);
    return { client: new GiteaClient(pat), giteaUsername: user.giteaUsername };
  }

  const tokens = giteaOAuthService.readTokens(user);
  if (!tokens.accessToken) {
    throw ApiError.forbidden(
      "Akun Gitea belum terhubung. Login dengan Gitea atau tambahkan Personal Access Token di Settings.",
    );
  }

  const expiringSoon =
    !tokens.expiresAt ||
    tokens.expiresAt.getTime() - Date.now() <= OAUTH_REFRESH_SKEW_MS;
  const accessToken = expiringSoon
    ? await refreshUserOAuthToken(user)
    : tokens.accessToken;

  return {
    client: new GiteaClient(accessToken, {
      scheme: "Bearer",
      onUnauthorized: () => refreshUserOAuthToken(user),
    }),
    giteaUsername: user.giteaUsername,
  };
}

/**
 * Pastikan repo (owner/repo) sudah punya webhook yang mengarah ke endpoint
 * /api/gitea/webhook milik aplikasi ini. Kalau belum ada, daftarkan otomatis.
 * Non-fatal: kalau PAT user tidak punya izin admin di repo tsb, cukup dicatat
 * sebagai warning dan proses link/unlink card tetap lanjut.
 */
async function ensureWebhookRegistered(client, owner, repo) {
  const webhookUrl = `${env.backendUrl.replace(/\/+$/, "")}/api/gitea/webhook`;

  try {
    const hooks = await client.listWebhooks(owner, repo);
    const alreadyExists =
      Array.isArray(hooks) && hooks.some((h) => h.config?.url === webhookUrl);

    if (alreadyExists) {
      return { registered: false, alreadyExisted: true, url: webhookUrl };
    }

    await client.createWebhook(owner, repo, {
      url: webhookUrl,
      secret: env.gitea.webhookSecret,
    });

    return { registered: true, alreadyExisted: false, url: webhookUrl };
  } catch (err) {
    console.warn(
      `[gitea] Gagal auto-register webhook untuk ${owner}/${repo}: ${err.message}`,
    );
    return {
      registered: false,
      alreadyExisted: false,
      url: webhookUrl,
      error: err.message,
    };
  }
}

// Cache daftar repo per user selama 60 detik. Isinya hanya metadata repo,
// bukan PAT/token. Cache ini supaya ketikan beruntun di kotak pencarian repo
// tidak memukul Gitea berulang kali.
const REPO_CACHE_TTL_MS = 60 * 1000;
const REPO_FETCH_PAGE_SIZE = 50;
const REPO_FETCH_MAX_PAGES = 10;
const REPO_FETCH_TIMEOUT_MS = 10 * 1000;
const repoCache = new Map(); // userId -> { fetchedAt, repos }

function mapGiteaRepo(r) {
  return {
    fullName: r.full_name,
    owner: r.owner?.login,
    name: r.name,
    private: r.private,
    description: r.description,
  };
}

/**
 * Ambil SEMUA repo yang bisa diakses PAT user (bukan cuma 50 pertama) dengan
 * pagination /user/repos, lalu simpan di cache 60 detik. Batas keras 10 halaman
 * supaya user dengan repo sangat banyak tidak membuat request tak berujung.
 */
async function fetchAllUserRepos(userId) {
  const cached = repoCache.get(userId);
  if (cached && Date.now() - cached.fetchedAt < REPO_CACHE_TTL_MS) {
    return cached.repos;
  }

  const { client } = await getClientForUser(userId);
  const all = [];

  try {
    for (let page = 1; page <= REPO_FETCH_MAX_PAGES; page += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        REPO_FETCH_TIMEOUT_MS,
      );
      let batch;
      try {
        batch = await client.listRepos({
          page,
          limit: REPO_FETCH_PAGE_SIZE,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!Array.isArray(batch) || batch.length === 0) break;
      all.push(...batch);
      // Halaman terakhir ditandai dengan jumlah item kurang dari limit.
      if (batch.length < REPO_FETCH_PAGE_SIZE) break;
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err.name === "AbortError") {
      throw new ApiError(
        504,
        "Gitea tidak merespons tepat waktu saat memuat daftar repo. Coba lagi.",
      );
    }
    // err.message dari client tidak memuat token (header Authorization tidak
    // ikut dilempar), jadi aman dicatat untuk diagnosis server.
    console.error("[gitea] gagal memuat daftar repo:", err.message);
    throw new ApiError(
      502,
      "Gagal mengambil daftar repo dari Gitea. Pastikan PAT Gitea masih valid lalu coba lagi.",
    );
  }

  const repos = all.map(mapGiteaRepo);
  repoCache.set(userId, { fetchedAt: Date.now(), repos });
  return repos;
}

/**
 * Daftar repo yang bisa diakses PAT user ini — buat kotak pencarian "Pilih
 * Repo" di frontend. q dicocokkan case-insensitive ke fullName/owner/name/
 * description, lalu hasilnya dipotong per halaman.
 */
async function listUserRepos(userId, { q = "", page = 1, limit = 20 } = {}) {
  const repos = await fetchAllUserRepos(userId);

  const term = String(q || "")
    .trim()
    .toLowerCase();
  const filtered = term
    ? repos.filter((repo) =>
        [repo.fullName, repo.owner, repo.name, repo.description]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term)),
      )
    : repos;

  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 20;
  const start = (safePage - 1) * safeLimit;
  const paged = filtered.slice(start, start + safeLimit);

  return {
    repos: paged,
    hasMore: start + safeLimit < filtered.length,
  };
}

/**
 * Daftar issue di sebuah repo — buat dropdown "Pilih Issue" setelah repo
 * dipilih. PR ikut kebawa oleh endpoint issues Gitea, jadi difilter keluar.
 */
async function listRepoIssues(userId, owner, repo, state = "open") {
  const { client } = await getClientForUser(userId);
  const issues = await client.listIssues(owner, repo, { state, limit: 50 });
  return issues
    .filter((i) => !i.pull_request)
    .map((i) => ({ number: i.number, title: i.title, state: i.state }));
}

/**
 * Ambil repo Gitea yang terhubung ke workspace pemilik card ini. Sejak
 * refactor "1 workspace = 1 repo", owner/repo TIDAK LAGI diminta dari input
 * user saat link card — selalu ikut apa yang sudah diset di level workspace.
 */
async function getWorkspaceGiteaRepo(cardId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });
  if (!workspace) throw ApiError.notFound("Workspace not found");
  if (!workspace.giteaRepoOwner || !workspace.giteaRepoName) {
    throw ApiError.badRequest(
      "Workspace ini belum terhubung ke repo Gitea manapun. Minta admin/owner workspace menghubungkannya dulu dari Dashboard.",
    );
  }
  return {
    workspaceId,
    owner: workspace.giteaRepoOwner,
    repo: workspace.giteaRepoName,
  };
}

/**
 * Link a card ke issue Gitea di repo yang sudah terhubung ke workspace-nya.
 * Kalau issueId diisi, link ke issue yang sudah ada; kalau title diisi (tanpa
 * issueId), bikin issue baru dulu di Gitea baru di-link.
 */
async function linkCardToIssue(cardId, userId, { issueId, title, body }) {
  const { workspaceId, owner, repo } = await getWorkspaceGiteaRepo(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  const { client } = await getClientForUser(userId);

  let issue;
  if (issueId) {
    issue = await client.getIssue(owner, repo, issueId);
  } else if (title) {
    issue = await client.createIssue(owner, repo, { title, body: body || "" });
  } else {
    throw ApiError.badRequest("Either issueId or title is required");
  }

  const link = await prisma.giteaLink.create({
    data: {
      cardId,
      giteaIssueId: issue.number,
      giteaRepoOwner: owner,
      giteaRepoName: repo,
      giteaIssueTitle: issue.title,
      giteaIssueState: issue.state,
      lastSyncedAt: new Date(),
    },
  });

  await prisma.activityLog.create({
    data: {
      cardId,
      userId,
      action: "gitea_linked",
      metadata: { issueId: issue.number, repo: `${owner}/${repo}` },
    },
  });

  // Safety net: idempotent, jadi aman dipanggil ulang meskipun webhook
  // biasanya sudah didaftarkan saat workspace di-connect ke repo ini.
  const webhook = await ensureWebhookRegistered(client, owner, repo);

  return { link, webhook };
}

/**
 * List issue dari repo yang terhubung ke workspace pemilik card ini — dipakai
 * buat dropdown "Pilih Issue" di GiteaPanel (repo-nya sendiri sudah nggak
 * perlu dipilih lagi, ikut punya workspace).
 */
async function listIssuesForCard(cardId, userId, state = "open") {
  const { workspaceId, owner, repo } = await getWorkspaceGiteaRepo(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  const issues = await listRepoIssues(userId, owner, repo, state);
  return { owner, repo, issues };
}

/**
 * Sync all Gitea links for a card — refresh issue state from Gitea.
 */
async function syncCardGitea(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  const { client } = await getClientForUser(userId);

  const links = await prisma.giteaLink.findMany({ where: { cardId } });
  const results = [];

  for (const link of links) {
    try {
      const issue = await client.getIssue(
        link.giteaRepoOwner,
        link.giteaRepoName,
        link.giteaIssueId,
      );
      const updated = await prisma.giteaLink.update({
        where: { id: link.id },
        data: {
          giteaIssueTitle: issue.title,
          giteaIssueState: issue.state,
          lastSyncedAt: new Date(),
        },
      });
      results.push(updated);
    } catch (err) {
      results.push({ ...link, syncError: err.message });
    }
  }

  return results;
}

async function unlinkCard(cardId, userId, linkId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  await prisma.giteaLink.delete({ where: { id: linkId } });
}

/**
 * Fetch additional context for a Gitea link (branches, latest commits).
 */
async function getCardGiteaDetails(cardId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromCard(cardId);
  await permissionService.requireMembership(userId, workspaceId);
  const { client } = await getClientForUser(userId);

  const links = await prisma.giteaLink.findMany({ where: { cardId } });
  const enriched = [];

  for (const link of links) {
    const details = { link, branches: [], commits: [], pullRequests: [] };
    try {
      details.branches = await client.listBranches(
        link.giteaRepoOwner,
        link.giteaRepoName,
      );
    } catch (e) {
      /* ignore */
    }
    try {
      details.commits = await client.listCommits(
        link.giteaRepoOwner,
        link.giteaRepoName,
      );
    } catch (e) {
      /* ignore */
    }
    try {
      details.pullRequests = await client.listPullRequests(
        link.giteaRepoOwner,
        link.giteaRepoName,
      );
    } catch (e) {
      /* ignore */
    }
    enriched.push(details);
  }

  return enriched;
}

/**
 * Handle incoming Gitea webhook payload (push, pull_request, issues events).
 * Verifies signature if GITEA_WEBHOOK_SECRET is set.
 */
async function handleWebhook(payload, signature, rawBody) {
  const crypto = require("crypto");
  // Verify signature if configured
  if (env.gitea.webhookSecret) {
    if (!signature) {
      throw ApiError.unauthorized("Missing webhook signature");
    }
    // HMAC HARUS dihitung dari body mentah (byte asli yang dikirim Gitea),
    // bukan JSON.stringify(payload) — hasil stringify ulang bisa beda format
    // (urutan key, spasi) dari body asli sehingga hash-nya nggak akan pernah cocok.
    const bodyForHash = rawBody || Buffer.from(JSON.stringify(payload));
    const expected = crypto
      .createHmac("sha256", env.gitea.webhookSecret)
      .update(bodyForHash)
      .digest("hex");
    const provided = String(signature).startsWith("sha256=")
      ? String(signature).slice(7)
      : String(signature);
    const providedBuf = Buffer.from(provided, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    // Panjang beda berarti signature jelas tidak valid — jangan panggil
    // timingSafeEqual dengan buffer yang panjangnya beda (dia melempar error).
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw ApiError.unauthorized("Invalid webhook signature");
    }
  } else {
    console.warn(
      "[gitea] GITEA_WEBHOOK_SECRET not set, webhook signature not verified",
    );
  }

  const eventType = payload.action || payload.ref_type || "unknown";
  let results = [];

  // Issues / PR events
  if (payload.issue || payload.pull_request) {
    const issue = payload.issue || payload.pull_issue;
    if (issue) {
      const repo = payload.repository;
      if (repo) {
        const links = await prisma.giteaLink.findMany({
          where: {
            giteaIssueId: issue.number,
            giteaRepoOwner: repo.owner.login || repo.owner.name,
            giteaRepoName: repo.name,
          },
          include: { card: true },
        });

        for (const link of links) {
          await prisma.giteaLink.update({
            where: { id: link.id },
            data: {
              giteaIssueState: issue.state,
              giteaIssueTitle: issue.title,
              lastSyncedAt: new Date(),
            },
          });

          await prisma.activityLog.create({
            data: {
              cardId: link.cardId,
              userId: link.card ? null : null, // system action
              action: `gitea_${payload.action || "update"}`,
              metadata: {
                issueNumber: issue.number,
                issueState: issue.state,
                sender: payload.sender?.login,
              },
            },
          });

          results.push(link.cardId);
        }

        // Checklist level list sudah dilepas: auto-done sekarang diarahkan ke
        // card yang tertaut ke issue ini lewat GiteaLink.
        await syncCardDoneForIssue({
          repoOwner: repo.owner.login || repo.owner.name,
          repoName: repo.name,
          issue,
        });
      }
    }
  }

  // Pull request events — judul/body PR yang menyebut "#<nomor issue>"
  // dihitung sebagai referensi, sama seperti commit (lihat blok push di bawah).
  if (payload.pull_request && payload.repository) {
    const repo = payload.repository;
    const pr = payload.pull_request;
    const repoOwner = repo.owner.login || repo.owner.name;
    const repoName = repo.name;

    for (const issueNumber of extractIssueNumbers(pr.title, pr.body)) {
      await markCardsDoneForIssue({
        repoOwner,
        repoName,
        issueNumber,
      });
    }
  }

  // Push events — simpan ke GiteaPushEvent (selalu, terlepas repo ini sudah
  // di-link ke card manapun atau belum), PLUS update ActivityLog per-card
  // untuk card yang kebetulan sudah linked ke repo ini (perilaku lama, tetap dipertahankan).
  if (payload.commits && payload.repository) {
    const repo = payload.repository;
    const repoOwner = repo.owner.login || repo.owner.name;
    const repoName = repo.name;

    const branch = (payload.ref || "").replace("refs/heads/", "") || "unknown";

    const pushEvent = await prisma.giteaPushEvent.create({
      data: {
        repoOwner,
        repoName,
        branch,
        pusherName: payload.pusher?.login || payload.sender?.login || null,
        commits: payload.commits.map((c) => ({
          message: c.message,
          author: c.author?.name,
          id: c.id?.slice(0, 7),
          url: c.url,
        })),
      },
    });

    try {
      await notificationService.createForPush({
        repoOwner,
        repoName,
        branch,
        pusher: payload.pusher?.login || payload.sender?.login || null,
        commits: payload.commits,
      });
    } catch (err) {
      console.warn("[gitea] push notification failed:", err.message);
    }

    const links = await prisma.giteaLink.findMany({
      where: { giteaRepoOwner: repoOwner, giteaRepoName: repoName },
    });

    for (const link of links) {
      await prisma.activityLog.create({
        data: {
          cardId: link.cardId,
          userId: null,
          action: "gitea_push",
          metadata: {
            ref: payload.ref,
            commits: payload.commits.map((c) => ({
              message: c.message,
              author: c.author?.name,
              id: c.id?.slice(0, 7),
            })),
          },
        },
      });
      results.push(link.cardId);
    }

    // Auto-done card: commit yang menyebut "#<nomor issue>" dianggap
    // menuntaskan card yang tertaut ke issue tersebut.
    for (const commit of payload.commits) {
      for (const issueNumber of extractIssueNumbers(commit.message)) {
        await markCardsDoneForIssue({
          repoOwner,
          repoName,
          issueNumber,
        });
      }
    }
  }

  return { processed: results.length, cardIds: results };
}

/**
 * Ambil repo Gitea yang terhubung ke workspace pemilik board ini, sekalian
 * memastikan user memang anggota workspace-nya. Dipakai endpoint commit
 * history / daftar cabang di level board.
 */
async function getBoardGiteaRepo(boardId, userId) {
  const board = await prisma.board.findUnique({ where: { id: boardId } });
  if (!board) throw ApiError.notFound("Board not found");
  await permissionService.requireMembership(userId, board.workspaceId);

  const workspace = await prisma.workspace.findUnique({
    where: { id: board.workspaceId },
  });
  if (!workspace?.giteaRepoOwner || !workspace?.giteaRepoName) {
    throw ApiError.badRequest(
      "Workspace ini belum terhubung ke repo Gitea manapun.",
    );
  }

  return { owner: workspace.giteaRepoOwner, repo: workspace.giteaRepoName };
}

const COMMIT_LIMIT_MAX = 50;
const COMMIT_LIMIT_DEFAULT = 20;

/** Ambil field yang dipakai panel commit history saja (bukan payload mentah). */
function mapGiteaCommit(commit, branch) {
  const sha = String(commit.sha || commit.id || "");
  const rawMessage = commit.commit?.message || commit.message || "";
  return {
    sha,
    shortSha: sha.slice(0, 7),
    message: String(rawMessage).split(/\r?\n/)[0].trim(),
    author:
      commit.commit?.author?.name ||
      commit.author?.login ||
      commit.author?.name ||
      null,
    date: commit.commit?.author?.date || commit.created || null,
    url: commit.html_url || commit.url || null,
    branch: branch || null,
  };
}

/**
 * Histori commit repo workspace board, diambil langsung dari Gitea memakai PAT
 * user yang meminta.
 */
async function listBoardCommits(boardId, userId, { branch, page, limit } = {}) {
  const { owner, repo } = await getBoardGiteaRepo(boardId, userId);
  const { client } = await getClientForUser(userId);

  const requestedLimit = Number(limit) || COMMIT_LIMIT_DEFAULT;
  const safeLimit = Math.min(
    Math.max(requestedLimit, 1),
    COMMIT_LIMIT_MAX,
  );
  const safePage = Math.max(Number(page) || 1, 1);
  const selectedBranch = branch || null;

  const commits = await client.listCommits(owner, repo, {
    branch: selectedBranch,
    limit: safeLimit,
    page: safePage,
  });
  const list = Array.isArray(commits) ? commits : [];

  return {
    owner,
    repo,
    branch: selectedBranch,
    page: safePage,
    limit: safeLimit,
    // Gitea tidak mengirim total; halaman penuh berarti kemungkinan masih ada lagi.
    hasMore: list.length === safeLimit,
    commits: list.map((commit) => mapGiteaCommit(commit, selectedBranch)),
  };
}

/** Daftar nama cabang repo workspace board (buat dropdown di panel commit). */
async function listBoardBranches(boardId, userId) {
  const { owner, repo } = await getBoardGiteaRepo(boardId, userId);
  const { client } = await getClientForUser(userId);
  const branches = await client.listBranches(owner, repo);
  const list = Array.isArray(branches) ? branches : [];
  return {
    owner,
    repo,
    branches: list.map((item) => item.name).filter(Boolean),
  };
}

/**
 * List open issue di repo workspace yang BELUM di-import/link ke card
 * manapun di board ini — buat modal "Import dari Gitea".
 */
async function listImportableIssues(boardId, userId) {
  const board = await prisma.board.findUnique({ where: { id: boardId } });
  if (!board) throw ApiError.notFound("Board not found");
  await permissionService.requireMembership(userId, board.workspaceId);

  const workspace = await prisma.workspace.findUnique({
    where: { id: board.workspaceId },
  });
  if (!workspace?.giteaRepoOwner || !workspace?.giteaRepoName) {
    throw ApiError.badRequest(
      "Workspace ini belum terhubung ke repo Gitea manapun.",
    );
  }

  const { client } = await getClientForUser(userId);
  const issues = await client.listIssues(
    workspace.giteaRepoOwner,
    workspace.giteaRepoName,
    {
      state: "open",
      limit: 50,
    },
  );

  const existingLinks = await prisma.giteaLink.findMany({
    where: {
      card: { list: { boardId } },
      giteaRepoOwner: workspace.giteaRepoOwner,
      giteaRepoName: workspace.giteaRepoName,
    },
    select: { giteaIssueId: true },
  });
  const linkedIssueIds = new Set(existingLinks.map((l) => l.giteaIssueId));

  return {
    owner: workspace.giteaRepoOwner,
    repo: workspace.giteaRepoName,
    issues: issues
      .filter((i) => !i.pull_request && !linkedIssueIds.has(i.number))
      .map((i) => ({ number: i.number, title: i.title, state: i.state })),
  };
}

/**
 * Import beberapa issue sekaligus jadi card baru di sebuah list, lengkap
 * dengan GiteaLink-nya (biar langsung tersinkron & kena webhook juga).
 */
async function importIssuesAsCards(boardId, userId, { listId, issueNumbers }) {
  const board = await prisma.board.findUnique({ where: { id: boardId } });
  if (!board) throw ApiError.notFound("Board not found");
  await permissionService.requireMembership(userId, board.workspaceId);

  const list = await prisma.list.findUnique({ where: { id: listId } });
  if (!list || list.boardId !== boardId) {
    throw ApiError.badRequest("List tidak valid untuk board ini");
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: board.workspaceId },
  });
  if (!workspace?.giteaRepoOwner || !workspace?.giteaRepoName) {
    throw ApiError.badRequest(
      "Workspace ini belum terhubung ke repo Gitea manapun.",
    );
  }
  if (!Array.isArray(issueNumbers) || issueNumbers.length === 0) {
    throw ApiError.badRequest("Pilih minimal satu issue untuk di-import");
  }

  const { client } = await getClientForUser(userId);
  const maxPos = await prisma.card.aggregate({
    where: { listId },
    _max: { position: true },
  });
  let position = (maxPos._max.position ?? -1) + 1;

  const createdCards = [];
  for (const issueNumber of issueNumbers) {
    const issue = await client.getIssue(
      workspace.giteaRepoOwner,
      workspace.giteaRepoName,
      issueNumber,
    );

    const card = await prisma.card.create({
      data: {
        title: issue.title,
        description: issue.body || null,
        listId,
        position: position++,
      },
    });

    await prisma.giteaLink.create({
      data: {
        cardId: card.id,
        giteaIssueId: issue.number,
        giteaRepoOwner: workspace.giteaRepoOwner,
        giteaRepoName: workspace.giteaRepoName,
        giteaIssueTitle: issue.title,
        giteaIssueState: issue.state,
        lastSyncedAt: new Date(),
      },
    });

    await prisma.activityLog.create({
      data: {
        cardId: card.id,
        userId,
        action: "gitea_linked",
        metadata: {
          issueId: issue.number,
          repo: `${workspace.giteaRepoOwner}/${workspace.giteaRepoName}`,
          imported: true,
        },
      },
    });

    createdCards.push(card);
  }

  return createdCards;
}

// Referensi issue ala Gitea/GitHub: "#12". Sengaja mengabaikan yang didahului
// huruf/angka/"/" supaya referensi lintas-repo ("owner/repo#12") tidak keliru
// dianggap milik repo ini.
const ISSUE_REF_REGEX = /(?:^|[^\w/])#(\d+)/g;

function extractIssueNumbers(...texts) {
  const found = new Set();
  for (const text of texts) {
    if (!text) continue;
    for (const match of String(text).matchAll(ISSUE_REF_REGEX)) {
      found.add(parseInt(match[1], 10));
    }
  }
  return Array.from(found);
}

/**
 * Tandai selesai (auto-done) card yang tertaut ke issue tertentu, dipakai saat
 * commit/PR menyebut "#<nomor issue>".
 *
 * Sengaja tidak melempar error kalau tidak ada card yang cocok: webhook harus
 * tetap sukses walau repo-nya belum dipakai di board manapun.
 */
async function markCardsDoneForIssue({ repoOwner, repoName, issueNumber }) {
  const links = await prisma.giteaLink.findMany({
    where: {
      giteaRepoOwner: repoOwner,
      giteaRepoName: repoName,
      giteaIssueId: issueNumber,
    },
    include: { card: { select: { id: true, isDone: true } } },
  });

  for (const link of links) {
    if (!link.card || link.card.isDone) continue;
    await prisma.card.update({
      where: { id: link.cardId },
      data: { isDone: true, completedAt: new Date() },
    });
  }

  return links.length;
}

/**
 * Sinkronkan state issue Gitea ke card yang menautkannya lewat GiteaLink.
 * Kalau issue-nya CLOSED, card-nya ikut ditandai selesai (auto-done).
 */
async function syncCardDoneForIssue({ repoOwner, repoName, issue }) {
  const links = await prisma.giteaLink.findMany({
    where: {
      giteaRepoOwner: repoOwner,
      giteaRepoName: repoName,
      giteaIssueId: issue.number,
    },
    include: { card: { select: { id: true, isDone: true } } },
  });

  for (const link of links) {
    await prisma.giteaLink.update({
      where: { id: link.id },
      data: {
        giteaIssueTitle: issue.title,
        giteaIssueState: issue.state,
        lastSyncedAt: new Date(),
      },
    });

    if (issue.state === "closed" && link.card && !link.card.isDone) {
      await prisma.card.update({
        where: { id: link.cardId },
        data: { isDone: true, completedAt: new Date() },
      });
    }
  }

  return links.length;
}

/**
 * Push sebuah Doc ke Gitea Wiki repo workspace.
 * Gitea Wiki API: POST /repos/{owner}/{repo}/wiki/new
 * Body: { title, content_base64, message }
 */
async function pushDocToGiteaWiki(doc, userId) {
  const workspaceId = doc.workspaceId;
  await permissionService.requireMembership(userId, workspaceId);
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });
  if (!workspace?.giteaRepoOwner || !workspace?.giteaRepoName) {
    throw ApiError.badRequest("Workspace belum terhubung ke repo Gitea");
  }
  const { client } = await getClientForUser(userId);

  const base64Content = Buffer.from(doc.content, "utf8").toString("base64");
  return client._request(
    `/repos/${workspace.giteaRepoOwner}/${workspace.giteaRepoName}/wiki/new`,
    {
      method: "POST",
      body: JSON.stringify({
        title: doc.title,
        content_base64: base64Content,
        message: `Sync dari AGSATU Task Manager: ${doc.title}`,
      }),
    },
  );
}

module.exports = {
  GiteaClient,
  getClientForUser,
  ensureWebhookRegistered,
  listUserRepos,
  listRepoIssues,
  getWorkspaceGiteaRepo,
  listIssuesForCard,
  linkCardToIssue,
  syncCardGitea,
  unlinkCard,
  getCardGiteaDetails,
  handleWebhook,
  getBoardGiteaRepo,
  listBoardCommits,
  listBoardBranches,
  listImportableIssues,
  importIssuesAsCards,
  extractIssueNumbers,
  pushDocToGiteaWiki,
  markCardsDoneForIssue,
  syncCardDoneForIssue,
};
