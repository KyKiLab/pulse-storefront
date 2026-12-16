import { expect, test } from "@playwright/test";

import { PRODUCTS, addToCart, cartCount, storeCart, usd } from "./shop";

const lines = (page: import("@playwright/test").Page) => page.getByTestId("cart-line");

test.describe("The browser never talks to the store directly", () => {
  test("Shopper adds a product: requests stay on the storefront and scripts cannot read the cart token", async ({
    page,
    context,
    baseURL,
  }) => {
    const requested: string[] = [];
    page.on("request", (request) => requested.push(request.url()));

    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/cart");
    await expect(lines(page)).toHaveCount(1);

    // Every request of the visit went to the storefront's own origin.
    expect(requested.length).toBeGreaterThan(5);
    const elsewhere = requested.filter(
      (url) => !url.startsWith(`${baseURL}/`) && !url.startsWith("data:") && !url.startsWith("blob:"),
    );
    expect(elsewhere).toEqual([]);

    // The token exists, is httpOnly and is invisible to page scripts.
    const cookie = (await context.cookies()).find((candidate) => candidate.name === "pulse_cart_token");
    expect(cookie).toBeDefined();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("Lax");
    expect(cookie?.value.split(".")).toHaveLength(3);
    expect(await page.evaluate(() => document.cookie)).not.toContain("pulse_cart_token");
    expect(await page.evaluate(() => document.cookie)).not.toContain(cookie!.value);

    // Nor is it anywhere in the page or in web storage.
    expect(await page.content()).not.toContain(cookie!.value);
    expect(
      await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }])),
    ).not.toContain(cookie!.value);
  });
});

test.describe("Add to cart", () => {
  test("Add a simple product: the header shows 1 and a confirmation names the product", async ({ page }) => {
    await page.goto(`/product/${PRODUCTS.espresso.slug}`);
    await expect(cartCount(page)).toHaveText("0");

    await page.getByRole("button", { name: "Add to cart" }).click();

    await expect(cartCount(page)).toHaveText("1");
    await expect(page.getByTestId("cart-confirmation")).toContainText(
      `${PRODUCTS.espresso.name} is in your cart.`,
    );
    await expect(page.getByRole("link", { name: "Cart 1 item", exact: true })).toBeVisible();
    // Still on the product page.
    await expect(page).toHaveURL(`/product/${PRODUCTS.espresso.slug}`);
    await expect(page.getByRole("heading", { level: 1, name: PRODUCTS.espresso.name })).toBeVisible();
  });

  test("adds a chosen variation with its attributes", async ({ page }) => {
    await page.goto(`/product/${PRODUCTS.hoodie.slug}`);
    await page.getByLabel("Size").selectOption("Large");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByTestId("cart-confirmation")).toContainText(PRODUCTS.hoodie.name);

    await page.goto("/cart");
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page).first()).toContainText("Size:");
    await expect(lines(page).first()).toContainText("Large");
    await expect(lines(page).first().getByTestId("cart-line-total")).toHaveText("$48.00");
  });
});

test.describe("Cart page", () => {
  test("Two items: both are listed and the totals are the store's", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await addToCart(page, PRODUCTS.grinder);
    await expect(cartCount(page)).toHaveText("2");

    await page.goto("/cart");
    await expect(lines(page)).toHaveCount(2);

    const espresso = lines(page).filter({ hasText: PRODUCTS.espresso.name });
    await expect(espresso.getByRole("img")).toBeVisible();
    await expect(espresso.getByTestId("cart-line-unit-price")).toHaveText("$12.50");
    await expect(espresso.getByLabel(`Quantity of ${PRODUCTS.espresso.name}`, { exact: true })).toHaveValue("1");
    await expect(espresso.getByTestId("cart-line-total")).toHaveText("$12.50");

    const grinder = lines(page).filter({ hasText: PRODUCTS.grinder.name });
    await expect(grinder.getByTestId("cart-line-total")).toHaveText("$49.00");

    // Compare with what the store itself calculated for this cart.
    const cart = await storeCart(page);
    expect(cart.totals.total_items).toBe("6150");
    await expect(page.getByTestId("cart-subtotal")).toHaveText(usd(cart.totals.total_items));
    await expect(page.getByTestId("cart-total")).toHaveText(usd(cart.totals.total_price));
  });
});

test.describe("Change quantity and remove", () => {
  test("Increase quantity: from 1 to 3 updates the line total and the cart totals", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/cart");
    const quantity = page.getByLabel(`Quantity of ${PRODUCTS.espresso.name}`, { exact: true });
    await expect(page.getByTestId("cart-subtotal")).toHaveText("$12.50");

    await quantity.fill("3");
    await quantity.press("Enter");

    await expect(lines(page).first().getByTestId("cart-line-total")).toHaveText("$37.50");
    await expect(page.getByTestId("cart-subtotal")).toHaveText("$37.50");
    await expect(quantity).toHaveValue("3");
    await expect(cartCount(page)).toHaveText("3");

    const cart = await storeCart(page);
    expect(cart.items_count).toBe(3);
    await expect(page.getByTestId("cart-total")).toHaveText(usd(cart.totals.total_price));
  });

  test("a quantity change shows at once and is then replaced by the store's answer", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/cart");
    const quantity = page.getByLabel(`Quantity of ${PRODUCTS.espresso.name}`, { exact: true });
    await expect(quantity).toHaveValue("1");

    // Hold back the server's answer, so the optimistic state can be observed.
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/cart", async (route) => {
      if (route.request().method() === "POST") {
        await held;
      }
      await route.continue();
    });

    await page.getByRole("button", { name: `Increase quantity of ${PRODUCTS.espresso.name}` }).click();

    // Before the store has answered: the new quantity is shown, the totals are marked as updating
    // and still carry the store's last numbers. Nothing is calculated in the browser.
    await expect(quantity).toHaveValue("2");
    await expect(page.locator(".cart")).toHaveAttribute("aria-busy", "true");
    await expect(page.getByTestId("cart-subtotal")).toHaveText("$12.50");

    release();
    await expect(page.locator(".cart")).toHaveAttribute("aria-busy", "false");
    await expect(page.getByTestId("cart-subtotal")).toHaveText("$25.00");
    await expect(quantity).toHaveValue("2");
  });

  test("the plus and minus buttons change the quantity by one", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/cart");

    await page.getByRole("button", { name: `Increase quantity of ${PRODUCTS.espresso.name}` }).click();
    await expect(lines(page).first().getByTestId("cart-line-total")).toHaveText("$25.00");

    await page.getByRole("button", { name: `Decrease quantity of ${PRODUCTS.espresso.name}` }).click();
    await expect(lines(page).first().getByTestId("cart-line-total")).toHaveText("$12.50");
    await expect(page.getByRole("button", { name: `Decrease quantity of ${PRODUCTS.espresso.name}` })).toBeDisabled();
  });

  test("Remove the last item: the cart says it is empty and links to the product list", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/cart");

    await page.getByRole("button", { name: `Remove ${PRODUCTS.espresso.name} from the cart` }).click();

    await expect(page.getByTestId("empty-cart")).toContainText("Your cart is empty.");
    await expect(lines(page)).toHaveCount(0);
    await expect(cartCount(page)).toHaveText("0");

    await page.getByRole("link", { name: "Browse products" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("product-card")).toHaveCount(12);
  });

  test("removing one of two items keeps the other", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await addToCart(page, PRODUCTS.grinder);
    await page.goto("/cart");

    await page.getByRole("button", { name: `Remove ${PRODUCTS.grinder.name} from the cart` }).click();

    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page).first()).toContainText(PRODUCTS.espresso.name);
    await expect(page.getByTestId("cart-subtotal")).toHaveText("$12.50");
  });
});

test.describe("Store rules win", () => {
  test("Not enough stock: the cart keeps the store's quantity and explains why", async ({ page }) => {
    // The seeded shop has 2 units of Kenya AA.
    await addToCart(page, PRODUCTS.kenya);
    await page.goto("/cart");
    const quantity = page.getByLabel(`Quantity of ${PRODUCTS.kenya.name}`, { exact: true });

    await quantity.fill("5");
    await quantity.press("Enter");

    const message = page.getByTestId("cart-message");
    await expect(message).toContainText(`The maximum quantity of "${PRODUCTS.kenya.name}" allowed in the cart is 2`);
    await expect(message).toContainText("Not enough stock: only 2 left.");

    // The cart is what the store says it is: still one unit.
    await expect(quantity).toHaveValue("1");
    await expect(lines(page).first().getByTestId("cart-line-total")).toHaveText("$16.00");
    expect((await storeCart(page)).items_count).toBe(1);

    // The quantity the store does allow is accepted.
    await quantity.fill("2");
    await quantity.press("Enter");
    await expect(lines(page).first().getByTestId("cart-line-total")).toHaveText("$32.00");
    await expect(page.getByRole("button", { name: `Increase quantity of ${PRODUCTS.kenya.name}` })).toBeDisabled();
  });

  test("adding more than the stock from the product page shows the store's reason", async ({ page }) => {
    await page.goto(`/product/${PRODUCTS.kenya.slug}`);
    await page.getByLabel("Quantity").fill("2");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByTestId("cart-confirmation")).toContainText("Your cart now has 2 items.");

    await page.getByLabel("Quantity").fill("1");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByTestId("cart-confirmation")).toContainText("not enough stock");
    await expect(cartCount(page)).toHaveText("2");
  });
});

test.describe("The cart survives reloads and return visits", () => {
  test("Come back later: a new browser session with the same cookies still has the cart", async ({ page, browser }) => {
    await addToCart(page, PRODUCTS.espresso);

    await page.reload();
    await expect(cartCount(page)).toHaveText("1");

    // The cookie outlives the session, so closing the tab does not lose the cart.
    const cookie = (await page.context().cookies()).find((candidate) => candidate.name === "pulse_cart_token");
    expect(cookie?.expires).toBeGreaterThan(Date.now() / 1000 + 24 * 60 * 60);

    const cookies = await page.context().storageState();
    await page.context().close();

    const later = await browser.newContext({ storageState: cookies });
    const returning = await later.newPage();
    await returning.goto("/cart");
    await expect(lines(returning)).toHaveCount(1);
    await expect(lines(returning).first()).toContainText(PRODUCTS.espresso.name);
    await later.close();
  });
});

test.describe("Carts are private", () => {
  test("Two shoppers: shopper B sees an empty cart", async ({ page, browser }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/cart");
    await expect(lines(page)).toHaveCount(1);

    const other = await browser.newContext();
    const shopperB = await other.newPage();
    await shopperB.goto("/cart");
    await expect(shopperB.getByTestId("empty-cart")).toBeVisible();
    await expect(cartCount(shopperB)).toHaveText("0");

    // Shopper B's own cart does not touch shopper A's.
    await addToCart(shopperB, PRODUCTS.grinder);
    await shopperB.goto("/cart");
    await expect(lines(shopperB)).toHaveCount(1);
    await expect(lines(shopperB).first()).toContainText(PRODUCTS.grinder.name);

    await page.reload();
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page).first()).toContainText(PRODUCTS.espresso.name);
    await other.close();
  });
});
