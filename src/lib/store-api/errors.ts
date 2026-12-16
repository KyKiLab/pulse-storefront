import { htmlToText } from "@/lib/html";

/**
 * What went wrong, in the terms the storefront acts on:
 *
 * - `unavailable`: the store did not answer, timed out, answered with a server
 *   error or answered with something that is not the Store API. The shopper
 *   sees "temporarily unavailable" and can retry.
 * - `rejected`: the store understood the request and refused it (not enough
 *   stock, invalid address, ...). `message` is the store's own reason.
 * - `not_found`: the thing asked for does not exist.
 */
export type StoreApiErrorKind = "unavailable" | "rejected" | "not_found";

export class StoreApiError extends Error {
  readonly kind: StoreApiErrorKind;
  /** HTTP status of the store's answer, or 0 when there was no answer. */
  readonly status: number;
  /** The store's error code, such as `woocommerce_rest_product_out_of_stock`. */
  readonly code: string;

  constructor(kind: StoreApiErrorKind, message: string, status: number, code: string) {
    super(message);
    this.name = "StoreApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
  }
}

export function isStoreApiError(error: unknown): error is StoreApiError {
  return error instanceof StoreApiError;
}

type StoreErrorBody = {
  code?: unknown;
  message?: unknown;
  data?: { params?: unknown } | null;
};

/**
 * The store's reason as plain text. For a failed field check the Store API puts
 * the useful sentence in `data.params` ("The provided postcode / ZIP is not
 * valid") and only "Invalid parameter(s): shipping_address" in `message`.
 */
export function storeMessage(body: unknown): string {
  if (!body || typeof body !== "object") {
    return "";
  }
  const { message, data } = body as StoreErrorBody;
  const params = data && typeof data === "object" ? data.params : undefined;
  if (params && typeof params === "object") {
    const reasons = Object.values(params as Record<string, unknown>)
      .filter((reason): reason is string => typeof reason === "string")
      .map((reason) => htmlToText(reason));
    const unique = [...new Set(reasons)].filter(Boolean);
    if (unique.length > 0) {
      return unique.join(" ");
    }
  }
  return typeof message === "string" ? htmlToText(message) : "";
}

/** Maps an HTTP answer that is not a success to a StoreApiError. */
export function errorFromResponse(status: number, body: unknown): StoreApiError {
  const code =
    body && typeof body === "object" && typeof (body as StoreErrorBody).code === "string"
      ? ((body as StoreErrorBody).code as string)
      : `http_${status}`;
  const message = storeMessage(body);

  if (status >= 500 || status === 429 || status === 408) {
    return new StoreApiError(
      "unavailable",
      message || `The store answered with HTTP ${status}.`,
      status,
      code,
    );
  }
  if (status === 404) {
    return new StoreApiError("not_found", message || "Not found.", status, code);
  }
  return new StoreApiError(
    "rejected",
    message || `The store refused the request (HTTP ${status}).`,
    status,
    code,
  );
}
