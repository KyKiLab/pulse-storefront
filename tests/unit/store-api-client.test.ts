import { describe, expect, it, vi } from "vitest";

import { createStoreApiClient } from "@/lib/store-api/client";
import { StoreApiError } from "@/lib/store-api/errors";
import type { StoreCart, StoreProduct } from "@/lib/store-api/types";

import { fetchReturning, loadFixture } from "./fixtures";

const STORE_URL = "https://shop.example.com";

function clientFor(fixtureName: string) {
  const fetchMock = vi.fn(fetchReturning(loadFixture(fixtureName)));
  return { client: createStoreApiClient({ storeUrl: STORE_URL, fetch: fetchMock }), fetchMock };
}

async function failure(promise: Promise<unknown>): Promise<StoreApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(StoreApiError);
    return error as StoreApiError;
  }
  throw new Error("Expected the call to fail.");
}

describe("Store API client: requests", () => {
  it("calls the public Store API of the configured store", async () => {
    const { client, fetchMock } = clientFor("products");
    await client.request("/products", { query: { page: 2, per_page: 12, search: undefined } });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe(
      "https://shop.example.com/wp-json/wc/store/v1/products?page=2&per_page=12",
    );
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
  });

  it("never sends credentials: no Authorization header, no cookies, no nonce", async () => {
    const { client, fetchMock } = clientFor("cart-one-item");
    await client.request("/cart/add-item", {
      method: "POST",
      body: { id: 1, quantity: 1 },
      cartToken: "token-of-this-shopper",
      clientIp: "203.0.113.7",
    });

    const [, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(init.headers).toEqual({
      Accept: "application/json",
      "Content-Type": "application/json",
      "Cart-Token": "token-of-this-shopper",
      "X-Forwarded-For": "203.0.113.7",
    });
    expect(init.body).toBe('{"id":1,"quantity":1}');
    expect(init.credentials).toBeUndefined();
  });

  it("sends no forwarding header when there is no shopper address", async () => {
    const { client, fetchMock } = clientFor("cart-one-item");
    await client.request("/cart", { cartToken: "token-of-this-shopper" });
    await client.request("/cart", { cartToken: "token-of-this-shopper", clientIp: undefined });

    for (const call of fetchMock.mock.calls) {
      const [, init] = call as unknown as [URL, RequestInit];
      expect(init.headers).toEqual({
        Accept: "application/json",
        "Cart-Token": "token-of-this-shopper",
      });
    }
  });
});

describe("Store API client: answers", () => {
  it("returns typed products with the collection totals", async () => {
    const { client } = clientFor("products");
    const response = await client.request<StoreProduct[]>("/products");

    expect(response.data).toHaveLength(2);
    expect(response.data[0].name).toBe("Espresso blend 250g");
    expect(response.data[0].prices.price).toBe("1250");
    expect(response.data[0].prices.currency_minor_unit).toBe(2);
    expect(response.total).toBe(30);
    expect(response.totalPages).toBe(15);
    expect(response.cartToken).toBeNull();
  });

  it("returns the cart together with the Cart-Token the store issued", async () => {
    const { client } = clientFor("cart-one-item");
    const response = await client.request<StoreCart>("/cart");

    expect(response.cartToken).toBe("recorded.cart.token");
    expect(response.data.items_count).toBe(1);
    expect(response.data.items[0].name).toBe("Kenya AA 250g");
    expect(response.data.totals.total_price).toBe("2100");
    expect(response.data.payment_methods).toEqual(["bacs", "cod"]);
  });
});

describe("Store API client: error mapping", () => {
  it("maps a refused cart change to `rejected` with the store's own reason", async () => {
    const { client } = clientFor("cart-out-of-stock");
    const error = await failure(client.request("/cart/add-item", { method: "POST", body: {} }));

    expect(error.kind).toBe("rejected");
    expect(error.status).toBe(400);
    expect(error.code).toBe("woocommerce_rest_product_out_of_stock");
    expect(error.message).toBe(
      'You cannot add "Paper filters (100 pack)" to the cart because the product is out of stock.',
    );
  });

  it("keeps the store's reason when a quantity is above what the store allows", async () => {
    const { client } = clientFor("cart-quantity-too-high");
    const error = await failure(client.request("/cart/update-item", { method: "POST", body: {} }));

    expect(error.kind).toBe("rejected");
    expect(error.code).toBe("invalid_quantity");
    expect(error.message).toBe('The maximum quantity of "Kenya AA 250g" allowed in the cart is 2');
  });

  it("uses the field reason of a failed address check, not the generic parameter message", async () => {
    const { client } = clientFor("address-invalid-postcode");
    const error = await failure(client.request("/cart/update-customer", { method: "POST", body: {} }));

    expect(error.kind).toBe("rejected");
    expect(error.code).toBe("rest_invalid_param");
    expect(error.message).toBe("The provided postcode / ZIP is not valid");
  });

  it("maps a change without a Cart-Token to `rejected` with status 401", async () => {
    const { client } = clientFor("cart-missing-token");
    const error = await failure(client.request("/cart/add-item", { method: "POST", body: {} }));

    expect(error.kind).toBe("rejected");
    expect(error.status).toBe(401);
    expect(error.code).toBe("woocommerce_rest_missing_nonce");
  });

  it("maps HTTP 404 to `not_found`", async () => {
    const { client } = clientFor("order-wrong-key");
    const error = await failure(client.request("/order/1"));

    expect(error.kind).toBe("not_found");
    expect(error.status).toBe(404);
  });

  it("maps HTTP 500 to `unavailable` and does not pass the store's HTML on", async () => {
    const { client } = clientFor("server-error");
    const error = await failure(client.request("/products"));

    expect(error.kind).toBe("unavailable");
    expect(error.status).toBe(500);
    expect(error.code).toBe("internal_server_error");
    expect(error.message).not.toContain("<");
  });

  it("maps an HTML error page from a gateway to `unavailable`", async () => {
    const fetchMock: typeof fetch = async () =>
      new Response("<html><body><h1>502 Bad Gateway</h1></body></html>", {
        status: 502,
        headers: { "content-type": "text/html" },
      });
    const client = createStoreApiClient({ storeUrl: STORE_URL, fetch: fetchMock });
    const error = await failure(client.request("/products"));

    expect(error.kind).toBe("unavailable");
    expect(error.status).toBe(502);
    expect(error.code).toBe("invalid_response");
  });

  it("maps a successful answer that is not JSON to `unavailable`", async () => {
    const fetchMock: typeof fetch = async () =>
      new Response("<html><body>Maintenance</body></html>", { status: 200 });
    const client = createStoreApiClient({ storeUrl: STORE_URL, fetch: fetchMock });
    const error = await failure(client.request("/products"));

    expect(error.kind).toBe("unavailable");
    expect(error.code).toBe("invalid_response");
  });

  it("gives up after the timeout and reports `unavailable`", async () => {
    // A store that never answers: the request only ends when the client aborts it.
    const fetchMock: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      });
    const client = createStoreApiClient({ storeUrl: STORE_URL, fetch: fetchMock, timeoutMs: 30 });

    const started = Date.now();
    const error = await failure(client.request("/products"));

    expect(error.kind).toBe("unavailable");
    expect(error.code).toBe("timeout");
    expect(error.status).toBe(0);
    expect(error.message).toContain("30 ms");
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it("maps a refused connection to `unavailable`", async () => {
    const fetchMock: typeof fetch = async () => {
      throw new TypeError("fetch failed");
    };
    const client = createStoreApiClient({ storeUrl: STORE_URL, fetch: fetchMock });
    const error = await failure(client.request("/products"));

    expect(error.kind).toBe("unavailable");
    expect(error.code).toBe("network_error");
    expect(error.message).toBe("The store could not be reached.");
  });
});
