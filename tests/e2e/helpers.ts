import type { Page } from "@playwright/test";

export async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
}

export async function clearSession(page: Page) {
  // Pindah dulu ke halaman netral supaya tidak ada request yang masih berjalan
  // saat token dihapus (interceptor 401 bisa memicu redirect yang menabrak
  // navigasi berikutnya).
  await page.goto("/login");
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
}
