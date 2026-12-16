import "server-only";

import { headers } from "next/headers";

/**
 * The address shoppers use to reach the storefront, such as https://shop.example.com,
 * worked out from the request. Link previews need absolute image addresses, and
 * this avoids a second setting just for that.
 */
export async function requestOrigin(): Promise<string> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost";
  const protocol =
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
  return `${protocol.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}
