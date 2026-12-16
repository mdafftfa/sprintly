import { expect, test } from "@playwright/test";

import { login } from "./helpers";

async function openSeedBoard(page: import("@playwright/test").Page) {
  await page.goto("/admin/workspace");
  await page
    .getByRole("link", { name: "Sprint 1 - Task Manager App" })
    .click();
  await expect(page).toHaveURL(/\/board\//);
}

test.describe("Filter board", () => {
  test("admin memfilter card berdasarkan judul, prioritas, label, assignee, dan tenggat", async ({
    page,
  }) => {
    await login(page, "admin@agsatu.net", "Admin#2026");
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await openSeedBoard(page);

    await expect(
      page.getByText("Setup project monorepo", { exact: true }),
    ).toBeVisible();

    await page.getByPlaceholder("Cari judul card...").fill("Integrasi Gitea");
    await expect(page.getByText("1 cocok")).toBeVisible();
    await expect(
      page.getByText("Integrasi Gitea API", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Setup project monorepo", { exact: true }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(
      page.getByText("Setup project monorepo", { exact: true }),
    ).toBeVisible();

    await page.getByLabel("Filter prioritas").selectOption("urgent");
    await expect(page.getByText("1 cocok")).toBeVisible();
    await expect(
      page.getByText("Integrasi Gitea API", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Setup project monorepo", { exact: true }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Reset" }).click();

    await page.getByLabel("Filter label").selectOption({ label: "Urgent" });
    await expect(page.getByText("1 cocok")).toBeVisible();
    await page.getByRole("button", { name: "Reset" }).click();

    await page.getByLabel("Filter assignee").selectOption({ label: "Admin" });
    await expect(page.getByText("3 cocok")).toBeVisible();
    await expect(
      page.getByText("Halaman persetujuan Review / Testing", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Reset" }).click();

    await page
      .getByLabel("Filter tenggat")
      .selectOption({ label: "Lewat tenggat" });
    await expect(page.getByText("0 cocok")).toBeVisible();
    await expect(
      page.getByText("Tidak ada card yang cocok filter").first(),
    ).toBeVisible();
    await page
      .getByLabel("Filter tenggat")
      .selectOption({ label: "Tanpa tenggat" });
    await expect(page.getByText("6 cocok")).toBeVisible();
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(
      page.getByText("Setup project monorepo", { exact: true }),
    ).toBeVisible();
  });

  test("card menampilkan avatar dan nama pembuat serta pengerja", async ({
    page,
  }) => {
    await login(page, "admin@agsatu.net", "Admin#2026");
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await openSeedBoard(page);

    const ownerCreator = page.getByTitle("Dibuat oleh Superadmin (Owner)").first();
    await expect(ownerCreator).toBeVisible();
    await expect(ownerCreator.locator("xpath=..")).toContainText("Superadmin");

    await expect(
      page.getByTitle("Dibuat oleh Admin (Admin)").first(),
    ).toBeVisible();
    await expect(
      page.getByTitle("Dibuat oleh Member (Member)").first(),
    ).toBeVisible();
    await expect(page.getByTitle("Dikerjakan oleh Admin").first()).toBeVisible();
    await expect(
      page.getByTitle("Dikerjakan oleh Member").first(),
    ).toBeVisible();
  });
});
