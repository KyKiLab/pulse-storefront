import { expect, type Page } from "@playwright/test";

import { STORE_URL } from "./backend";

/** Products of the seeded demo shop that the tests rely on (see backend/seed/seed.php). */
export const PRODUCTS = {
  espresso: { slug: "espresso-blend-250g", name: "Espresso blend 250g", price: "$12.50" },
  grinder: { slug: "hand-grinder", name: "Hand grinder", price: "$49.00" },
  hoodie: { slug: "pulse-hoodie", name: "Pulse hoodie", price: "$45.00 – $48.00" },
  filters: { slug: "paper-filters-100-pack", name: "Paper filters (100 pack)", price: "$6.50" },
  kenya: { slug: "kenya-aa-250g", name: "Kenya AA 250g", price: "$16.00" },
} as const;

export const ADDRESS = {
  email: "ada@example.test",
  firstName: "Ada",
  lastName: "Lovelace",
  address: "1 Main Street",
  city: "London",
  postcode: "SW1A 1AA",
  country: "United Kingdom",
};

export const cartCount = (page: Page) => page.getByTestId("cart-count");

/** Opens a product page and adds the product to the cart. */
export async function addToCart(page: Page, product: { slug: string; name: string }): Promise<void> {
  await page.goto(`/product/${product.slug}`);
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByTestId("cart-confirmation")).toContainText(product.name);
}

/** Fills in the checkout form. Leaves the form on the last field. */
export async function fillCheckout(page: Page, overrides: Partial<typeof ADDRESS> = {}): Promise<void> {
  const details = { ...ADDRESS, ...overrides };
  await page.getByLabel("Email address").fill(details.email);
  await page.getByLabel("First name").fill(details.firstName);
  await page.getByLabel("Last name").fill(details.lastName);
  await page.getByLabel("Street address").fill(details.address);
  await page.getByLabel("Town or city").fill(details.city);
  await page.getByLabel("Country").selectOption({ label: details.country });
  await page.getByLabel("Postcode").fill(details.postcode);
}

/** The shopper's cart as the store itself reports it, read with the token from the cookie. */
export async function storeCart(page: Page): Promise<{
  items_count: number;
  totals: { total_items: string; total_shipping: string | null; total_price: string };
}> {
  const cookies = await page.context().cookies();
  const token = cookies.find((cookie) => cookie.name === "pulse_cart_token")?.value;
  if (!token) {
    throw new Error("The shopper has no cart cookie.");
  }
  const response = await fetch(`${STORE_URL}/wp-json/wc/store/v1/cart`, {
    headers: { "Cart-Token": token },
  });
  return response.json();
}

/** "1250" in minor units as the seeded shop shows it: $12.50 */
export function usd(minorUnits: string): string {
  const cents = minorUnits.padStart(3, "0");
  return `$${cents.slice(0, -2)}.${cents.slice(-2)}`;
}
