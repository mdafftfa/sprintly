import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test.describe("Tampilan mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("member dapat membuka navigasi dan berpindah halaman di layar sempit", async ({
    page,
  }) => {
    await login(page, "member@agsatu.net", "Member#2026");
    await expect(page).toHaveURL(/\/member\/dashboard$/);

    await page.getByRole("button", { name: "Buka menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu navigasi" });
    await expect(menu).toBeVisible();
    await menu.getByRole("link", { name: "Workspace", exact: true }).click();

    await expect(page).toHaveURL(/\/member\/workspace$/);
    await expect(
      page.getByRole("heading", { name: "AGSATU Development", exact: true }),
    ).toBeVisible();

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
  });
});
