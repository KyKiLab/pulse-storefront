import { afterEach, describe, expect, it, vi } from "vitest";

import {
  SITE_URL_SETTING,
  STORE_URL_SETTING,
  StoreConfigError,
  TRUSTED_IP_HEADER_SETTING,
  getStoreUrl,
  parseSiteUrl,
  parseStoreUrl,
  parseTrustedIpHeader,
} from "@/lib/config";
import { register } from "@/instrumentation";

describe("store URL setting", () => {
  it("is called WOOCOMMERCE_STORE_URL", () => {
    expect(STORE_URL_SETTING).toBe("WOOCOMMERCE_STORE_URL");
  });

  it.each([undefined, "", "   "])("fails with a message naming the setting when it is %j", (value) => {
    expect(() => parseStoreUrl(value)).toThrow(StoreConfigError);
    expect(() => parseStoreUrl(value)).toThrow(/WOOCOMMERCE_STORE_URL is not set/);
  });

  it.each(["shop.example.com", "not a url", "//shop.example.com"])(
    "fails with a message naming the setting when %j is not a valid URL",
    (value) => {
      expect(() => parseStoreUrl(value)).toThrow(StoreConfigError);
      expect(() => parseStoreUrl(value)).toThrow(/WOOCOMMERCE_STORE_URL is not a valid URL/);
    },
  );

  it("accepts only http and https", () => {
    expect(() => parseStoreUrl("ftp://shop.example.com")).toThrow(
      /WOOCOMMERCE_STORE_URL must start with http:\/\/ or https:\/\//,
    );
  });

  it("refuses credentials in the URL, because the storefront never uses any", () => {
    expect(() => parseStoreUrl("https://user:secret@shop.example.com")).toThrow(
      /WOOCOMMERCE_STORE_URL must not contain a user name or password/,
    );
  });

  it("returns the URL without a trailing slash and keeps a sub-folder", () => {
    expect(parseStoreUrl("https://shop.example.com/")).toBe("https://shop.example.com");
    expect(parseStoreUrl(" http://localhost:8890 ")).toBe("http://localhost:8890");
    expect(parseStoreUrl("https://example.com/shop/")).toBe("https://example.com/shop");
  });
});

describe("trusted client IP header setting", () => {
  it("is called TRUSTED_CLIENT_IP_HEADER", () => {
    expect(TRUSTED_IP_HEADER_SETTING).toBe("TRUSTED_CLIENT_IP_HEADER");
  });

  it.each([undefined, "", "   "])("is optional: %j means no header is trusted", (value) => {
    expect(parseTrustedIpHeader(value)).toBeUndefined();
  });

  it.each([
    ["x-real-ip", "x-real-ip"],
    ["X-Real-IP", "x-real-ip"],
    [" CF-Connecting-IP ", "cf-connecting-ip"],
    ["x-vercel-forwarded-for", "x-vercel-forwarded-for"],
  ])("accepts the header name %j in any letter case", (value, expected) => {
    expect(parseTrustedIpHeader(value)).toBe(expected);
  });

  it.each(["x real ip", "x-real-ip:", "x-real-ip, x-forwarded-for", "x-real-ip\nx", "заголовок"])(
    "fails with a message naming the setting when %j is not a header name",
    (value) => {
      expect(() => parseTrustedIpHeader(value)).toThrow(StoreConfigError);
      expect(() => parseTrustedIpHeader(value)).toThrow(
        /TRUSTED_CLIENT_IP_HEADER is not a valid header name/,
      );
    },
  );
});

describe("site address setting", () => {
  it("is called SITE_URL", () => {
    expect(SITE_URL_SETTING).toBe("SITE_URL");
  });

  it.each([undefined, "", "   "])(
    "is optional: %j means the address comes from the request",
    (value) => {
      expect(parseSiteUrl(value)).toBeUndefined();
    },
  );

  it("returns the address without a trailing slash", () => {
    expect(parseSiteUrl("https://shop.example.com/")).toBe("https://shop.example.com");
    expect(parseSiteUrl(" http://localhost:3000 ")).toBe("http://localhost:3000");
  });

  it.each(["shop.example.com", "not a url", "//shop.example.com"])(
    "fails with a message naming the setting when %j has no protocol",
    (value) => {
      expect(() => parseSiteUrl(value)).toThrow(StoreConfigError);
      expect(() => parseSiteUrl(value)).toThrow(/SITE_URL is not a valid URL/);
    },
  );

  it("accepts only http and https", () => {
    expect(() => parseSiteUrl("ftp://shop.example.com")).toThrow(
      /SITE_URL must start with http:\/\/ or https:\/\//,
    );
  });

  it.each(["https://example.com/shop", "https://example.com/?a=1", "https://example.com/#top"])(
    "fails with a message naming the setting when %j has a path, query or fragment",
    (value) => {
      expect(() => parseSiteUrl(value)).toThrow(StoreConfigError);
      expect(() => parseSiteUrl(value)).toThrow(
        /SITE_URL must be the address of the site without a path/,
      );
    },
  );

  it("refuses a user name or password", () => {
    expect(() => parseSiteUrl("https://user:secret@shop.example.com")).toThrow(
      /SITE_URL must not contain a user name or password/,
    );
  });
});

describe("startup", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("reads the setting from the environment", () => {
    vi.stubEnv(STORE_URL_SETTING, "https://shop.example.com/");
    expect(getStoreUrl()).toBe("https://shop.example.com");
    expect(() => register()).not.toThrow();
  });

  it("stops the server with a message naming the setting when it is missing", () => {
    vi.stubEnv(STORE_URL_SETTING, "");
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    const exit = vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("process.exit");
    }) as never);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => register()).toThrow("process.exit");
    expect(exit).toHaveBeenCalledWith(1);
    expect(log.mock.calls[0][0]).toContain("WOOCOMMERCE_STORE_URL is not set");
  });

  it("stops the server when the setting is not a URL", () => {
    vi.stubEnv(STORE_URL_SETTING, "localhost:8890/shop");
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    const exit = vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("process.exit");
    }) as never);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => register()).toThrow("process.exit");
    expect(exit).toHaveBeenCalledWith(1);
    expect(log.mock.calls[0][0]).toContain("WOOCOMMERCE_STORE_URL");
  });

  it.each([
    [TRUSTED_IP_HEADER_SETTING, "x real ip"],
    [SITE_URL_SETTING, "shop.example.com"],
    [SITE_URL_SETTING, "https://example.com/shop"],
  ])("stops the server with a message naming %s when it is %j", (setting, value) => {
    vi.stubEnv(STORE_URL_SETTING, "https://shop.example.com");
    vi.stubEnv(setting, value);
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    const exit = vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("process.exit");
    }) as never);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => register()).toThrow("process.exit");
    expect(exit).toHaveBeenCalledWith(1);
    expect(log.mock.calls[0][0]).toContain("Pulse Storefront cannot start");
    expect(log.mock.calls[0][0]).toContain(setting);
  });

  it("starts with only the store URL, and with all three settings", () => {
    vi.stubEnv(STORE_URL_SETTING, "https://shop.example.com");
    vi.stubEnv(TRUSTED_IP_HEADER_SETTING, "");
    vi.stubEnv(SITE_URL_SETTING, "");
    expect(() => register()).not.toThrow();

    vi.stubEnv(TRUSTED_IP_HEADER_SETTING, "x-real-ip");
    vi.stubEnv(SITE_URL_SETTING, "https://storefront.example.com");
    expect(() => register()).not.toThrow();
  });
});
