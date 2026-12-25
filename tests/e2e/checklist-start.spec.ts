import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test.describe("Checklist card", () => {
  test("menambah checklist di To Do langsung mengaktifkan tombol Mulai kerjakan", async ({
    page,
  }) => {
    await login(page, "admin@agsatu.net", "Admin#2026");
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto("/admin/workspace");
    await page
      .getByRole("link", { name: "Sprint 1 - Task Manager App" })
      .click();
    await expect(page).toHaveURL(/\/board\//);

    const title = `Checklist flow ${Date.now()}`;
    await page.getByRole("button", { name: /Tambah fitur/i }).click();
    const addDialog = page.getByRole("dialog");
    await addDialog.getByPlaceholder("Masukkan judul fitur...").fill(title);
    await addDialog.getByRole("button", { name: "Tambah fitur" }).click();
    await expect(addDialog).toBeHidden();

    const cardTitle = page.getByText(title, { exact: true }).first();
    await expect(cardTitle).toBeVisible();
    await cardTitle.locator("..").click();
    await expect(page).toHaveURL(/\/card\//);
    const cardId = page.url().split("/").pop() ?? "";

    const startButton = page.getByRole("button", { name: /Mulai kerjakan/i });
    await expect(startButton).toBeDisabled();

    const checklistInput = page.getByPlaceholder("Tambah item checklist...");
    await checklistInput.fill("Siapkan implementasi");
    await checklistInput.press("Enter");

    await expect(
      page.getByText("Siapkan implementasi", { exact: true }),
    ).toBeVisible();
    await expect(startButton).toBeEnabled();

    await page.evaluate(async (id) => {
      const token =
        window.localStorage.getItem("token") ??
        window.sessionStorage.getItem("token");
      const response = await fetch(`/api/cards/${id}?permanent=true`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error(`Gagal menghapus card: ${response.status}`);
      }
    }, cardId);
  });
});
