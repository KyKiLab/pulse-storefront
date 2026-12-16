import { expect, test } from "@playwright/test";

import { PRODUCTS } from "./shop";

const cards = (page: import("@playwright/test").Page) => page.getByTestId("product-card");

test.describe("Product list", () => {
  test("First page: 12 of 30 products with image, name and price, and pages 2 and 3", async ({ page }) => {
    await page.goto("/");

    await expect(cards(page)).toHaveCount(12);
    await expect(page.getByText("30 products, page 1 of 3")).toBeVisible();
    for (const card of await cards(page).all()) {
      await expect(card.getByRole("img")).toBeVisible();
      await expect(card.getByRole("heading")).not.toBeEmpty();
      await expect(card.getByTestId("product-card-price")).toContainText(/^\$\d+\.\d{2}/);
    }
    // Images come through the storefront and really load.
    const firstImage = cards(page).first().getByRole("img");
    await expect(firstImage).toHaveAttribute("src", /^\/store-media\//);
    await expect
      .poll(() => firstImage.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);

    const pagination = page.getByRole("navigation", { name: "Pagination" });
    await pagination.getByRole("link", { name: "Page 2" }).click();
    await expect(page).toHaveURL(/[?&]page=2$/);
    await expect(cards(page)).toHaveCount(12);
    await expect(pagination.getByRole("link", { name: "Page 2" })).toHaveAttribute("aria-current", "page");

    await pagination.getByRole("link", { name: "Page 3" }).click();
    await expect(page).toHaveURL(/[?&]page=3$/);
    await expect(cards(page)).toHaveCount(6);
  });

  test("Newest first is the default order", async ({ page }) => {
    await page.goto("/");
    await expect(cards(page).first().getByRole("heading")).toHaveText(PRODUCTS.espresso.name);
  });
});

test.describe("Category filter", () => {
  test("Filter by category: only Coffee is listed and the address can be shared", async ({ page, context }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: "Coffee" }).click();

    await expect(page).toHaveURL(/\?category=coffee$/);
    await expect(page.getByRole("heading", { level: 1, name: "Coffee" })).toBeVisible();
    await expect(page.getByText("12 products")).toBeVisible();
    await expect(cards(page)).toHaveCount(12);
    const names = await cards(page).getByRole("heading").allTextContents();
    expect(names).toContain(PRODUCTS.kenya.name);
    expect(names).not.toContain(PRODUCTS.grinder.name);
    expect(names).not.toContain(PRODUCTS.hoodie.name);

    // The same address in a new tab shows the same filtered list.
    const tab = await context.newPage();
    await tab.goto(page.url());
    await expect(tab.getByRole("heading", { level: 1, name: "Coffee" })).toBeVisible();
    expect(await cards(tab).getByRole("heading").allTextContents()).toEqual(names);
  });
});

test.describe("Search", () => {
  test("finds products by text", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Search products").fill("grinder");
    await page.getByRole("button", { name: "Search" }).click();

    await expect(page).toHaveURL(/\?q=grinder$/);
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).getByRole("heading")).toHaveText(PRODUCTS.grinder.name);
  });

  test("No results: says so and links back to all products", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Search products").fill("zzz-no-such-product");
    await page.getByRole("button", { name: "Search" }).click();

    await expect(page.getByText("No products were found.")).toBeVisible();
    await expect(cards(page)).toHaveCount(0);

    await page.getByRole("main").getByRole("link", { name: "View all products" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(cards(page)).toHaveCount(12);
  });
});

test.describe("Sorting", () => {
  test("Cheapest first: the cheapest product leads the list", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Sort products" }).getByRole("link", { name: "Price: low to high" }).click();

    await expect(page).toHaveURL(/\?sort=price-asc$/);
    await expect(cards(page).first().getByRole("heading")).toHaveText(PRODUCTS.filters.name);
    await expect(cards(page).first().getByTestId("product-card-price")).toHaveText(PRODUCTS.filters.price);

    const prices = (await cards(page).getByTestId("product-card-price").allTextContents()).map((price) =>
      Number.parseFloat(price.replace("$", "")),
    );
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test("Most expensive first", async ({ page }) => {
    await page.goto("/?sort=price-desc");
    await expect(cards(page).first().getByRole("heading")).toHaveText("Gooseneck kettle");
  });

  test("sorting keeps the category filter", async ({ page }) => {
    await page.goto("/?category=tea");
    await page.getByRole("navigation", { name: "Sort products" }).getByRole("link", { name: "Price: low to high" }).click();

    await expect(page).toHaveURL(/\?category=tea&sort=price-asc$/);
    await expect(cards(page)).toHaveCount(5);
    await expect(cards(page).first().getByRole("heading")).toHaveText("Chamomile 50g");
  });
});

test.describe("Product page", () => {
  test("Open a product: name, image, price, description and stock state", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: PRODUCTS.kenya.name }).click();

    await expect(page).toHaveURL(`/product/${PRODUCTS.kenya.slug}`);
    await expect(page.getByRole("heading", { level: 1, name: PRODUCTS.kenya.name })).toBeVisible();
    await expect(page.getByTestId("product-price")).toHaveText(PRODUCTS.kenya.price);
    await expect(page.getByTestId("product-stock")).toHaveText("2 in stock");
    await expect(page.getByText("Blackcurrant and grapefruit from a small lot.")).toBeVisible();

    const image = page.getByRole("img", { name: PRODUCTS.kenya.name });
    await expect(image).toBeVisible();
    await expect
      .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBeGreaterThan(0);
    await expect(page).toHaveTitle(`${PRODUCTS.kenya.name} – Pulse Storefront`);
  });

  test("Unknown product: a product-not-found page with HTTP status 404", async ({ page }) => {
    const response = await page.goto("/product/this-product-does-not-exist");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Product not found" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "View all products" })).toBeVisible();
  });
});

test.describe("Variations", () => {
  test("Choose a size: Large shows its own price and stock and can be added", async ({ page }) => {
    await page.goto(`/product/${PRODUCTS.hoodie.slug}`);

    const addToCart = page.getByRole("button", { name: "Add to cart" });
    await expect(page.getByTestId("product-price")).toHaveText(PRODUCTS.hoodie.price);
    await expect(addToCart).toBeDisabled();
    await expect(page.getByLabel("Size").getByRole("option")).toHaveText(["Choose size", "Medium", "Large"]);

    await page.getByLabel("Size").selectOption("Large");
    await expect(page.getByTestId("product-price")).toHaveText("$48.00");
    await expect(page.getByTestId("product-stock")).toHaveText("6 in stock");
    await expect(addToCart).toBeEnabled();

    await page.getByLabel("Size").selectOption("Medium");
    await expect(page.getByTestId("product-price")).toHaveText("$45.00");
    await expect(page.getByTestId("product-stock")).toHaveText("8 in stock");

    await page.getByLabel("Size").selectOption("");
    await expect(addToCart).toBeDisabled();
  });
});

test.describe("Out-of-stock products", () => {
  test("Sold-out product: marked Out of stock and has no add-to-cart action", async ({ page }) => {
    await page.goto(`/product/${PRODUCTS.filters.slug}`);

    await expect(page.getByRole("heading", { level: 1, name: PRODUCTS.filters.name })).toBeVisible();
    await expect(page.getByTestId("product-stock")).toHaveText("Out of stock");
    await expect(page.getByRole("button", { name: "Add to cart" })).toHaveCount(0);
    await expect(page.getByLabel("Quantity")).toHaveCount(0);
  });

  test("the list marks the sold-out product too", async ({ page }) => {
    await page.goto("/");
    const card = cards(page).filter({ hasText: PRODUCTS.filters.name });
    await expect(card.getByText("Out of stock")).toBeVisible();
  });
});

test.describe("Catalogue pages can be found and shared", () => {
  test("Shared product link: without scripts the response has name, price and a preview image", async ({ request, baseURL }) => {
    const response = await request.get(`/product/${PRODUCTS.kenya.slug}`);
    expect(response.status()).toBe(200);
    const html = await response.text();

    expect(html).toContain(PRODUCTS.kenya.name);
    expect(html).toContain(PRODUCTS.kenya.price);
    expect(html).toContain(`<title>${PRODUCTS.kenya.name} – Pulse Storefront</title>`);
    const image = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? "";
    // An absolute address on the storefront's own origin.
    expect(image.startsWith(`${baseURL}/store-media/`)).toBe(true);
    expect(image.endsWith(`/pulse-${PRODUCTS.kenya.slug}.jpg`)).toBe(true);

    // The preview image is served by the storefront itself.
    const picture = await request.get(image);
    expect(picture.status()).toBe(200);
    expect(picture.headers()["content-type"]).toContain("image/");
  });

  test("link-preview crawlers get title, description and image in the document head", async ({ request }) => {
    const response = await request.get(`/product/${PRODUCTS.kenya.slug}`, {
      headers: { "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)" },
    });
    const head = (await response.text()).split("</head>")[0];

    expect(head).toContain(`<title>${PRODUCTS.kenya.name} – Pulse Storefront</title>`);
    expect(head).toMatch(/<meta name="description" content="\$16\.00\. Blackcurrant and grapefruit/);
    expect(head).toMatch(/<meta property="og:title" content="Kenya AA 250g"/);
    expect(head).toMatch(/<meta property="og:image" content="[^"]+\/store-media\/[^"]+\.jpg"/);
  });

  test("the product list is rendered on the server with title, description and preview image", async ({ request, baseURL }) => {
    const html = await (await request.get("/")).text();

    expect(html).toContain("<title>All products – Pulse Storefront</title>");
    expect(html).toMatch(/<meta name="description" content="Browse the shop/);
    expect(html).toContain(`<meta property="og:image" content="${baseURL}/og-image"`);
    expect(html).toContain(PRODUCTS.espresso.name);
    expect(html).toContain(PRODUCTS.espresso.price);

    const picture = await request.get("/og-image");
    expect(picture.status()).toBe(200);
    expect(picture.headers()["content-type"]).toContain("image/png");
  });

  test("Forged host header: link previews use the configured site address", async ({ request, baseURL }) => {
    // The test server runs with SITE_URL set to its own address (see playwright.config.ts).
    const forged = {
      Host: "evil.example",
      "X-Forwarded-Host": "evil.example",
      "X-Forwarded-Proto": "https",
    };

    const product = await request.get(`/product/${PRODUCTS.kenya.slug}`, { headers: forged });
    expect(product.status()).toBe(200);
    const productHtml = await product.text();
    const image = productHtml.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? "";
    expect(image.startsWith(`${baseURL}/store-media/`)).toBe(true);
    expect(productHtml).not.toContain("evil.example");

    const listHtml = await (await request.get("/", { headers: forged })).text();
    expect(listHtml).toContain(`<meta property="og:image" content="${baseURL}/og-image"`);
    expect(listHtml).not.toContain("evil.example");
  });

  test("the address of the store never appears in a catalogue page", async ({ request }) => {
    for (const path of ["/", `/product/${PRODUCTS.kenya.slug}`]) {
      const html = await (await request.get(path)).text();
      expect(html, path).not.toContain("localhost:8890");
      expect(html, path).not.toContain("wp-content");
    }
  });
});
