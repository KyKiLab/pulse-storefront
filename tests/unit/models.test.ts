import { describe, expect, it } from "vitest";

import { toCartView } from "@/lib/cart-model";
import { findVariation, toProductDetail, toProductSummary } from "@/lib/catalog-model";
import { decodeEntities, htmlToText } from "@/lib/html";
import { toMediaUrl } from "@/lib/images";
import type { StoreCart, StoreProduct } from "@/lib/store-api/types";

import { fixtureBody } from "./fixtures";

const STORE_URL = "http://localhost:8890";

describe("HTML helpers", () => {
  it("decodes the entities the store uses in names and messages", () => {
    expect(decodeEntities("&quot;Kenya AA&quot; &amp; more &#36;5 &#x20AC;")).toBe('"Kenya AA" & more $5 €');
    expect(decodeEntities("Kenya AA 250g &times; 1")).toBe("Kenya AA 250g × 1");
    expect(decodeEntities("&unknown; stays")).toBe("&unknown; stays");
  });

  it("turns HTML into one line of plain text", () => {
    expect(htmlToText("<p>Blackcurrant &amp; grapefruit.</p>\n<p>Nearly gone.</p>")).toBe(
      "Blackcurrant & grapefruit. Nearly gone.",
    );
  });
});

describe("image addresses", () => {
  it("moves store uploads to the storefront's own origin", () => {
    expect(toMediaUrl(`${STORE_URL}/wp-content/uploads/2026/12/kenya.jpg`, STORE_URL)).toBe(
      "/store-media/2026/12/kenya.jpg",
    );
  });

  it("leaves images on other hosts alone", () => {
    expect(toMediaUrl("https://cdn.example.com/kenya.jpg", STORE_URL)).toBe(
      "https://cdn.example.com/kenya.jpg",
    );
  });
});

describe("product view models", () => {
  const products = fixtureBody<StoreProduct[]>("products");
  const hoodie = fixtureBody<StoreProduct[]>("product-variable")[0];
  const variations = fixtureBody<StoreProduct[]>("product-variations");

  it("summarises a product for the list without any store address", () => {
    const summary = toProductSummary(products[0], STORE_URL);

    expect(summary).toMatchObject({
      slug: "espresso-blend-250g",
      name: "Espresso blend 250g",
      price: "$12.50",
      inStock: true,
    });
    expect(summary.image?.src).toMatch(/^\/store-media\//);
    expect(JSON.stringify(summary)).not.toContain("localhost:8890");
  });

  it("shows a price range for a product whose variations differ in price", () => {
    expect(toProductSummary(hoodie, STORE_URL).price).toBe("$45.00 – $48.00");
  });

  it("describes a variable product with its attributes and variations", () => {
    const detail = toProductDetail(hoodie, variations, STORE_URL);

    expect(detail.kind).toBe("variable");
    expect(detail.attributes).toEqual([
      {
        name: "Size",
        options: [
          { label: "Medium", value: "Medium" },
          { label: "Large", value: "Large" },
        ],
      },
    ]);
    expect(detail.variations.map((variation) => [variation.attributes, variation.price])).toEqual([
      [{ Size: "Medium" }, "$45.00"],
      [{ Size: "Large" }, "$48.00"],
    ]);
    expect(detail.variations.every((variation) => variation.inStock)).toBe(true);
    expect(JSON.stringify(detail)).not.toContain("localhost:8890");
  });

  it("needs every attribute before it names a variation", () => {
    const detail = toProductDetail(hoodie, variations, STORE_URL);

    expect(findVariation(detail, {})).toBeNull();
    expect(findVariation(detail, { Size: "" })).toBeNull();
    expect(findVariation(detail, { Size: "Large" })?.price).toBe("$48.00");
    expect(findVariation(detail, { Size: "large" })?.price).toBe("$48.00");
    expect(findVariation(detail, { Size: "Extra large" })).toBeNull();
  });

  it("removes scripts and event handlers from product descriptions", () => {
    const risky: StoreProduct = {
      ...products[0],
      description:
        '<p onclick="steal()">Good <strong>coffee</strong>.</p><script>steal()</script><img src=x onerror="steal()"><a href="javascript:steal()">link</a>',
    };
    const html = toProductDetail(risky, [], STORE_URL).descriptionHtml;

    expect(html).toContain("<strong>coffee</strong>");
    expect(html).not.toMatch(/script|onclick|onerror|javascript:|<img/i);
  });
});

describe("cart view model", () => {
  const cart = toCartView(fixtureBody<StoreCart>("cart-one-item"), STORE_URL);

  it("shows the store's amounts, formatted and not recalculated", () => {
    expect(cart.itemCount).toBe(1);
    expect(cart.subtotal).toBe("$16.00");
    expect(cart.shipping).toBe("$5.00");
    expect(cart.total).toBe("$21.00");
    expect(cart.lines[0]).toMatchObject({
      name: "Kenya AA 250g",
      quantity: 1,
      maxQuantity: 2,
      lowStockRemaining: 2,
      unitPrice: "$16.00",
      lineTotal: "$16.00",
    });
  });

  it("lists the store's shipping options and payment methods", () => {
    expect(cart.shippingPackages[0].options).toEqual([
      { id: expect.stringMatching(/^flat_rate:/), name: "Flat rate", price: "$5.00", selected: true },
      { id: expect.stringMatching(/^local_pickup:/), name: "Local pickup", price: "$0.00", selected: false },
    ]);
    expect(cart.paymentMethodIds).toEqual(["bacs", "cod"]);
  });

  it("keeps store addresses out of what is sent to the browser", () => {
    expect(JSON.stringify(cart)).not.toContain("localhost:8890");
  });
});
