import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { CartView } from "@/components/cart-view";
import { EmptyCart } from "@/components/empty-cart";
import { StoreUnavailable } from "@/components/store-unavailable";
import { readCart } from "@/lib/cart";
import type { CartView as Cart } from "@/lib/cart-model";

export const metadata: Metadata = {
  title: "Cart",
  robots: { index: false },
};

/** Never cached: it reads the shopper's cart from the store for every request. */
async function CartContent() {
  let cart: Cart | null;
  try {
    cart = await readCart();
  } catch (error) {
    unstable_rethrow(error);
    return <StoreUnavailable />;
  }

  return (
    <>
      <h1>Your cart</h1>
      {!cart || cart.lines.length === 0 ? <EmptyCart /> : <CartView cart={cart} />}
    </>
  );
}

function CartSkeleton() {
  return (
    <div aria-busy="true">
      <h1>Your cart</h1>
      <p className="muted">Loading your cart…</p>
    </div>
  );
}

export default function CartPage() {
  return (
    <Suspense fallback={<CartSkeleton />}>
      <CartContent />
    </Suspense>
  );
}
