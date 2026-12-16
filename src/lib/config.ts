/**
 * The storefront's settings. One is required: the address of the WooCommerce
 * store. Two are optional and matter in production: the public address of the
 * storefront and the request header that carries the shopper's IP address.
 * All are read on the server only and never sent to the browser.
 */
export const STORE_URL_SETTING = "WOOCOMMERCE_STORE_URL";

export class StoreConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StoreConfigError";
  }
}

/**
 * Checks a store URL and returns it without a trailing slash.
 * Throws a StoreConfigError that names the setting when the value is unusable.
 */
export function parseStoreUrl(value: string | undefined): string {
  const trimmed = value?.trim();
  if (!trimmed) {
    throw new StoreConfigError(
      `${STORE_URL_SETTING} is not set. Set it to the address of your WooCommerce store, for example ${STORE_URL_SETTING}=https://shop.example.com`,
    );
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new StoreConfigError(
      `${STORE_URL_SETTING} is not a valid URL: "${trimmed}". Use the full address of your WooCommerce store, for example https://shop.example.com`,
    );
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new StoreConfigError(
      `${STORE_URL_SETTING} must start with http:// or https://, but it is "${trimmed}".`,
    );
  }
  if (url.username || url.password) {
    throw new StoreConfigError(
      `${STORE_URL_SETTING} must not contain a user name or password. The storefront uses only the public Store API.`,
    );
  }

  return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}

/** The configured store URL, without a trailing slash. */
export function getStoreUrl(): string {
  return parseStoreUrl(process.env[STORE_URL_SETTING]);
}

export const SITE_URL_SETTING = "SITE_URL";

/**
 * Checks the storefront's own public address, such as https://shop.example.com,
 * and returns it without a trailing slash. Not set means "work it out from the
 * request" and returns undefined.
 */
export function parseSiteUrl(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new StoreConfigError(
      `${SITE_URL_SETTING} is not a valid URL: "${trimmed}". Use the public address of the storefront, for example ${SITE_URL_SETTING}=https://shop.example.com`,
    );
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new StoreConfigError(
      `${SITE_URL_SETTING} must start with http:// or https://, but it is "${trimmed}".`,
    );
  }
  if (url.username || url.password) {
    throw new StoreConfigError(`${SITE_URL_SETTING} must not contain a user name or password.`);
  }
  if (url.pathname !== "/" || url.search || url.hash) {
    throw new StoreConfigError(
      `${SITE_URL_SETTING} must be the address of the site without a path, but it is "${trimmed}". Use, for example, ${url.origin}`,
    );
  }

  return url.origin;
}

/** The configured public address of the storefront, or undefined when it is not set. */
export function getSiteUrl(): string | undefined {
  return parseSiteUrl(process.env[SITE_URL_SETTING]);
}

export const TRUSTED_IP_HEADER_SETTING = "TRUSTED_CLIENT_IP_HEADER";

/** The characters an HTTP header name may consist of (RFC 9110, "token"). */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/**
 * Checks the name of the request header that the hosting platform sets with
 * the shopper's IP address, and returns it in lower case. Not set means "no
 * header is trusted" and returns undefined.
 */
export function parseTrustedIpHeader(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }
  if (!HEADER_NAME.test(trimmed)) {
    throw new StoreConfigError(
      `${TRUSTED_IP_HEADER_SETTING} is not a valid header name: "${trimmed}". Use the name of the header your hosting sets with the visitor's IP address, for example ${TRUSTED_IP_HEADER_SETTING}=x-real-ip`,
    );
  }
  return trimmed.toLowerCase();
}

/** The configured trusted header name in lower case, or undefined when it is not set. */
export function getTrustedIpHeader(): string | undefined {
  return parseTrustedIpHeader(process.env[TRUSTED_IP_HEADER_SETTING]);
}

/** Reads every setting once. Throws a StoreConfigError that names the first unusable one. */
export function checkSettings(): void {
  getStoreUrl();
  getSiteUrl();
  getTrustedIpHeader();
}
