import { isIP } from "node:net";

/** The part of a request's headers this module needs. */
type HeaderReader = { get(name: string): string | null };

/**
 * The shopper's IP address, for passing on to the store so that Store API rate
 * limiting counts shoppers and not this server.
 *
 * A visitor can send any header they like, so the address is read only from the
 * one header the operator named as trusted: the header their hosting platform
 * sets itself. Without that setting, or when the header does not hold exactly
 * one valid IP address, there is no address to pass on.
 */
export function shopperIp(
  requestHeaders: HeaderReader,
  trustedHeader: string | undefined,
): string | undefined {
  if (!trustedHeader) {
    return undefined;
  }
  const value = requestHeaders.get(trustedHeader)?.trim();
  // A list such as "198.51.100.1, 203.0.113.7" is not an IP address either.
  return value && isIP(value) !== 0 ? value : undefined;
}
