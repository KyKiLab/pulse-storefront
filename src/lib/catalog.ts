import "server-only";

import { cacheLife } from "next/cache";
import { unstable_rethrow } from "next/navigation";

import { getStoreUrl } from "@/lib/config";
import {
  toCategory,
  toProductDetail,
  toProductSummary,
  type Category,
  type ProductDetail,
  type ProductSummary,
} from "@/lib/catalog-model";
import { PRODUCTS_PER_PAGE, type SortId } from "@/lib/catalog-url";
import { storeApi } from "@/lib/store-api";
import type { StoreCategory, StoreProduct } from "@/lib/store-api/types";

/**
 * All catalogue reads go through this file, and this is the only file that
 * caches Store API data. Every function uses the "catalogue" cache profile from
 * next.config.ts: an answer is reused for 60 seconds, then refreshed.
 *
 * Cart, checkout and order calls are never cached; they live in cart.ts.
 *
 * A cached function cannot hand a typed error to its caller, so these functions
 * simply throw when the store fails. Nothing is cached in that case. Callers use
 * `loadCatalog` to turn any failure into the "temporarily unavailable" page.
 */

export type ProductList = {
  products: ProductSummary[];
  total: number;
  totalPages: number;
};

const SORTING: Record<SortId, { orderby: string; order: string }> = {
  newest: { orderby: "date", order: "desc" },
  "price-asc": { orderby: "price", order: "asc" },
  "price-desc": { orderby: "price", order: "desc" },
};

export async function getProducts(query: {
  page: number;
  categoryId?: number;
  search?: string;
  sort: SortId;
}): Promise<ProductList> {
  "use cache";
  cacheLife("catalogue");

  const storeUrl = getStoreUrl();
  const response = await storeApi().request<StoreProduct[]>("/products", {
    query: {
      page: query.page,
      per_page: PRODUCTS_PER_PAGE,
      category: query.categoryId,
      search: query.search,
      // Only what the store owner made visible in the shop or, when searching, in search results.
      catalog_visibility: query.search ? "search" : "catalog",
      ...SORTING[query.sort],
    },
  });

  return {
    products: response.data.map((product) => toProductSummary(product, storeUrl)),
    total: response.total ?? response.data.length,
    totalPages: response.totalPages ?? 1,
  };
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("catalogue");

  const response = await storeApi().request<StoreCategory[]>("/products/categories", {
    query: { per_page: 100, hide_empty: "true" },
  });
  return response.data.filter((category) => category.count > 0).map(toCategory);
}

/** The product with this slug, or `null` when the store has no such product. */
export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("catalogue");

  const storeUrl = getStoreUrl();
  const api = storeApi();
  const found = await api.request<StoreProduct[]>("/products", {
    query: { slug, per_page: 1 },
  });
  const product = found.data[0];
  if (!product) {
    return null;
  }

  let variations: StoreProduct[] = [];
  if (product.type === "variable") {
    const response = await api.request<StoreProduct[]>("/products", {
      query: { type: "variation", parent: product.id, per_page: 100 },
    });
    variations = response.data;
  }

  return toProductDetail(product, variations, storeUrl);
}

export type CatalogResult<T> = { ok: true; data: T } | { ok: false };

/** Runs a catalogue read and reports a failed store as `{ ok: false }` instead of throwing. */
export async function loadCatalog<T>(read: () => Promise<T>): Promise<CatalogResult<T>> {
  try {
    return { ok: true, data: await read() };
  } catch (error) {
    // Let Next.js handle its own control-flow errors (prerendering, redirects).
    unstable_rethrow(error);
    console.error("[store] catalogue read failed:", error instanceof Error ? error.message : error);
    return { ok: false };
  }
}
