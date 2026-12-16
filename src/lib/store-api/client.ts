import { StoreApiError, errorFromResponse } from "./errors";

export const STORE_API_PATH = "/wp-json/wc/store/v1";
export const DEFAULT_TIMEOUT_MS = 8000;

export type StoreApiRequest = {
  method?: "GET" | "POST";
  /** Query string values; `undefined` entries are left out. */
  query?: Record<string, string | number | undefined>;
  /** JSON body for POST requests. */
  body?: unknown;
  /** The shopper's Store API Cart-Token, for cart and checkout calls. */
  cartToken?: string;
  /** The shopper's IP address, passed on so store rate limits count shoppers, not this server. */
  clientIp?: string;
};

export type StoreApiResponse<T> = {
  data: T;
  /** The Cart-Token header of the answer, when the store sent one. */
  cartToken: string | null;
  /** X-WP-Total: how many items the whole collection has. */
  total: number | null;
  /** X-WP-TotalPages: how many pages the collection has. */
  totalPages: number | null;
};

export type StoreApiClient = {
  request<T>(path: string, options?: StoreApiRequest): Promise<StoreApiResponse<T>>;
};

export type StoreApiClientOptions = {
  /** Store address without a trailing slash, for example https://shop.example.com */
  storeUrl: string;
  timeoutMs?: number;
  /** Replaceable for tests. */
  fetch?: typeof fetch;
};

function headerNumber(headers: Headers, name: string): number | null {
  const value = headers.get(name);
  if (value === null) {
    return null;
  }
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? number : null;
}

/**
 * A small client for the public WooCommerce Store API. It sends no credentials:
 * the only thing that identifies a shopper is the Cart-Token the store issued.
 *
 * Every failure is thrown as a StoreApiError, so callers never see a raw fetch
 * error, an HTML error page or a half-parsed body.
 */
export function createStoreApiClient(options: StoreApiClientOptions): StoreApiClient {
  const { storeUrl, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const fetchImpl = options.fetch ?? fetch;

  return {
    async request<T>(path: string, request: StoreApiRequest = {}) {
      const url = new URL(`${storeUrl}${STORE_API_PATH}${path}`);
      for (const [name, value] of Object.entries(request.query ?? {})) {
        if (value !== undefined && value !== "") {
          url.searchParams.set(name, String(value));
        }
      }

      const headers: Record<string, string> = { Accept: "application/json" };
      if (request.body !== undefined) {
        headers["Content-Type"] = "application/json";
      }
      if (request.cartToken) {
        headers["Cart-Token"] = request.cartToken;
      }
      if (request.clientIp) {
        headers["X-Forwarded-For"] = request.clientIp;
      }

      let response: Response;
      try {
        response = await fetchImpl(url, {
          method: request.method ?? "GET",
          headers,
          body: request.body === undefined ? undefined : JSON.stringify(request.body),
          signal: AbortSignal.timeout(timeoutMs),
          cache: "no-store",
          redirect: "follow",
        });
      } catch (error) {
        const timedOut =
          error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
        throw new StoreApiError(
          "unavailable",
          timedOut
            ? `The store did not answer within ${timeoutMs} ms.`
            : "The store could not be reached.",
          0,
          timedOut ? "timeout" : "network_error",
        );
      }

      let body: unknown;
      try {
        body = await response.json();
      } catch {
        // An HTML error page, a login wall or an empty body: not the Store API.
        throw new StoreApiError(
          "unavailable",
          `The store answered with HTTP ${response.status} and a body that is not JSON.`,
          response.status,
          "invalid_response",
        );
      }

      if (!response.ok) {
        throw errorFromResponse(response.status, body);
      }

      return {
        data: body as T,
        cartToken: response.headers.get("Cart-Token"),
        total: headerNumber(response.headers, "X-WP-Total"),
        totalPages: headerNumber(response.headers, "X-WP-TotalPages"),
      };
    },
  };
}
