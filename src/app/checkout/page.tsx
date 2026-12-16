import type { Metadata } from "next";
import Link from "next/link";
import { redirect, unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { CheckoutForm } from "@/components/checkout-form";
import { StoreUnavailable } from "@/components/store-unavailable";
import { readCart } from "@/lib/cart";
import type { CartView } from "@/lib/cart-model";
import { listCountries } from "@/lib/countries";
import { supportedPaymentMethods } from "@/lib/payment-methods";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false },
};

/** Never cached: it reads the shopper's cart from the store for every request. */
async function CheckoutContent() {
  let cart: CartView | null;
  try {
    cart = await readCart();
  } catch (error) {
    unstable_rethrow(error);
    return <StoreUnavailable />;
  }

  // The checkout needs a cart. The cart page says that it is empty.
  if (!cart || cart.lines.length === 0) {
    redirect("/cart");
  }

  const paymentMethods = supportedPaymentMethods(cart.paymentMethodIds);
  if (paymentMethods.length === 0) {
    return (
      <section className="notice-page" aria-labelledby="no-payment-title">
        <h1 id="no-payment-title">Orders cannot be placed right now</h1>
        <p data-testid="no-payment-method">
          The shop has no payment method that this storefront supports. Your cart is kept: please
          try again later.
        </p>
        <Link className="button" href="/cart">
          Back to your cart
        </Link>
      </section>
    );
  }

  return (
    <>
      <h1>Checkout</h1>
      <CheckoutForm cart={cart} paymentMethods={paymentMethods} countries={listCountries()} />
    </>
  );
}

function CheckoutSkeleton() {
  return (
    <div aria-busy="true">
      <h1>Checkout</h1>
      <p className="muted">Loading your order…</p>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<CheckoutSkeleton />}>
      <CheckoutContent />
    </Suspense>
  );
}
