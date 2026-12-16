import { describe, expect, it } from "vitest";

import { PRODUCTS_PER_PAGE, catalogHref, parseCatalogQuery } from "@/lib/catalog-url";

describe("catalogue addresses", () => {
  it("shows 12 products per page", () => {
    expect(PRODUCTS_PER_PAGE).toBe(12);
  });

  it("keeps the plain product list at /", () => {
    expect(catalogHref({})).toBe("/");
    expect(catalogHref({ page: 1, sort: "newest", category: "", search: "" })).toBe("/");
  });

  it("puts filter, search, sorting and page in the address", () => {
    expect(catalogHref({ category: "coffee", search: "blend", sort: "price-asc", page: 2 })).toBe(
      "/?category=coffee&q=blend&sort=price-asc&page=2",
    );
  });

  it("reads the state back from the address and ignores nonsense", () => {
    expect(parseCatalogQuery({ category: "Coffee", q: " blend ", sort: "price-desc", page: "3" })).toEqual({
      category: "coffee",
      search: "blend",
      sort: "price-desc",
      page: 3,
    });
    expect(parseCatalogQuery({ sort: "random", page: "-2" })).toEqual({
      category: "",
      search: "",
      sort: "newest",
      page: 1,
    });
  });
});
