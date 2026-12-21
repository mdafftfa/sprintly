import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test.describe("Filter workspace", () => {
  test("admin memfilter workspace berdasarkan organisasi, tahun, dan bulan", async ({
    page,
  }) => {
    await login(page, "admin@agsatu.net", "Admin#2026");
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto("/admin/workspace");
    const workspaceHeading = page.getByRole("heading", {
      name: "Sprintly",
      exact: true,
    });
    await expect(workspaceHeading).toBeVisible();

    await page.getByLabel("Organisasi").selectOption("agsatu");
    await expect(page.getByText("Organisasi: agsatu")).toBeVisible();

    await page.getByLabel("Tahun").selectOption("2026");
    await expect(page.getByText("Tahun: 2026")).toBeVisible();

    await page.getByLabel("Bulan").selectOption("12");
    await expect(page.getByText("Bulan: Desember")).toBeVisible();
    await expect(workspaceHeading).toBeVisible();

    await page.getByLabel("Bulan").selectOption("1");
    await expect(
      page.getByRole("heading", { name: "Tidak ada workspace yang cocok" }),
    ).toBeVisible();
    await expect(
      page.getByText(/Menampilkan\s+0\s+dari\s+1\s+workspace/),
    ).toBeVisible();

    await page.getByRole("button", { name: "Reset filter" }).first().click();
    await expect(workspaceHeading).toBeVisible();
    await expect(
      page.getByText(/Menampilkan\s+1\s+dari\s+1\s+workspace/),
    ).toBeVisible();
  });
});

test.describe("Akses halaman per peran", () => {
  test("member tidak melihat menu pengguna/audit dan dialihkan dari halaman admin", async ({
    page,
  }) => {
    await login(page, "member@agsatu.net", "Member#2026");
    await expect(page).toHaveURL(/\/member\/dashboard$/);

    await expect(
      page.getByRole("link", { name: "Pengguna", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Audit", exact: true }),
    ).toHaveCount(0);

    await page.goto("/member/workspace");
    await expect(
      page.getByRole("link", { name: "Sprint 1 - Task Manager App" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "Arsipkan board Sprint 1 - Task Manager App",
      }),
    ).toHaveCount(0);

    await page
      .getByRole("link", { name: "Sprint 1 - Task Manager App" })
      .click();
    await expect(page).toHaveURL(/\/board\//);
    await expect(
      page.getByRole("heading", {
        name: "Sprint 1 - Task Manager App",
        level: 1,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Kelola label board" }),
    ).toHaveCount(0);

    await page.goto("/admin/workspace");
    await expect(page).toHaveURL(/\/member\/dashboard$/);
  });

  test("admin melihat menu audit tanpa pengguna dan dapat mengelola board", async ({
    page,
  }) => {
    await login(page, "admin@agsatu.net", "Admin#2026");
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await expect(
      page.getByRole("link", { name: "Audit", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Pengguna", exact: true }),
    ).toHaveCount(0);

    await page.goto("/admin/workspace");
    await expect(
      page.getByRole("button", {
        name: "Arsipkan board Sprint 1 - Task Manager App",
      }),
    ).toHaveCount(1);

    await page
      .getByRole("link", { name: "Sprint 1 - Task Manager App" })
      .click();
    await expect(page).toHaveURL(/\/board\//);
    await expect(
      page.getByRole("heading", {
        name: "Sprint 1 - Task Manager App",
        level: 1,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Kelola label board" }),
    ).toHaveCount(1);
  });
});
