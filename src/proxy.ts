import { NextResponse, type NextRequest } from "next/server";

import { getStoreUrl } from "@/lib/config";
import { CART_COOKIE } from "@/lib/cookie-names";

/**
 * Two checks that must happen before a page starts to render, because a page
 * that streams has already answered "200 OK":
 *
 * 1. /product/<slug>: an unknown product gets a real HTTP 404.
 * 2. /checkout: a shopper without a cart is sent to the cart page.
 */
export const config = {
  matcher: ["/product/:slug", "/checkout"],
};

const KNOWN_FOR_MS = 60_000;
const MAX_REMEMBERED = 500;
const remembered = new Map<string, { exists: boolean; until: number }>();

/**
 * Asks the store whether a product with this slug exists; the answer is kept
 * for 60 seconds, like the catalogue cache. `null` means the store did not
 * answer: the page then renders and shows "temporarily unavailable" itself.
 */
async function productExists(slug: string): Promise<boolean | null> {
  const known = remembered.get(slug);
  if (known && known.until > Date.now()) {
    return known.exists;
  }

  try {
    const url = new URL(`${getStoreUrl()}/wp-json/wc/store/v1/products`);
    url.searchParams.set("slug", slug);
    url.searchParams.set("per_page", "1");
    url.searchParams.set("_fields", "id");
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!response.ok) {
      return null;
    }
    const products: unknown = await response.json();
    if (!Array.isArray(products)) {
      return null;
    }

    if (remembered.size >= MAX_REMEMBERED) {
      remembered.clear();
    }
    remembered.set(slug, { exists: products.length > 0, until: Date.now() + KNOWN_FOR_MS });
    return products.length > 0;
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Server Actions post to the page address; only page loads are checked.
  if (request.method !== "GET" && request.method !== "HEAD") {
    return NextResponse.next();
  }

  if (pathname === "/checkout") {
    return request.cookies.has(CART_COOKIE)
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/cart", request.url));
  }

  let slug: string;
  try {
    slug = decodeURIComponent(pathname.slice("/product/".length));
  } catch {
    return NextResponse.rewrite(new URL("/product-not-found", request.url));
  }
  if ((await productExists(slug)) === false) {
    return NextResponse.rewrite(new URL("/product-not-found", request.url));
  }
  return NextResponse.next();
}
