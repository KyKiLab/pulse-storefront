import "server-only";

import { cookies, headers } from "next/headers";

import { getStoreUrl } from "@/lib/config";
import { ORDER_COOKIE } from "@/lib/cookie-names";
import { decodeEntities } from "@/lib/html";
import { mapImage, type ProductImage } from "@/lib/images";
import { currencyFromStore, formatPrice } from "@/lib/price";
import { storeApi } from "@/lib/store-api";
import type { StoreOrder } from "@/lib/store-api/types";

/**
 * What the storefront remembers about the order a shopper just placed.
 *
 * The Store API shows a guest order only to someone who knows the order key
 * and the billing email. The key travels in the confirmation address; the
 * email stays in this httpOnly cookie, so the address alone is not enough and
 * the email never appears in a URL.
 */
const ORDER_COOKIE_LIFETIME_SECONDS = 7 * 24 * 60 * 60;

export type PlacedOrder = {
  id: number;
  number: string;
  email: string;
  paymentMethod: string;
};

export async function rememberOrder(order: PlacedOrder): Promise<void> {
  const requestHeaders = await headers();
  (await cookies()).set(ORDER_COOKIE, JSON.stringify(order), {
    httpOnly: true,
    sameSite: "lax",
    secure: requestHeaders.get("x-forwarded-proto") === "https",
    path: "/order",
    maxAge: ORDER_COOKIE_LIFETIME_SECONDS,
  });
}

export async function recallOrder(id: number): Promise<PlacedOrder | null> {
  const value = (await cookies()).get(ORDER_COOKIE)?.value;
  if (!value) {
    return null;
  }
  try {
    const order = JSON.parse(value) as Partial<PlacedOrder>;
    if (
      order.id === id &&
      typeof order.email === "string" &&
      typeof order.number === "string" &&
      typeof order.paymentMethod === "string"
    ) {
      return order as PlacedOrder;
    }
  } catch {
    // A cookie that is not ours: treat it as absent.
  }
  return null;
}

export type OrderView = {
  lines: {
    name: string;
    image: ProductImage | null;
    attributes: { name: string; value: string }[];
    quantity: number;
    lineTotal: string;
  }[];
  subtotal: string;
  shipping: string | null;
  total: string;
};

/** Reads an order from the store. The store refuses when key or email do not match the order. */
export async function readOrder(id: number, key: string, email: string): Promise<OrderView> {
  const storeUrl = getStoreUrl();
  const response = await storeApi().request<StoreOrder>(`/order/${id}`, {
    query: { key, billing_email: email },
  });
  const order = response.data;
  const currency = currencyFromStore(order.totals);

  return {
    lines: order.items.map((item) => {
      const name = decodeEntities(item.name);
      const image = item.images?.[0];
      return {
        name,
        image: image ? mapImage(image, storeUrl, name) : null,
        attributes: (item.variation ?? []).map((entry) => ({
          name: decodeEntities(entry.attribute),
          value: decodeEntities(entry.value),
        })),
        quantity: item.quantity,
        lineTotal: formatPrice(item.totals.line_total, currencyFromStore(item.totals)),
      };
    }),
    subtotal: formatPrice(order.totals.subtotal, currency),
    shipping:
      order.needs_shipping && order.totals.total_shipping !== null
        ? formatPrice(order.totals.total_shipping, currency)
        : null,
    total: formatPrice(order.totals.total_price, currency),
  };
}
