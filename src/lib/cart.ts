import "server-only";

import { cookies, headers } from "next/headers";

import { getStoreUrl } from "@/lib/config";
import { CART_COOKIE } from "@/lib/cookie-names";
import { toCartView, type CartView } from "@/lib/cart-model";
import { StoreApiError, storeApi, type StoreApiRequest } from "@/lib/store-api";
import type { StoreCart } from "@/lib/store-api/types";

/**
 * How the shopper's cart is found again.
 *
 * The Store API identifies a guest cart by a Cart-Token: a signed token the
 * store issues with its first answer and expects back in a header. The
 * storefront keeps that token in an httpOnly cookie. Page scripts cannot read
 * it, and the browser only ever sends it to the storefront, which adds it to
 * the calls it makes to the store on the shopper's behalf.
 */
const FALLBACK_LIFETIME_SECONDS = 2 * 24 * 60 * 60;

/** The lifetime the store gave the token (its `exp` claim), in seconds from now. */
function tokenLifetime(token: string): number {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"));
    const seconds = Number(payload.exp) - Math.floor(Date.now() / 1000);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : FALLBACK_LIFETIME_SECONDS;
  } catch {
    return FALLBACK_LIFETIME_SECONDS;
  }
}

async function readToken(): Promise<string | undefined> {
  return (await cookies()).get(CART_COOKIE)?.value || undefined;
}

/** Stores the token. Only possible in a Server Action or Route Handler. */
async function writeToken(token: string): Promise<void> {
  const requestHeaders = await headers();
  (await cookies()).set(CART_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: requestHeaders.get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: tokenLifetime(token),
  });
}

/**
 * The shopper's IP address, passed on to the store so that Store API rate
 * limiting (when the store has it switched on) counts shoppers and not this server.
 */
async function clientIp(): Promise<string | undefined> {
  const requestHeaders = await headers();
  const candidate =
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    requestHeaders.get("x-real-ip")?.trim();
  return candidate && /^[0-9a-fA-F:.]{3,45}$/.test(candidate) ? candidate : undefined;
}

/**
 * Reads the cart for rendering. A shopper without a cart cookie has an empty
 * cart, so the store is not asked at all and `null` is returned.
 */
export async function readCart(): Promise<CartView | null> {
  const token = await readToken();
  if (!token) {
    return null;
  }
  const response = await storeApi().request<StoreCart>("/cart", {
    cartToken: token,
    clientIp: await clientIp(),
  });
  return toCartView(response.data, getStoreUrl());
}

/**
 * Makes a cart or checkout call for the current shopper and keeps the cookie in
 * step with the token the store answers with. Must run in a Server Action.
 *
 * A shopper's first call has no token yet. The Store API refuses changes
 * without one, so the token is fetched first with a plain cart read. The same
 * happens once when the store no longer accepts a token (it expired).
 */
export async function cartCall<T>(path: string, request: StoreApiRequest = {}): Promise<T> {
  const api = storeApi();
  const ip = await clientIp();

  const freshToken = async (): Promise<string> => {
    const response = await api.request<StoreCart>("/cart", { clientIp: ip });
    if (!response.cartToken) {
      throw new StoreApiError(
        "unavailable",
        "The store did not issue a Cart-Token.",
        200,
        "missing_cart_token",
      );
    }
    return response.cartToken;
  };

  let token = (await readToken()) ?? (await freshToken());
  let response;
  try {
    response = await api.request<T>(path, { ...request, cartToken: token, clientIp: ip });
  } catch (error) {
    if (!(error instanceof StoreApiError) || error.status !== 401) {
      throw error;
    }
    token = await freshToken();
    response = await api.request<T>(path, { ...request, cartToken: token, clientIp: ip });
  }

  await writeToken(response.cartToken ?? token);
  return response.data;
}

/** A cart call that answers with the cart, such as add, update and remove. */
export async function cartChange(path: string, body: unknown): Promise<CartView> {
  const cart = await cartCall<StoreCart>(path, { method: "POST", body });
  return toCartView(cart, getStoreUrl());
}
