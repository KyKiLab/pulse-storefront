import { isStoreApiError } from "@/lib/store-api/errors";

export const UNAVAILABLE_MESSAGE =
  "The shop is temporarily unavailable. Please try again in a moment.";

/**
 * What to tell the shopper when a cart or checkout call fails: the store's own
 * reason when it refused the request, otherwise that the shop is unavailable.
 * Raw errors never reach the page.
 */
export function failureMessage(error: unknown): string {
  if (isStoreApiError(error) && error.kind !== "unavailable" && error.message) {
    return error.message;
  }
  console.error("[store] call failed:", error instanceof Error ? error.message : error);
  return UNAVAILABLE_MESSAGE;
}
