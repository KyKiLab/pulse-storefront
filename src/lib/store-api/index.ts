import "server-only";

import { getStoreUrl } from "@/lib/config";
import { createStoreApiClient, type StoreApiClient } from "./client";

let client: StoreApiClient | undefined;
let clientStoreUrl: string | undefined;

/** The Store API client for the configured store. Server only. */
export function storeApi(): StoreApiClient {
  const storeUrl = getStoreUrl();
  if (!client || clientStoreUrl !== storeUrl) {
    client = createStoreApiClient({ storeUrl });
    clientStoreUrl = storeUrl;
  }
  return client;
}

export * from "./client";
export * from "./errors";
export type * from "./types";
