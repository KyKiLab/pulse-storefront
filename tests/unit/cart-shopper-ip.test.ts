import { afterEach, describe, expect, it, vi } from "vitest";

import { readCart } from "@/lib/cart";
import { STORE_URL_SETTING, TRUSTED_IP_HEADER_SETTING } from "@/lib/config";

import { fetchReturning, loadFixture } from "./fixtures";

const request = vi.hoisted(() => ({ headers: vi.fn() }));

vi.mock("next/headers", () => ({
  headers: request.headers,
  cookies: async () => ({ get: () => ({ value: "token-of-this-shopper" }) }),
}));

let store = 0;

/** Reads the cart as a request with these headers would, and returns what the store was sent. */
async function headersSentToStore(
  trustedHeader: string,
  incoming: Record<string, string>,
): Promise<Record<string, string>> {
  // A new store address each time, so the client is created with this test's fetch.
  vi.stubEnv(STORE_URL_SETTING, `https://shop-${++store}.example.com`);
  vi.stubEnv(TRUSTED_IP_HEADER_SETTING, trustedHeader);
  request.headers.mockResolvedValue(new Headers(incoming));
  const fetchMock = vi.fn(fetchReturning(loadFixture("cart-one-item")));
  vi.stubGlobal("fetch", fetchMock);

  await readCart();

  const [, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
  return init.headers as Record<string, string>;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  request.headers.mockReset();
});

describe("the shopper's IP address on cart calls to the store", () => {
  it("Trusted header is configured: the store is sent the address from that header", async () => {
    const sent = await headersSentToStore("x-real-ip", { "x-real-ip": "203.0.113.7" });
    expect(sent["X-Forwarded-For"]).toBe("203.0.113.7");
  });

  it("Forged forwarding header: the forged address is not passed on", async () => {
    const sent = await headersSentToStore("x-real-ip", {
      "x-real-ip": "203.0.113.7",
      "x-forwarded-for": "198.51.100.1",
    });
    expect(sent["X-Forwarded-For"]).toBe("203.0.113.7");
    expect(JSON.stringify(sent)).not.toContain("198.51.100.1");
  });

  it("No trusted header is configured: the store is sent no shopper address", async () => {
    const sent = await headersSentToStore("", {
      "x-forwarded-for": "198.51.100.1",
      "x-real-ip": "198.51.100.1",
    });
    expect(sent).toEqual({ Accept: "application/json", "Cart-Token": "token-of-this-shopper" });
    // The request's headers are not even read.
    expect(request.headers).not.toHaveBeenCalled();
  });

  it("Trusted header holds more than one address: the store is sent no shopper address", async () => {
    const sent = await headersSentToStore("x-forwarded-for", {
      "x-forwarded-for": "198.51.100.1, 203.0.113.7",
    });
    expect(sent).toEqual({ Accept: "application/json", "Cart-Token": "token-of-this-shopper" });
  });
});
