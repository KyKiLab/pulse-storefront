/**
 * The storefront has exactly one setting: the address of the WooCommerce store.
 * It is read on the server only and never sent to the browser.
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
