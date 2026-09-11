// src/services/giteaService.js
const fetch = require("node-fetch");
const env = require("../config/env");
const prisma = require("../config/prisma");
const permissionService = require("../services/permissionService");
const authService = require("../services/authService");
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
  constructor(token) {
    this.token = token;
    this.baseUrl = env.gitea.baseUrl.replace(/\/+$/, "");
  }

  async _request(path, options = {}) {
    const url = `${this.baseUrl}/api/v1${path}`;
    const headers = {
      "Content-Type": "application/json",
      Authorization: `token ${this.token}`,
      ...(options.headers || {}),
    };

    const res = await fetch(url, { ...options, headers });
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

  async listRepos({ page = 1, limit = 50 } = {}) {
    // Repo yang bisa diakses PAT user ini (punya sendiri + yang di-share/org)
    return this._request(`/user/repos?page=${page}&limit=${limit}`);
  }

  async listBranches(owner, repo) {
    return this._request(`/repos/${owner}/${repo}/branches`);
  }

  async listCommits(owner, repo, { branch = "main", limit = 10 } = {}) {
    return this._request(
      `/repos/${owner}/${repo}/commits?sha=${branch}&limit=${limit}`,
    );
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

async function getClientForUser(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.giteaPat) {
    throw ApiError.unauthorized("Gitea account not connected");
  }
  const pat = authService.getDecryptedPat(user);
  return { client: new GiteaClient(pat), giteaUsername: user.giteaUsername };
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

/**
 * Daftar repo yang bisa diakses PAT user ini — buat dropdown "Pilih Repo"
 * di frontend, biar user nggak perlu ketik owner/repo manual.
 */
async function listUserRepos(userId) {
  const { client } = await getClientForUser(userId);
  const repos = await client.listRepos({ limit: 50 });
  return repos.map((r) => ({
    fullName: r.full_name,
    owner: r.owner?.login,
    name: r.name,
    private: r.private,
    description: r.description,
  }));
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
  // Verify signature if configured
  if (env.gitea.webhookSecret && signature) {
    const crypto = require("crypto");
    // HMAC HARUS dihitung dari body mentah (byte asli yang dikirim Gitea),
    // bukan JSON.stringify(payload) — hasil stringify ulang bisa beda format
    // (urutan key, spasi) dari body asli sehingga hash-nya nggak akan pernah cocok.
    const bodyForHash = rawBody || Buffer.from(JSON.stringify(payload));
    const expected = crypto
      .createHmac("sha256", env.gitea.webhookSecret)
      .update(bodyForHash)
      .digest("hex");
    if (signature !== expected && signature !== `sha256=${expected}`) {
      throw ApiError.unauthorized("Invalid webhook signature");
    }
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
      }
    }
  }

  // Push events — simpan ke GiteaPushEvent (selalu, terlepas repo ini sudah
  // di-link ke card manapun atau belum), PLUS update ActivityLog per-card
  // untuk card yang kebetulan sudah linked ke repo ini (perilaku lama, tetap dipertahankan).
  if (payload.commits && payload.repository) {
    const repo = payload.repository;
    const repoOwner = repo.owner.login || repo.owner.name;
    const repoName = repo.name;

    await prisma.giteaPushEvent.create({
      data: {
        repoOwner,
        repoName,
        branch: (payload.ref || "").replace("refs/heads/", "") || "unknown",
        pusherName: payload.pusher?.login || payload.sender?.login || null,
        commits: payload.commits.map((c) => ({
          message: c.message,
          author: c.author?.name,
          id: c.id?.slice(0, 7),
          url: c.url,
        })),
      },
    });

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
  }

  return { processed: results.length, cardIds: results };
}

/**
 * Ambil histori push event buat repo yang terhubung ke workspace pemilik
 * board ini — dipakai buat "push tracker" di halaman board. Sejak refactor
 * "1 workspace = 1 repo", ini jalan begitu workspace-nya connect ke repo,
 * TANPA perlu ada card yang di-link ke issue dulu.
 */
async function listPushEventsForBoard(boardId, userId) {
  const board = await prisma.board.findUnique({ where: { id: boardId } });
  if (!board) throw ApiError.notFound("Board not found");
  await permissionService.requireMembership(userId, board.workspaceId);

  const workspace = await prisma.workspace.findUnique({
    where: { id: board.workspaceId },
  });
  if (!workspace?.giteaRepoOwner || !workspace?.giteaRepoName) return [];

  return prisma.giteaPushEvent.findMany({
    where: {
      repoOwner: workspace.giteaRepoOwner,
      repoName: workspace.giteaRepoName,
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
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
  listPushEventsForBoard,
  listImportableIssues,
  importIssuesAsCards,
};
