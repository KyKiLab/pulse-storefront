import { describe, expect, it } from "vitest";

import { currencyFromStore, formatPrice, type Currency } from "@/lib/price";
import type { StoreCart } from "@/lib/store-api/types";

import { fixtureBody } from "./fixtures";

const USD: Currency = {
  code: "USD",
  minorUnit: 2,
  decimalSeparator: ".",
  thousandSeparator: ",",
  prefix: "$",
  suffix: "",
};

// WooCommerce set to euro, "right with space", comma as decimal and dot as thousand separator.
const EUR: Currency = {
  code: "EUR",
  minorUnit: 2,
  decimalSeparator: ",",
  thousandSeparator: ".",
  prefix: "",
  suffix: " €",
};

const JPY: Currency = {
  code: "JPY",
  minorUnit: 0,
  decimalSeparator: ".",
  thousandSeparator: ",",
  prefix: "¥",
  suffix: "",
};

describe("formatPrice", () => {
  it("shows 1250 in USD with two decimals as $12.50", () => {
    expect(formatPrice("1250", USD)).toBe("$12.50");
  });

  it("formats USD amounts of every size", () => {
    expect(formatPrice("0", USD)).toBe("$0.00");
    expect(formatPrice("5", USD)).toBe("$0.05");
    expect(formatPrice("50", USD)).toBe("$0.50");
    expect(formatPrice("500", USD)).toBe("$5.00");
    expect(formatPrice("123456789", USD)).toBe("$1,234,567.89");
    expect(formatPrice(4800, USD)).toBe("$48.00");
  });

  it("formats EUR with a comma for decimals, a dot for thousands and the sign after", () => {
    expect(formatPrice("1250", EUR)).toBe("12,50 €");
    expect(formatPrice("123456", EUR)).toBe("1.234,56 €");
    expect(formatPrice("99", EUR)).toBe("0,99 €");
  });

  it("formats a zero-decimal currency without a decimal part", () => {
    expect(formatPrice("1250", JPY)).toBe("¥1,250");
    expect(formatPrice("0", JPY)).toBe("¥0");
    expect(formatPrice("980", JPY)).toBe("¥980");
  });

  it("handles three decimals and negative amounts", () => {
    const KWD: Currency = { ...USD, code: "KWD", minorUnit: 3, prefix: "", suffix: " KD" };
    expect(formatPrice("12500", KWD)).toBe("12.500 KD");
    expect(formatPrice("-500", USD)).toBe("-$5.00");
  });

  it("reads the currency settings from a recorded Store API answer", () => {
    const cart = fixtureBody<StoreCart>("cart-one-item");
    const currency = currencyFromStore(cart.totals);

    expect(currency).toEqual(USD);
    expect(formatPrice(cart.totals.total_items, currency)).toBe("$16.00");
    expect(formatPrice(cart.totals.total_price, currency)).toBe("$21.00");
  });

  it("decodes HTML entities in currency signs", () => {
    const currency = currencyFromStore({
      currency_code: "EUR",
      currency_minor_unit: 2,
      currency_decimal_separator: ",",
      currency_thousand_separator: ".",
      currency_prefix: "",
      currency_suffix: "&nbsp;&euro;",
    });
    expect(formatPrice("1250", currency)).toBe("12,50 €");
  });
});
