import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test.describe("Landing page", () => {
  test("menampilkan pratinjau board empat status dan CTA masuk", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: /Setiap kartu/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", { name: /empat kolom status/i }),
    ).toBeVisible();

    for (const status of [
      "To Do",
      "In Progress",
      "Review / Testing",
      "Done",
    ]) {
      await expect(page.getByText(status, { exact: true }).first()).toBeVisible();
    }

    await expect(
      page.getByRole("link", { name: "Masuk" }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Daftar" }).first(),
    ).toBeVisible();
  });

  test("tombol Masuk membuka halaman login", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Masuk" }).first().click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole("heading", { name: "Masuk ke Sprintly" }),
    ).toBeVisible();
  });
});

test.describe("Autentikasi", () => {
  test("menampilkan pesan error saat kredensial salah", async ({ page }) => {
    await login(page, "member@agsatu.net", "salah-password");

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("Alur member", () => {
  test("login lalu membuka board dan memulai pengerjaan card", async ({
    page,
  }) => {
    await login(page, "member@agsatu.net", "Member#2026");
    await expect(page).toHaveURL(/\/member\/dashboard$/);

    const taskLink = page
      .getByRole("link", { name: /Drag-and-drop card antar status/i })
      .first();
    await expect(taskLink).toBeVisible();
    await taskLink.click();
    await expect(page).toHaveURL(/\/board\//);

    await page
      .getByText("Drag-and-drop card antar status", { exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/card\//);

    await expect(
      page.getByRole("button", { name: /Mulai kerjakan/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Mulai kerjakan/i }).click();

    await expect(page).toHaveURL(/\/board\//);
    await page
      .getByText("Drag-and-drop card antar status", { exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/card\//);
    await expect(
      page.getByRole("button", { name: /Ajukan ke Review \/ Testing/i }),
    ).toBeVisible();
    const cardUrl = page.url();

    await page
      .getByRole("button", { name: /Ajukan ke Review \/ Testing/i })
      .click();
    await expect(page).toHaveURL(/\/board\//);

    await page.goto(cardUrl);
    await expect(
      page.getByRole("button", { name: /Kembalikan ke In Progress/i }),
    ).toBeVisible();

    await page.getByRole("tab", { name: /Assignees/i }).click();
    await expect(page.getByText("0/1 setuju")).toBeVisible();
    await page
      .getByRole("button", { name: "Tidak setuju", exact: true })
      .click();

    await expect(
      page.getByRole("button", { name: /Ajukan ke Review \/ Testing/i }),
    ).toBeVisible();
    await expect(page.getByText("0/1 setuju")).toBeVisible();
  });
});
