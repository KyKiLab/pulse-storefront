import { describe, expect, it } from "vitest";

import { shopperIp } from "@/lib/client-ip";

const request = (headers: Record<string, string>) => new Headers(headers);

describe("the shopper's IP address", () => {
  it("Trusted header is configured: the address comes from that header", () => {
    expect(shopperIp(request({ "x-real-ip": "203.0.113.7" }), "x-real-ip")).toBe("203.0.113.7");
  });

  it("Forged forwarding header: only the trusted header counts", () => {
    const headers = request({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" });
    expect(shopperIp(headers, "x-real-ip")).toBe("203.0.113.7");
  });

  it("No trusted header is configured: no address, whatever the request says", () => {
    const headers = request({
      "x-forwarded-for": "198.51.100.1",
      "x-real-ip": "198.51.100.1",
      "cf-connecting-ip": "198.51.100.1",
    });
    expect(shopperIp(headers, undefined)).toBeUndefined();
  });

  it("Trusted header holds more than one address: no address", () => {
    const headers = request({ "x-forwarded-for": "198.51.100.1, 203.0.113.7" });
    expect(shopperIp(headers, "x-forwarded-for")).toBeUndefined();
  });

  it("gives no address when the trusted header is missing from the request", () => {
    expect(shopperIp(request({ "x-forwarded-for": "198.51.100.1" }), "x-real-ip")).toBeUndefined();
  });

  it.each(["", "   ", "unknown", "203.0.113.7:4711", "999.1.1.1", "[2001:db8::1]", "203.0.113.7 198.51.100.1"])(
    "gives no address when the trusted header holds %j",
    (value) => {
      const headers = { get: () => value };
      expect(shopperIp(headers, "x-real-ip")).toBeUndefined();
    },
  );

  it("accepts IPv6 and trims white space", () => {
    expect(shopperIp(request({ "x-real-ip": " 2001:db8::1 " }), "x-real-ip")).toBe("2001:db8::1");
  });

  it("finds the header whatever its letter case in the request", () => {
    expect(shopperIp(request({ "X-Real-IP": "203.0.113.7" }), "x-real-ip")).toBe("203.0.113.7");
  });
});
