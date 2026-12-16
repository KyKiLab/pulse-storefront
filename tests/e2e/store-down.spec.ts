import { expect, test, type Page } from "@playwright/test";

import { startStore, stopStore } from "./backend";
import { PRODUCTS, addToCart } from "./shop";

// A product list address no other test opens, so nothing can come from the catalogue cache.
const UNCACHED_LIST = "/?category=equipment&q=gooseneck&sort=price-desc";

async function expectUnavailable(page: Page): Promise<void> {
  await expect(
    page.getByRole("heading", { level: 1, name: "The shop is temporarily unavailable" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Try again" })).toBeVisible();
  // Never a raw error, never an empty catalogue.
  await expect(page.getByTestId("product-card")).toHaveCount(0);
  await expect(page.getByText("No products found")).toHaveCount(0);
  await expect(page.getByText(/ECONNREFUSED|fetch failed|StoreApiError|Internal Server Error/)).toHaveCount(0);
}

test.describe("The store is unreachable", () => {
  test.describe.configure({ timeout: 180_000 });

  test.afterAll(async () => {
    // Whatever happened, leave the backend running.
    await startStore();
  });

  test("Store is down: the product list says the shop is temporarily unavailable and retry recovers", async ({
    page,
  }) => {
    // A shopper who already has a cart.
    await addToCart(page, PRODUCTS.espresso);

    stopStore();

    await page.goto(UNCACHED_LIST);
    await expectUnavailable(page);
    // The page frame still works.
    await expect(page.getByRole("link", { name: "Pulse Storefront" })).toBeVisible();

    // Retrying while the store is still down keeps the same message.
    await page.getByRole("link", { name: "Try again" }).click();
    await expectUnavailable(page);

    // The cart cannot be read either.
    await page.goto("/cart");
    await expectUnavailable(page);

    // So does a product page that was never opened before.
    await page.goto(`/product/${PRODUCTS.kenya.slug}?outage`);
    await expect(page.getByText(/ECONNREFUSED|fetch failed|Internal Server Error/)).toHaveCount(0);

    await page.goto(UNCACHED_LIST);
    await expectUnavailable(page);

    await startStore();

    await page.getByRole("link", { name: "Try again" }).click();
    await expect(page.getByTestId("product-card")).toHaveCount(1);
    await expect(page.getByTestId("product-card").getByRole("heading")).toHaveText("Gooseneck kettle");

    // The cart is back, with what was in it.
    await page.goto("/cart");
    await expect(page.getByTestId("cart-line")).toHaveCount(1);
    await expect(page.getByTestId("cart-line")).toContainText(PRODUCTS.espresso.name);
  });
});
