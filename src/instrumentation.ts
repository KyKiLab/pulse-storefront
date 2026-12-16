import { StoreConfigError, getStoreUrl } from "@/lib/config";

/**
 * Runs once when the server starts, before it accepts requests.
 *
 * A missing or invalid store URL stops the start: the message names the
 * setting and the process exits, instead of a server that answers every
 * request with an error.
 */
export function register() {
  try {
    getStoreUrl();
  } catch (error) {
    if (error instanceof StoreConfigError && process.env.NEXT_RUNTIME === "nodejs") {
      console.error(`\nPulse Storefront cannot start: ${error.message}\n`);
      process.exit(1);
    }
    throw error;
  }
}
