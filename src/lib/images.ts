import type { StoreImage } from "@/lib/store-api/types";

/** Where the storefront serves the store's uploaded images from. */
export const MEDIA_PATH = "/store-media";
const UPLOADS_PATH = "/wp-content/uploads/";

export type ProductImage = {
  src: string;
  srcSet: string;
  thumbnail: string;
  alt: string;
};

/**
 * Turns the address of an image in the store's uploads folder into an address
 * on the storefront's own origin, so the browser never asks the store for
 * anything. Images hosted elsewhere (a CDN, for example) keep their address.
 */
export function toMediaUrl(url: string, storeUrl: string): string {
  const prefix = `${storeUrl}${UPLOADS_PATH}`;
  return url.startsWith(prefix) ? `${MEDIA_PATH}/${url.slice(prefix.length)}` : url;
}

function toMediaSrcSet(srcset: string, storeUrl: string): string {
  return srcset
    .split(",")
    .map((candidate) => candidate.trim())
    .filter(Boolean)
    .map((candidate) => {
      const [url, ...descriptor] = candidate.split(/\s+/);
      return [toMediaUrl(url, storeUrl), ...descriptor].join(" ");
    })
    .join(", ");
}

export function mapImage(image: StoreImage, storeUrl: string, fallbackAlt: string): ProductImage {
  return {
    src: toMediaUrl(image.src, storeUrl),
    srcSet: toMediaSrcSet(image.srcset ?? "", storeUrl),
    thumbnail: toMediaUrl(image.thumbnail || image.src, storeUrl),
    alt: image.alt || fallbackAlt,
  };
}
