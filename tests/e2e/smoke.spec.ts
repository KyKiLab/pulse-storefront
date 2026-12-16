import { expect, test } from "@playwright/test";

test("the storefront starts and shows the product list", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "All products" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pulse Storefront" })).toBeVisible();
});
