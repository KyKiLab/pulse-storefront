import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The one place where catalogue caching is configured. Catalogue data is
  // read through `use cache` functions in src/lib/catalog.ts, which all use
  // this profile: fresh for 60 seconds, then refreshed in the background.
  cacheLife: {
    catalogue: {
      stale: 60,
      revalidate: 60,
      expire: 300,
    },
  },
};

export default nextConfig;
