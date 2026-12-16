import type { ProductImage } from "@/lib/images";

type Props = {
  image: ProductImage | null;
  /** The `sizes` attribute: how wide the image is shown at each viewport width. */
  sizes: string;
  /** Load at once instead of lazily. Use for the main image of a page. */
  eager?: boolean;
  className?: string;
};

/**
 * A product picture. The store already made several sizes of every upload; the
 * browser picks one through `srcset`, and fetches it from the storefront's own
 * /store-media address. That is why this is a plain <img> and not next/image:
 * nothing needs to be resized again, and no image host has to be configured at
 * build time.
 */
export function StoreImage({ image, sizes, eager = false, className }: Props) {
  if (!image) {
    return <div className={`image-placeholder ${className ?? ""}`} aria-hidden="true" />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- see the comment above
    <img
      className={className}
      src={image.src}
      srcSet={image.srcSet || undefined}
      sizes={image.srcSet ? sizes : undefined}
      alt={image.alt}
      width={800}
      height={800}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}
