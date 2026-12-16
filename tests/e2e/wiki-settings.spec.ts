import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test.describe("Wiki workspace", () => {
  test("member dapat membuat, mengedit, mencari, dan menghapus dokumen", async ({
    page,
  }) => {
    const title = `Dokumen E2E ${Date.now()}`;
    const content = "Catatan rilis dari pengujian otomatis.";

    await login(page, "member@agsatu.net", "Member#2026");
    await expect(page).toHaveURL(/\/member\/dashboard$/);

    await page
      .getByRole("link", { name: "Workspace", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/member\/workspace$/);
    await page.getByRole("link", { name: "Wiki", exact: true }).first().click();
    await expect(page).toHaveURL(/\/wiki\//);
    await expect(
      page.getByRole("heading", { name: "Wiki workspace" }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Panduan Onboarding", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Panduan Onboarding", level: 1 }).first(),
    ).toBeVisible();

    await page.getByRole("button", { name: "Doc baru" }).click();
    await expect(
      page.getByRole("heading", { name: "Tanpa Judul", level: 1 }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Edit", exact: true }).click();

    await page.getByLabel("Judul doc").fill(title);
    await page.locator("textarea.w-md-editor-text-input").fill(content);
    await page.getByRole("button", { name: "Simpan", exact: true }).click();

    await expect(
      page.getByRole("heading", { name: title, level: 1 }).first(),
    ).toBeVisible();
    await expect(page.getByText(content)).toBeVisible();

    await page.getByPlaceholder("Cari doc...").fill(title);
    const searchResult = page.getByRole("button", {
      name: new RegExp(`${title}.*oleh`),
    });
    await expect(searchResult).toBeVisible();
    await searchResult.click();
    await expect(
      page.getByRole("heading", { name: title, level: 1 }).first(),
    ).toBeVisible();

    await page.getByRole("button", { name: "Hapus doc" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(`Hapus "${title}"?`)).toBeVisible();
    await dialog
      .getByRole("button", { name: "Hapus doc", exact: true })
      .click();

    await expect(
      page.getByRole("button", { name: title, exact: true }),
    ).toHaveCount(0);
    await expect(page.getByText("Belum ada doc yang dibuka")).toBeVisible();
  });
});

test.describe("Pengaturan", () => {
  test("superadmin melihat pengaturan platform dan mengirim email uji SMTP", async ({
    page,
  }) => {
    await login(page, "superadmin@agsatu.net", "Superadmin#2026");
    await expect(page).toHaveURL(/\/superadmin\/dashboard$/);

    await page
      .getByRole("link", { name: "Settings", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/superadmin\/settings$/);
    await expect(
      page.getByRole("heading", { name: "Pengaturan Superadmin" }),
    ).toBeVisible();

    for (const heading of [
      "Akses platform",
      "Akun Gitea organisasi",
      "Organisasi & repository Gitea",
      "Email (SMTP)",
      "Profil",
    ]) {
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    }

    await expect(
      page.getByRole("button", { name: "Hubungkan akun Gitea" }),
    ).toBeVisible();
    await expect(
      page.getByText(/Belum terkonfigurasi|Terkonfigurasi/),
    ).toBeVisible();

    await page.getByLabel("Email tujuan uji").fill("e2e-mail@example.com");
    await page.getByRole("button", { name: /Kirim email uji/i }).click();
    await expect(
      page.getByText("Email uji terkirim ke e2e-mail@example.com."),
    ).toBeVisible();
  });

  test("member dapat membuka pengaturan lalu keluar dari akun", async ({
    page,
  }) => {
    await login(page, "member@agsatu.net", "Member#2026");
    await expect(page).toHaveURL(/\/member\/dashboard$/);

    await page
      .getByRole("link", { name: "Settings", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/member\/settings$/);
    await expect(
      page.getByRole("heading", { name: "Pengaturan Member" }),
    ).toBeVisible();
    await expect(page.getByText("Keluar dari akun")).toBeVisible();

    await page.getByRole("button", { name: "Keluar", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole("heading", { name: "Masuk ke Sprintly" }),
    ).toBeVisible();

    const token = await page.evaluate(() =>
      window.localStorage.getItem("token"),
    );
    expect(token).toBeNull();
  });
});
