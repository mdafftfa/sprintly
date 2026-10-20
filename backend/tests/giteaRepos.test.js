// tests/giteaRepos.test.js
// Test listUserRepos (filter q + pagination + cache) tanpa jaringan nyata:
// Prisma, dekripsi PAT, dan metode client Gitea semuanya dimock.

jest.mock("../src/config/prisma", () => ({
  user: { findUnique: jest.fn() },
}));
jest.mock("../src/services/authService", () => ({
  getDecryptedPat: jest.fn(() => "fake-pat"),
}));

const prisma = require("../src/config/prisma");
const giteaService = require("../src/services/giteaService");

const makeRepo = (index) => ({
  full_name: `owner${index}/repo-${index}`,
  owner: { login: `owner${index}` },
  name: `repo-${index}`,
  private: index % 2 === 0,
  description: index === 42 ? "Proyek Bekasi" : null,
});

const ALL_REPOS = Array.from({ length: 60 }, (_, index) => makeRepo(index));

// Meniru GET /user/repos?page=&limit= dengan limit 50.
function pagedFetch(repos = ALL_REPOS) {
  return jest.fn(async ({ page, limit }) => {
    const start = (page - 1) * limit;
    return repos.slice(start, start + limit);
  });
}

let listReposSpy;

beforeEach(() => {
  jest.clearAllMocks();
  prisma.user.findUnique.mockResolvedValue({
    id: "user-gitea-repos",
    giteaPat: "encrypted-pat",
  });
  listReposSpy = jest
    .spyOn(giteaService.GiteaClient.prototype, "listRepos")
    .mockImplementation(pagedFetch());
});

afterEach(() => {
  listReposSpy.mockRestore();
});

describe("giteaService.listUserRepos", () => {
  test("mengambil semua halaman lalu memotong default 20 item dengan hasMore", async () => {
    const result = await giteaService.listUserRepos("user-page-1", {});

    expect(result.repos).toHaveLength(20);
    expect(result.repos[0].fullName).toBe("owner0/repo-0");
    expect(result.hasMore).toBe(true);

    // Dua halaman Gitea (50 + 10) diambil, bukan cuma 50 repo pertama.
    const requestedPages = listReposSpy.mock.calls.map(([args]) => args.page);
    expect(requestedPages).toEqual([1, 2]);
    expect(listReposSpy).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 50 }),
    );
  });

  test("filter q case-insensitive mencocokkan deskripsi", async () => {
    const result = await giteaService.listUserRepos("user-query-desc", {
      q: "  BEKASI ",
    });

    expect(result.repos.map((r) => r.fullName)).toEqual(["owner42/repo-42"]);
    expect(result.hasMore).toBe(false);
  });

  test("filter q mencocokkan owner/name dan dipotong per halaman", async () => {
    // "repo-5" cocok dengan repo-5 dan repo-50..repo-59 (11 hasil).
    const page1 = await giteaService.listUserRepos("user-query-page-1", {
      q: "repo-5",
      limit: 5,
      page: 1,
    });
    expect(page1.repos).toHaveLength(5);
    expect(page1.hasMore).toBe(true);

    const page3 = await giteaService.listUserRepos("user-query-page-3", {
      q: "repo-5",
      limit: 5,
      page: 3,
    });
    expect(page3.repos).toHaveLength(1);
    expect(page3.hasMore).toBe(false);
  });

  test("membatasi pengambilan maksimal 10 halaman Gitea", async () => {
    // Selalu penuh 50 item supaya loop hanya berhenti karena batas keras.
    listReposSpy.mockImplementation(
      jest.fn(async ({ page }) =>
        Array.from({ length: 50 }, (_, i) => makeRepo((page - 1) * 50 + i)),
      ),
    );

    await giteaService.listUserRepos("user-hard-cap", { limit: 50, page: 1 });

    expect(listReposSpy).toHaveBeenCalledTimes(10);
  });

  test("cache 60 detik mencegah request berulang untuk user yang sama", async () => {
    const userId = "user-cache";
    await giteaService.listUserRepos(userId, { q: "repo-1" });
    const callsAfterFirst = listReposSpy.mock.calls.length;

    await giteaService.listUserRepos(userId, { q: "repo-2" });

    expect(listReposSpy.mock.calls.length).toBe(callsAfterFirst);
  });
});
