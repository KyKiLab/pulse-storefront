"use server";

import { refresh } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";

import { cartCall, cartChange } from "@/lib/cart";
import type { CheckoutAddress } from "@/lib/cart-model";
import {
  addressFromForm,
  isValidEmail,
  validateCheckout,
  type CheckoutErrors,
} from "@/lib/checkout-validation";
import { isCountryCode } from "@/lib/countries";
import { failureMessage } from "@/lib/failure";
import { rememberOrder } from "@/lib/order";
import { findPaymentMethod } from "@/lib/payment-methods";
import type { StoreCheckoutResult } from "@/lib/store-api/types";

export type CheckoutChangeResult = { error?: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 200) : "";
}

/** The address in the shape the Store API expects. The same address is used for billing and shipping. */
function storeAddresses(address: CheckoutAddress) {
  const shared = {
    first_name: address.firstName,
    last_name: address.lastName,
    address_1: address.address,
    city: address.city,
    postcode: address.postcode,
    country: address.country,
  };
  return {
    shipping_address: shared,
    billing_address: { ...shared, email: address.email },
  };
}

/**
 * Tells the store where the order goes, so it can offer shipping options and
 * work out the total. Called while the shopper fills in the form, so the
 * address may still be incomplete: only what is filled in is sent.
 */
export async function updateAddress(input: CheckoutAddress): Promise<CheckoutChangeResult> {
  const country = text(input?.country).toUpperCase();
  if (!isCountryCode(country)) {
    return {};
  }
  const email = text(input.email);
  const { shipping_address, billing_address } = storeAddresses({
    email: isValidEmail(email) ? email : "",
    firstName: text(input.firstName),
    lastName: text(input.lastName),
    address: text(input.address),
    city: text(input.city),
    postcode: text(input.postcode),
    country,
  });
  const filled = (address: Record<string, string>) =>
    Object.fromEntries(Object.entries(address).filter(([, value]) => value !== ""));

  try {
    await cartChange("/cart/update-customer", {
      shipping_address: filled(shipping_address),
      billing_address: filled(billing_address),
    });
    return {};
  } catch (error) {
    unstable_rethrow(error);
    return { error: failureMessage(error) };
  } finally {
    refresh();
  }
}

/** Chooses one of the shipping options the store offered. The store answers with the new total. */
export async function chooseShipping(packageId: number, rateId: string): Promise<CheckoutChangeResult> {
  if (!Number.isInteger(packageId) || typeof rateId !== "string" || !rateId) {
    return { error: "That shipping option is not available." };
  }
  try {
    await cartChange("/cart/select-shipping-rate", { package_id: packageId, rate_id: rateId });
    return {};
  } catch (error) {
    unstable_rethrow(error);
    return { error: failureMessage(error) };
  } finally {
    refresh();
  }
}

export type PlaceOrderState = {
  /** Problems found before the order was sent, by field. */
  fieldErrors?: CheckoutErrors;
  /** The store's reason for refusing the order, or a general problem. */
  message?: string;
};

/**
 * Places the order. On success the shopper is sent to the confirmation page;
 * otherwise the reason comes back and the form keeps what was entered.
 */
export async function placeOrder(
  _previous: PlaceOrderState,
  formData: FormData,
): Promise<PlaceOrderState> {
  const address = addressFromForm(formData);
  const fieldErrors = validateCheckout(address);
  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors, message: "Check the highlighted fields and try again." };
  }

  // Only methods on the storefront's allowlist are ever sent to the store.
  const paymentMethod = findPaymentMethod(text(formData.get("paymentMethod")));
  if (!paymentMethod) {
    return { message: "Choose how you want to pay." };
  }

  let order: StoreCheckoutResult;
  try {
    order = await cartCall<StoreCheckoutResult>("/checkout", {
      method: "POST",
      body: { ...storeAddresses(address), payment_method: paymentMethod.id },
    });
    await rememberOrder({
      id: order.order_id,
      number: String(order.order_number || order.order_id),
      email: address.email,
      paymentMethod: paymentMethod.id,
    });
  } catch (error) {
    unstable_rethrow(error);
    return { message: failureMessage(error) };
  }

  redirect(`/order/${order.order_id}?key=${encodeURIComponent(order.order_key)}`);
}
