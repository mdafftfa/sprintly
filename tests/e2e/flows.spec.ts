import { expect, test } from "@playwright/test";

import { clearSession, login } from "./helpers";

test.describe("Review dan persetujuan assignee", () => {
  test("member dan admin menyetujui card lalu card diselesaikan", async ({
    page,
  }) => {
    await login(page, "member@agsatu.net", "Member#2026");
    await expect(page).toHaveURL(/\/member\/dashboard$/);

    const taskLink = page
      .getByRole("link", {
        name: /Halaman persetujuan Review \/ Testing/i,
      })
      .first();
    await expect(taskLink).toBeVisible();
    await taskLink.click();
    await expect(page).toHaveURL(/\/board\//);

    await page
      .getByText("Halaman persetujuan Review / Testing", { exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/card\//);
    const cardUrl = page.url();

    await page.getByRole("tab", { name: /Assignees/i }).click();
    await expect(
      page.getByRole("heading", { name: "Persetujuan Assignee" }),
    ).toBeVisible();
    await expect(page.getByText("0/2 setuju")).toBeVisible();
    await page.getByRole("button", { name: "Setuju", exact: true }).click();
    await expect(page.getByText("1/2 setuju")).toBeVisible();

    await clearSession(page);
    await login(page, "admin@agsatu.net", "Admin#2026");
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await page.goto(cardUrl);

    await page.getByRole("tab", { name: /Assignees/i }).click();
    await expect(page.getByText("1/2 setuju")).toBeVisible();
    await page.getByRole("button", { name: "Setuju", exact: true }).click();
    await expect(page.getByText("2/2 setuju")).toBeVisible();

    await page
      .getByRole("button", { name: /Selesaikan \(Done\)/i })
      .click();
    await expect(page).toHaveURL(/\/board\//);

    await page.goto(cardUrl);
    await expect(
      page.getByRole("button", { name: /Buka kembali \(In Progress\)/i }),
    ).toBeVisible();
  });
});

test.describe("Notifikasi", () => {
  test("komentar admin menghasilkan notifikasi untuk member dan bisa ditandai dibaca", async ({
    page,
  }) => {
    await login(page, "admin@agsatu.net", "Admin#2026");
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto("/admin/workspace");
    await expect(page).toHaveURL(/\/admin\/workspace$/);
    await page
      .getByRole("link", { name: "Sprint 1 - Task Manager App" })
      .click();
    await expect(page).toHaveURL(/\/board\//);

    await page
      .getByText("Halaman persetujuan Review / Testing", { exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/card\//);

    const comment = `Mohon konfirmasi persetujuan ${Date.now()}`;
    await page.getByPlaceholder(/Tulis komentar/).fill(comment);
    await page.getByRole("button", { name: "Kirim komentar" }).click();
    await expect(page.getByText(comment)).toBeVisible();

    await clearSession(page);
    await login(page, "member@agsatu.net", "Member#2026");
    await expect(page).toHaveURL(/\/member\/dashboard$/);

    await page.getByRole("link", { name: /Notifications/i }).first().click();
    await expect(page).toHaveURL(/\/notifications$/);
    await expect(
      page.getByText(
        'Komentar baru di "Halaman persetujuan Review / Testing"',
      ),
    ).toBeVisible();
    await expect(page.getByText(comment)).toBeVisible();

    const markAllButton = page.getByRole("button", {
      name: /Tandai semua dibaca/i,
    });
    await expect(markAllButton).toBeVisible();
    await page
      .getByRole("button", { name: /Komentar baru di/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle");
    if (await markAllButton.isVisible()) {
      await markAllButton.click();
    }
    await expect(markAllButton).toHaveCount(0);
  });
});

test.describe("Arsip dan pemulihan", () => {
  test("admin dapat mengarsipkan board lalu memulihkannya dari halaman Archives", async ({
    page,
  }) => {
    await login(page, "admin@agsatu.net", "Admin#2026");
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto("/admin/workspace");
    await expect(page).toHaveURL(/\/admin\/workspace$/);

    const boardLink = page.getByRole("link", {
      name: "Sprint 1 - Task Manager App",
    });
    await expect(boardLink).toBeVisible();
    await boardLink.hover();

    await page
      .getByRole("button", {
        name: "Arsipkan board Sprint 1 - Task Manager App",
      })
      .click();
    const confirmDialog = page.getByRole("dialog");
    await expect(
      confirmDialog.getByText('Arsipkan board "Sprint 1 - Task Manager App"?'),
    ).toBeVisible();
    await confirmDialog
      .getByRole("button", { name: "Arsipkan board", exact: true })
      .click();

    await expect(boardLink).toHaveCount(0);
    await page.getByRole("link", { name: /Archives/i }).first().click();
    await expect(page).toHaveURL(/\/workspace\/.+\/archive$/);
    await expect(
      page.getByRole("heading", { name: "Archives", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Sprint 1 - Task Manager App", { exact: true }),
    ).toBeVisible();

    await page
      .getByRole("button", {
        name: "Pulihkan board Sprint 1 - Task Manager App",
      })
      .click();
    await expect(page.getByText("Arsip masih kosong.")).toBeVisible();

    await page.goto("/admin/workspace");
    await expect(
      page.getByRole("link", { name: "Sprint 1 - Task Manager App" }),
    ).toBeVisible();
  });
});

test.describe("Manajemen pengguna Superadmin", () => {
  test("superadmin dapat membuat pengguna dan menonaktifkannya", async ({
    page,
  }) => {
    await login(page, "superadmin@agsatu.net", "Superadmin#2026");
    await expect(page).toHaveURL(/\/superadmin\/dashboard$/);

    await page
      .getByRole("link", { name: "Pengguna", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/superadmin\/users$/);
    await expect(
      page.getByRole("cell", { name: "admin@agsatu.net", exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Tambah pengguna" }).click();
    const dialog = page.getByRole("dialog");
    const email = `e2e-${Date.now()}@example.com`;
    await dialog.getByLabel("Nama").fill("Pengguna E2E");
    await dialog.getByLabel("Email").fill(email);
    await dialog.getByLabel("Role").selectOption({ label: "Member" });
    await dialog.getByRole("button", { name: "Simpan", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    const row = page.locator("tr", { hasText: email });
    await expect(row).toBeVisible();
    await expect(row.getByText("Pengguna E2E")).toBeVisible();
    await expect(row.getByText("Menunggu verifikasi")).toBeVisible();

    await row.getByRole("button", { name: "Nonaktifkan", exact: true }).click();
    const confirmDialog = page.getByRole("dialog");
    await expect(
      confirmDialog.getByText("Nonaktifkan Pengguna E2E?"),
    ).toBeVisible();
    await confirmDialog
      .getByRole("button", { name: "Nonaktifkan", exact: true })
      .click();

    await expect(
      row.getByRole("button", { name: "Aktifkan", exact: true }),
    ).toBeVisible();
  });
});
