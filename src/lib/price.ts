import { decodeEntities } from "./html";

/**
 * How the store wants an amount to be shown. Every Store API price and total
 * carries these fields next to the amount.
 */
export type Currency = {
  code: string;
  minorUnit: number;
  decimalSeparator: string;
  thousandSeparator: string;
  prefix: string;
  suffix: string;
};

/** The currency fields as the Store API sends them. */
export type StoreCurrencyFields = {
  currency_code: string;
  currency_minor_unit: number;
  currency_decimal_separator: string;
  currency_thousand_separator: string;
  currency_prefix: string;
  currency_suffix: string;
};

export function currencyFromStore(fields: StoreCurrencyFields): Currency {
  return {
    code: fields.currency_code,
    minorUnit: fields.currency_minor_unit,
    decimalSeparator: decodeEntities(fields.currency_decimal_separator),
    thousandSeparator: decodeEntities(fields.currency_thousand_separator),
    prefix: decodeEntities(fields.currency_prefix),
    suffix: decodeEntities(fields.currency_suffix),
  };
}

/**
 * Formats an amount given in minor units ("1250" with two decimals is 12.50)
 * exactly as the store's currency settings describe. It only moves the decimal
 * point and adds separators and the currency sign: it never does arithmetic on
 * prices, so the storefront cannot disagree with the store.
 */
export function formatPrice(amount: string | number, currency: Currency): string {
  const raw = String(amount).trim();
  const negative = raw.startsWith("-");
  const digits = raw.replace(/\D/g, "") || "0";
  const minorUnit = Math.max(0, Math.trunc(currency.minorUnit));

  const padded = digits.padStart(minorUnit + 1, "0");
  const whole = padded.slice(0, padded.length - minorUnit).replace(/^0+(?=\d)/, "");
  const fraction = minorUnit > 0 ? padded.slice(-minorUnit) : "";

  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, currency.thousandSeparator);
  const number = fraction ? `${grouped}${currency.decimalSeparator}${fraction}` : grouped;

  return `${negative ? "-" : ""}${currency.prefix}${number}${currency.suffix}`;
}
