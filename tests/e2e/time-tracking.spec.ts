import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test.describe("Pelacakan waktu", () => {
  test("timer dimulai dari halaman card, dihentikan dari widget, dan entry manual dikelola", async ({
    page,
  }) => {
    await login(page, "member@agsatu.net", "Member#2026");
    await expect(page).toHaveURL(/\/member\/dashboard$/);

    await page.goto("/member/workspace");
    await page
      .getByRole("link", { name: "Sprint 1 - Task Manager App" })
      .click();
    await expect(page).toHaveURL(/\/board\//);

    await page
      .getByText("CRUD Board dan Status", { exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/card\//);

    await expect(
      page.getByRole("button", { name: "Mulai Timer", exact: true }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Mulai Timer", exact: true })
      .click();

    const stopWidget = page
      .locator('button[title="Hentikan timer"]')
      .first();
    await expect(stopWidget).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Hentikan Timer", exact: true }),
    ).toBeVisible();

    await stopWidget.click();
    await expect(stopWidget).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Mulai Timer", exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Manual", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Tambah Catatan Waktu Manual")).toBeVisible();
    await dialog.getByLabel("Mulai").fill("2026-12-15T09:00");
    await dialog.getByLabel("Selesai").fill("2026-12-15T10:30");
    await dialog
      .getByLabel("Catatan (opsional)")
      .fill("Implementasi fitur E2E");
    await dialog
      .getByRole("button", { name: "Tambah", exact: true })
      .click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    const note = page.getByText("Implementasi fitur E2E", { exact: true });
    await expect(note).toBeVisible();
    await expect(page.getByText("1h 30m").first()).toBeVisible();

    const entryRow = note.locator(
      "xpath=ancestor::div[contains(@class,'rounded-md')][1]",
    );
    await entryRow.locator('button[title="Hapus entry"]').click();
    await expect(note).toHaveCount(0);
  });
});
