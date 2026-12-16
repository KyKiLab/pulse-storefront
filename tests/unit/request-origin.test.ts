import { afterEach, describe, expect, it, vi } from "vitest";

import { SITE_URL_SETTING } from "@/lib/config";
import { originFromRequest, requestOrigin } from "@/lib/request-origin";

const requestHeaders = vi.hoisted(() => ({ read: vi.fn() }));

vi.mock("next/headers", () => ({ headers: requestHeaders.read }));

afterEach(() => {
  vi.unstubAllEnvs();
  requestHeaders.read.mockReset();
});

describe("the site address", () => {
  it("Forged host header: the configured address wins and the request is not looked at", async () => {
    vi.stubEnv(SITE_URL_SETTING, "https://shop.example.com/");
    requestHeaders.read.mockResolvedValue(
      new Headers({ host: "evil.example", "x-forwarded-host": "evil.example", "x-forwarded-proto": "http" }),
    );

    expect(await requestOrigin()).toBe("https://shop.example.com");
    expect(requestHeaders.read).not.toHaveBeenCalled();
  });

  it("Site address is not configured: the address comes from the request", async () => {
    vi.stubEnv(SITE_URL_SETTING, "");
    requestHeaders.read.mockResolvedValue(new Headers({ host: "localhost:3000" }));

    expect(await requestOrigin()).toBe("http://localhost:3000");
    expect(requestHeaders.read).toHaveBeenCalledOnce();
  });
});

describe("the site address worked out from a request", () => {
  it("uses http for localhost and https elsewhere", () => {
    expect(originFromRequest(new Headers({ host: "localhost:3000" }))).toBe("http://localhost:3000");
    expect(originFromRequest(new Headers({ host: "127.0.0.1:3100" }))).toBe("http://127.0.0.1:3100");
    expect(originFromRequest(new Headers({ host: "shop.example.com" }))).toBe("https://shop.example.com");
  });

  it("follows the forwarding headers a proxy adds", () => {
    const headers = new Headers({
      host: "10.0.0.5:3000",
      "x-forwarded-host": "shop.example.com",
      "x-forwarded-proto": "https, http",
    });
    expect(originFromRequest(headers)).toBe("https://shop.example.com");
  });

  it("falls back to localhost when the request names no host", () => {
    expect(originFromRequest(new Headers())).toBe("http://localhost");
  });
});
