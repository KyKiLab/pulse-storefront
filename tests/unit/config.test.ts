import { afterEach, describe, expect, it, vi } from "vitest";

import { STORE_URL_SETTING, StoreConfigError, getStoreUrl, parseStoreUrl } from "@/lib/config";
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
});
