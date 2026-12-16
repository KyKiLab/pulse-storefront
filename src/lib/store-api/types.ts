/**
 * The parts of the WooCommerce Store API (wc/store/v1) responses that the
 * storefront reads. Fields the storefront does not use are left out.
 */
import type { StoreCurrencyFields } from "@/lib/price";

export type StoreImage = {
  id: number;
  src: string;
  thumbnail: string;
  srcset: string;
  sizes: string;
  name: string;
  alt: string;
};

export type StorePrices = StoreCurrencyFields & {
  price: string;
  regular_price: string;
  sale_price: string;
  price_range: { min_amount: string; max_amount: string } | null;
};

export type StoreProductAttribute = {
  id: number;
  name: string;
  taxonomy: string | null;
  has_variations: boolean;
  terms: { id: number; name: string; slug: string }[];
};

export type StoreProduct = {
  id: number;
  name: string;
  slug: string;
  parent: number;
  type: string;
  variation: string;
  sku: string;
  short_description: string;
  description: string;
  on_sale: boolean;
  prices: StorePrices;
  images: StoreImage[];
  categories: { id: number; name: string; slug: string }[];
  attributes: StoreProductAttribute[];
  variations: { id: number; attributes: { name: string; value: string }[] }[];
  has_options: boolean;
  is_purchasable: boolean;
  is_in_stock: boolean;
  is_on_backorder: boolean;
  low_stock_remaining: number | null;
  stock_availability: { text: string; class: string };
  add_to_cart: { minimum: number; maximum: number; multiple_of: number };
};

export type StoreCategory = {
  id: number;
  name: string;
  slug: string;
  parent: number;
  count: number;
};

export type StoreTotals = StoreCurrencyFields & {
  total_items: string;
  total_shipping: string | null;
  total_tax: string;
  total_price: string;
};

export type StoreCartItem = {
  key: string;
  id: number;
  type: string;
  quantity: number;
  quantity_limits: {
    minimum: number;
    maximum: number;
    multiple_of: number;
    editable: boolean;
  };
  name: string;
  low_stock_remaining: number | null;
  images: StoreImage[];
  variation: { attribute: string; value: string }[];
  prices: StorePrices;
  totals: StoreCurrencyFields & { line_subtotal: string; line_total: string };
};

export type StoreShippingRate = StoreCurrencyFields & {
  rate_id: string;
  name: string;
  description: string;
  delivery_time: string;
  price: string;
  method_id: string;
  selected: boolean;
};

export type StoreShippingPackage = {
  package_id: number;
  name: string;
  shipping_rates: StoreShippingRate[];
};

export type StoreAddress = {
  first_name: string;
  last_name: string;
  company: string;
  address_1: string;
  address_2: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  phone: string;
  email?: string;
};

export type StoreCart = {
  items: StoreCartItem[];
  totals: StoreTotals;
  shipping_address: StoreAddress;
  billing_address: StoreAddress;
  needs_payment: boolean;
  needs_shipping: boolean;
  shipping_rates: StoreShippingPackage[];
  items_count: number;
  payment_methods: string[];
  errors: { code: string; message: string }[];
};

export type StoreCheckoutResult = {
  order_id: number;
  status: string;
  order_key: string;
  order_number: string;
  payment_method: string;
  billing_address: StoreAddress;
  payment_result: { payment_status: string } | null;
};

export type StoreOrderItem = {
  id: number;
  quantity: number;
  name: string;
  images: StoreImage[];
  variation: { attribute: string; value: string }[];
  prices: StorePrices;
  totals: StoreCurrencyFields & { line_subtotal: string; line_total: string };
};

export type StoreOrder = {
  id: number;
  status: string;
  items: StoreOrderItem[];
  totals: StoreTotals & { subtotal: string };
  shipping_address: StoreAddress;
  billing_address: StoreAddress;
  needs_shipping: boolean;
};
