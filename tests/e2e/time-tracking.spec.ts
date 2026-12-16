import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test.describe("Pelacakan waktu", () => {
  test("timer yang berjalan tampil di sidebar lalu dapat dihentikan", async ({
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
      .getByText("Drag-and-drop card antar status", { exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/card\//);

    const cardId = page.url().split("/card/")[1]?.split(/[?#]/)[0] ?? "";
    expect(cardId).not.toBe("");

    const status = await page.evaluate(async (id) => {
      const token =
        window.localStorage.getItem("token") ??
        window.sessionStorage.getItem("token");
      const response = await fetch(`/api/time-tracking/cards/${id}/start`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ note: "uji e2e" }),
      });

      return response.status;
    }, cardId);
    expect(status).toBe(201);

    await page.reload();
    const stopButton = page.locator('button[title="Hentikan timer"]').first();
    await expect(stopButton).toBeVisible();
    await stopButton.click();
    await expect(page.locator('button[title="Hentikan timer"]')).toHaveCount(0);
  });
});
