import { expect, test } from "@playwright/test";

import { wpEval } from "./backend";

const NEW_PRODUCT = "Cache test blend";

/** Adds a product to the store, marked like the seeded ones so the next seed removes it. */
function createProduct(): number {
  return wpEval<number>(`
    $product = new WC_Product_Simple();
    $product->set_name( '${NEW_PRODUCT}' );
    $product->set_slug( 'cache-test-blend' );
    $product->set_status( 'publish' );
    $product->set_regular_price( '9.90' );
    $product->update_meta_data( '_pulse_storefront_seed', '1' );
    pulse_result( $product->save() );
  `);
}

function deleteProduct(id: number): void {
  wpEval(`
    $product = wc_get_product( ${id} );
    pulse_result( $product ? $product->delete( true ) : false );
  `);
}

test.describe("Catalogue cache", () => {
  // Waits for the 60-second cache to refresh.
  test.describe.configure({ timeout: 240_000 });

  let created: number | undefined;

  test.afterAll(() => {
    if (created) {
      deleteProduct(created);
    }
  });

  test("a new product appears on the product list within the revalidation window, not on every request", async ({
    page,
  }) => {
    const newest = page.getByTestId("product-card").first().getByRole("heading");
    await page.goto("/");
    await expect(page.getByText("30 products, page 1 of 3")).toBeVisible();
    await expect(newest).not.toHaveText(NEW_PRODUCT);

    created = createProduct();
    const createdAt = Date.now();

    // Straight after the change the list is still answered from the cache.
    await page.reload();
    await expect(page.getByText("30 products, page 1 of 3")).toBeVisible();
    await expect(newest).not.toHaveText(NEW_PRODUCT);

    // Within the cache time (60 s) plus one background refresh, the new product leads the list.
    await expect
      .poll(
        async () => {
          await page.reload();
          return newest.textContent();
        },
        { timeout: 150_000, intervals: [5_000] },
      )
      .toBe(NEW_PRODUCT);
    const seconds = (Date.now() - createdAt) / 1000;
    expect(seconds).toBeGreaterThan(30);
    expect(seconds).toBeLessThan(150);
    await expect(page.getByText("31 products, page 1 of 3")).toBeVisible();

    // Its page opens and shows the store's price.
    await page.goto("/product/cache-test-blend");
    await expect(page.getByRole("heading", { level: 1, name: NEW_PRODUCT })).toBeVisible();
    await expect(page.getByTestId("product-price")).toHaveText("$9.90");
  });
});
