import { expect, test } from "@playwright/test";

test.describe("Lupa dan reset password", () => {
  test("pengguna meminta tautan reset dari halaman login", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Lupa password?" }).click();

    await expect(page).toHaveURL(/\/forgot-password$/);
    await expect(
      page.getByRole("heading", { name: "Lupa Password" }),
    ).toBeVisible();

    await page.getByLabel("Email").fill("superadmin@agsatu.net");
    await page.getByRole("button", { name: "Kirim Tautan Reset" }).click();

    await expect(
      page.getByRole("heading", { name: "Cek email Anda" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Kalau email tersebut terdaftar, tautan reset password sudah dikirim.",
      ),
    ).toBeVisible();

    await page.getByRole("link", { name: "Kembali ke Login" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("tautan reset tanpa token menampilkan petunjuk", async ({ page }) => {
    await page.goto("/reset-password");

    await expect(
      page.getByText(
        "Tautan reset tidak lengkap. Minta tautan reset password baru.",
      ),
    ).toBeVisible();

    await page.getByRole("link", { name: "Kembali ke Login" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("token reset tidak valid menampilkan pesan galat", async ({ page }) => {
    await page.goto("/reset-password?token=token-tidak-valid");

    await page.getByLabel("Password baru").fill("RahasiaBaru#1");
    await page.getByLabel("Ulangi password").fill("RahasiaBaru#1");
    await page.getByRole("button", { name: "Simpan Password Baru" }).click();

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/reset-password\?token=token-tidak-valid$/);
  });
});
