import "server-only";

import { headers } from "next/headers";

import { getSiteUrl } from "@/lib/config";

/** The part of a request's headers this module needs. */
type HeaderReader = { get(name: string): string | null };

/**
 * The site address as the request describes it. A visitor controls these
 * headers unless the hosting overwrites them, so this is only the fallback for
 * when no site address is configured: fine on localhost, not for production.
 */
export function originFromRequest(requestHeaders: HeaderReader): string {
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost";
  const protocol =
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
  return `${protocol.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}

/**
 * The address shoppers use to reach the storefront, such as https://shop.example.com.
 * Link previews need absolute image addresses.
 *
 * The configured site address (`SITE_URL`) wins, and then no request header is
 * looked at. Without it the address is worked out from the request.
 */
export async function requestOrigin(): Promise<string> {
  return getSiteUrl() ?? originFromRequest(await headers());
}
