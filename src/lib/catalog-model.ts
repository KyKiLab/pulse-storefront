import sanitizeHtml from "sanitize-html";

import { decodeEntities, htmlToText } from "@/lib/html";
import { mapImage, type ProductImage } from "@/lib/images";
import { currencyFromStore, formatPrice } from "@/lib/price";
import type { StoreCategory, StorePrices, StoreProduct } from "@/lib/store-api/types";

/** A product as the list shows it. */
export type ProductSummary = {
  id: number;
  slug: string;
  name: string;
  image: ProductImage | null;
  price: string;
  inStock: boolean;
};

export type ProductOption = { label: string; value: string };

export type ProductAttribute = {
  name: string;
  options: ProductOption[];
};

export type ProductVariation = {
  id: number;
  /** Attribute name to chosen value. An empty value means "any". */
  attributes: Record<string, string>;
  price: string;
  inStock: boolean;
  stockText: string;
  maxQuantity: number;
};

/** A product as its own page shows it. */
export type ProductDetail = ProductSummary & {
  kind: "simple" | "variable" | "other";
  summary: string;
  descriptionHtml: string;
  images: ProductImage[];
  purchasable: boolean;
  stockText: string;
  maxQuantity: number;
  attributes: ProductAttribute[];
  variations: ProductVariation[];
};

export type Category = { id: number; name: string; slug: string };

/** The price as the store defines it; a range for products whose variations differ in price. */
export function priceLabel(prices: StorePrices): string {
  const currency = currencyFromStore(prices);
  const range = prices.price_range;
  if (range && range.min_amount !== range.max_amount) {
    return `${formatPrice(range.min_amount, currency)} – ${formatPrice(range.max_amount, currency)}`;
  }
  return formatPrice(prices.price, currency);
}

export function stockLabel(product: StoreProduct): string {
  if (!product.is_in_stock) {
    return "Out of stock";
  }
  if (product.is_on_backorder) {
    return "Available on backorder";
  }
  return htmlToText(product.stock_availability?.text ?? "") || "In stock";
}

/** The largest quantity one add-to-cart may ask for. The store has the final say. */
function maxQuantity(product: StoreProduct): number {
  const maximum = product.add_to_cart?.maximum;
  return typeof maximum === "number" && maximum > 0 ? Math.min(maximum, 99) : 99;
}

export function toProductSummary(product: StoreProduct, storeUrl: string): ProductSummary {
  const name = decodeEntities(product.name);
  const image = product.images[0];
  return {
    id: product.id,
    slug: product.slug,
    name,
    image: image ? mapImage(image, storeUrl, name) : null,
    price: priceLabel(product.prices),
    inStock: product.is_in_stock,
  };
}

/** Product descriptions are the store owner's HTML. Only harmless formatting gets through. */
function cleanDescription(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "ul", "ol", "li", "h2", "h3", "h4", "blockquote", "a"],
    allowedAttributes: { a: ["href"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "nofollow noopener" }, true),
    },
  });
}

function toVariation(
  entry: StoreProduct["variations"][number],
  variation: StoreProduct | undefined,
): ProductVariation | null {
  if (!variation) {
    return null;
  }
  return {
    id: entry.id,
    attributes: Object.fromEntries(
      entry.attributes.map((attribute) => [decodeEntities(attribute.name), attribute.value]),
    ),
    price: priceLabel(variation.prices),
    inStock: variation.is_in_stock && variation.is_purchasable,
    stockText: stockLabel(variation),
    maxQuantity: maxQuantity(variation),
  };
}

export function toProductDetail(
  product: StoreProduct,
  variations: StoreProduct[],
  storeUrl: string,
): ProductDetail {
  const summary = toProductSummary(product, storeUrl);
  const kind = product.type === "simple" || product.type === "variable" ? product.type : "other";
  const variationsById = new Map(variations.map((variation) => [variation.id, variation]));

  return {
    ...summary,
    kind,
    summary: htmlToText(product.short_description || product.description),
    descriptionHtml: cleanDescription(product.description || product.short_description),
    images: product.images.map((image) => mapImage(image, storeUrl, summary.name)),
    purchasable: product.is_purchasable && kind !== "other",
    stockText: stockLabel(product),
    maxQuantity: maxQuantity(product),
    attributes: product.attributes
      .filter((attribute) => attribute.has_variations)
      .map((attribute) => ({
        name: decodeEntities(attribute.name),
        options: attribute.terms.map((term) => ({
          label: decodeEntities(term.name),
          value: term.slug,
        })),
      })),
    variations: product.variations
      .map((entry) => toVariation(entry, variationsById.get(entry.id)))
      .filter((variation): variation is ProductVariation => variation !== null),
  };
}

export function toCategory(category: StoreCategory): Category {
  return { id: category.id, name: decodeEntities(category.name), slug: category.slug };
}

/**
 * The variation that matches what the shopper chose, once every attribute has
 * a value. A variation attribute with an empty value accepts any choice.
 */
export function findVariation(
  product: Pick<ProductDetail, "attributes" | "variations">,
  chosen: Record<string, string>,
): ProductVariation | null {
  if (product.attributes.some((attribute) => !chosen[attribute.name])) {
    return null;
  }
  return (
    product.variations.find((variation) =>
      product.attributes.every((attribute) => {
        const wanted = variation.attributes[attribute.name] ?? "";
        return wanted === "" || wanted.toLowerCase() === chosen[attribute.name].toLowerCase();
      }),
    ) ?? null
  );
}
