// src/services/giteaService.js
const fetch = require("node-fetch");
const env = require("../config/env");
const prisma = require("../config/prisma");
const permissionService = require("../services/permissionService");
const authService = require("../services/authService");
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
    throw ApiError.forbidden(
      "Akun Gitea belum terhubung. Tambahkan Personal Access Token di Settings.",
    );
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

        // Checklist level list: sinkronkan title/state issue ke item yang
        // menautkannya, dan auto-done kalau issue-nya sudah ditutup.
        await syncListChecklistItemsForIssue({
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
      await recordChecklistRefs({
        repoOwner,
        repoName,
        issueNumber,
        source: "pull_request",
        refKey: `pr-${pr.number}`,
        message: pr.title,
        author: pr.user?.login,
        url: pr.html_url,
        branch: pr.head?.ref,
        pushEventId: null,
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

    // Auto-done checklist level list: commit yang menyebut "#<nomor issue>"
    // dianggap menuntaskan item checklist yang menautkan issue tersebut, dan
    // sekaligus tercatat sebagai baris di push tracker kolomnya.
    for (const commit of payload.commits) {
      for (const issueNumber of extractIssueNumbers(commit.message)) {
        await recordChecklistRefs({
          repoOwner,
          repoName,
          issueNumber,
          source: "commit",
          refKey: commit.id || `${branch}:${commit.message || ""}`,
          message: commit.message,
          author: commit.author?.name,
          url: commit.url,
          branch,
          pushEventId: pushEvent.id,
        });
      }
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

/**
 * Ambil repo Gitea yang terhubung ke workspace pemilik list ini — versi list
 * dari getWorkspaceGiteaRepo (dipakai checklist level list).
 */
async function getWorkspaceGiteaRepoForList(listId) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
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
 * Daftar issue di repo workspace pemilik list — buat dropdown "tautkan issue"
 * di checklist level list.
 */
async function listIssuesForList(listId, userId, state = "open") {
  const { workspaceId, owner, repo } =
    await getWorkspaceGiteaRepoForList(listId);
  await permissionService.requireMembership(userId, workspaceId);
  const issues = await listRepoIssues(userId, owner, repo, state);
  return { owner, repo, issues };
}

/**
 * Ambil satu issue dari repo workspace list — dipakai saat menautkan item
 * checklist ke issue supaya title/state-nya langsung tersimpan.
 */
async function fetchIssueForList(listId, userId, issueNumber) {
  const { workspaceId, owner, repo } =
    await getWorkspaceGiteaRepoForList(listId);
  await permissionService.requireMembership(userId, workspaceId);
  const { client } = await getClientForUser(userId);
  const issue = await client.getIssue(owner, repo, issueNumber);
  return {
    giteaIssueId: issue.number,
    giteaRepoOwner: owner,
    giteaRepoName: repo,
    giteaIssueTitle: issue.title,
    giteaIssueState: issue.state,
    lastSyncedAt: new Date(),
  };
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
 * Catat bahwa sebuah commit/PR mereferensikan issue tertentu, lalu tandai
 * selesai (auto-done) semua item checklist list yang menautkan issue itu.
 *
 * Sengaja tidak melempar error kalau tidak ada item yang cocok: webhook harus
 * tetap sukses walau repo-nya belum dipakai di board manapun.
 */
async function recordChecklistRefs({
  repoOwner,
  repoName,
  issueNumber,
  source,
  refKey,
  message = null,
  author = null,
  url = null,
  branch = null,
  pushEventId = null,
}) {
  const items = await prisma.listChecklistItem.findMany({
    where: {
      giteaRepoOwner: repoOwner,
      giteaRepoName: repoName,
      giteaIssueId: issueNumber,
    },
  });

  for (const item of items) {
    try {
      await prisma.listChecklistRef.create({
        data: {
          itemId: item.id,
          issueNumber,
          source,
          refKey,
          message,
          author,
          url,
          branch,
          pushEventId,
        },
      });
    } catch (err) {
      // P2002 = referensi ini sudah pernah tercatat. Gitea bisa mengirim
      // ulang webhook yang sama, jadi ini bukan error.
      if (err.code !== "P2002") throw err;
    }

    if (!item.isDone) {
      await prisma.listChecklistItem.update({
        where: { id: item.id },
        data: { isDone: true, autoDoneAt: new Date() },
      });
    }
  }

  return items.length;
}

/**
 * Sinkronkan state issue Gitea ke item checklist list yang menautkannya.
 * Kalau issue-nya CLOSED, item-nya ikut ditandai selesai (auto-done).
 */
async function syncListChecklistItemsForIssue({ repoOwner, repoName, issue }) {
  const items = await prisma.listChecklistItem.findMany({
    where: {
      giteaRepoOwner: repoOwner,
      giteaRepoName: repoName,
      giteaIssueId: issue.number,
    },
  });

  for (const item of items) {
    await prisma.listChecklistItem.update({
      where: { id: item.id },
      data: {
        giteaIssueTitle: issue.title,
        giteaIssueState: issue.state,
        lastSyncedAt: new Date(),
        ...(issue.state === "closed" && !item.isDone
          ? { isDone: true, autoDoneAt: new Date() }
          : {}),
      },
    });
  }

  return items.length;
}

/**
 * "Push tracker" per list: commit/PR yang mereferensikan issue dari item
 * checklist list ini. Satu commit yang menyebut beberapa issue digabung jadi
 * satu baris biar enak dibaca.
 */
async function listPushTrackerForList(listId, userId) {
  const workspaceId = await permissionService.getWorkspaceIdFromList(listId);
  await permissionService.requireMembership(userId, workspaceId);

  const refs = await prisma.listChecklistRef.findMany({
    where: { item: { listId } },
    orderBy: { createdAt: "desc" },
    take: 60,
    include: { item: { select: { id: true, content: true, isDone: true } } },
  });

  const groups = new Map();
  for (const ref of refs) {
    const key = `${ref.source}:${ref.refKey}`;
    if (!groups.has(key)) {
      groups.set(key, {
        refKey: ref.refKey,
        source: ref.source,
        message: ref.message,
        author: ref.author,
        url: ref.url,
        branch: ref.branch,
        createdAt: ref.createdAt,
        issueNumbers: [],
        items: [],
      });
    }
    const group = groups.get(key);
    if (!group.issueNumbers.includes(ref.issueNumber)) {
      group.issueNumbers.push(ref.issueNumber);
    }
    if (!group.items.some((i) => i.id === ref.item.id)) {
      group.items.push(ref.item);
    }
  }

  return Array.from(groups.values()).slice(0, 25);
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
  listPushEventsForBoard,
  listImportableIssues,
  importIssuesAsCards,
  extractIssueNumbers,
  getWorkspaceGiteaRepoForList,
  listIssuesForList,
  fetchIssueForList,
  pushDocToGiteaWiki,
  recordChecklistRefs,
  syncListChecklistItemsForIssue,
  listPushTrackerForList,
};
