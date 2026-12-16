import { decodeEntities } from "@/lib/html";
import { mapImage, type ProductImage } from "@/lib/images";
import { currencyFromStore, formatPrice } from "@/lib/price";
import type { StoreAddress, StoreCart } from "@/lib/store-api/types";

/** A line of the cart, with every amount already formatted as the store defines it. */
export type CartLine = {
  key: string;
  /** The store's ID of the product or variation in this line. */
  productId: number;
  name: string;
  image: ProductImage | null;
  /** Chosen attributes of a variation, such as Size: Large. */
  attributes: { name: string; value: string }[];
  quantity: number;
  minQuantity: number;
  maxQuantity: number;
  editable: boolean;
  /** Units left in stock when the store reports that stock is running low. */
  lowStockRemaining: number | null;
  unitPrice: string;
  lineTotal: string;
};

export type ShippingOption = {
  id: string;
  name: string;
  price: string;
  selected: boolean;
};

export type ShippingPackage = {
  id: number;
  name: string;
  options: ShippingOption[];
};

export type CheckoutAddress = {
  email: string;
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  postcode: string;
  country: string;
};

/** The cart exactly as the store reports it. The storefront adds nothing up itself. */
export type CartView = {
  lines: CartLine[];
  /** Number of units in the cart, as shown in the header. */
  itemCount: number;
  subtotal: string;
  /** `null` until the store has calculated shipping. */
  shipping: string | null;
  total: string;
  needsShipping: boolean;
  shippingPackages: ShippingPackage[];
  /** IDs of the payment methods the store has enabled for this cart. */
  paymentMethodIds: string[];
  address: CheckoutAddress;
};

export const EMPTY_ADDRESS: CheckoutAddress = {
  email: "",
  firstName: "",
  lastName: "",
  address: "",
  city: "",
  postcode: "",
  country: "",
};

export function toCheckoutAddress(billing: StoreAddress, shipping: StoreAddress): CheckoutAddress {
  return {
    email: billing.email ?? "",
    firstName: shipping.first_name || billing.first_name,
    lastName: shipping.last_name || billing.last_name,
    address: shipping.address_1 || billing.address_1,
    city: shipping.city || billing.city,
    postcode: shipping.postcode || billing.postcode,
    country: shipping.country || billing.country,
  };
}

export function toCartView(cart: StoreCart, storeUrl: string): CartView {
  const currency = currencyFromStore(cart.totals);

  return {
    lines: cart.items.map((item) => {
      const name = decodeEntities(item.name);
      const image = item.images[0];
      return {
        key: item.key,
        productId: item.id,
        name,
        image: image ? mapImage(image, storeUrl, name) : null,
        attributes: item.variation.map((entry) => ({
          name: decodeEntities(entry.attribute),
          value: decodeEntities(entry.value),
        })),
        quantity: item.quantity,
        minQuantity: item.quantity_limits.minimum,
        maxQuantity: item.quantity_limits.maximum,
        editable: item.quantity_limits.editable,
        lowStockRemaining: item.low_stock_remaining,
        unitPrice: formatPrice(item.prices.price, currencyFromStore(item.prices)),
        lineTotal: formatPrice(item.totals.line_total, currencyFromStore(item.totals)),
      };
    }),
    itemCount: cart.items_count,
    subtotal: formatPrice(cart.totals.total_items, currency),
    shipping:
      cart.needs_shipping && cart.totals.total_shipping !== null
        ? formatPrice(cart.totals.total_shipping, currency)
        : null,
    total: formatPrice(cart.totals.total_price, currency),
    needsShipping: cart.needs_shipping,
    shippingPackages: cart.shipping_rates.map((shippingPackage) => ({
      id: shippingPackage.package_id,
      name: decodeEntities(shippingPackage.name),
      options: shippingPackage.shipping_rates.map((rate) => ({
        id: rate.rate_id,
        name: decodeEntities(rate.name),
        price: formatPrice(rate.price, currencyFromStore(rate)),
        selected: rate.selected,
      })),
    })),
    paymentMethodIds: cart.payment_methods,
    address: toCheckoutAddress(cart.billing_address, cart.shipping_address),
  };
}
