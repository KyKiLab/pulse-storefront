import Link from "next/link";
import { Suspense } from "react";
import { unstable_rethrow } from "next/navigation";

import { readCart } from "@/lib/cart";

function CartLink({ count }: { count: number | null }) {
  // Read out as "Cart 1 item": the name contains exactly what is visible, plus the unit.
  return (
    <Link className="cart-link" href="/cart">
      Cart
      {count !== null && (
        <>
          {" "}
          <span className="cart-count" data-testid="cart-count">
            {count}
          </span>
          <span className="visually-hidden"> {count === 1 ? "item" : "items"}</span>
        </>
      )}
    </Link>
  );
}

/** Reads the shopper's cart, so it renders for each request and streams into the header. */
async function CartStatus() {
  let count: number | null = null;
  try {
    count = (await readCart())?.itemCount ?? 0;
  } catch (error) {
    unstable_rethrow(error);
    // The store is down. The page itself says so; the header just shows no number.
  }
  return <CartLink count={count} />;
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="site-name" href="/">
          Pulse Storefront
        </Link>
        <nav aria-label="Main">
          <Link href="/">Products</Link>
          <Suspense fallback={<CartLink count={null} />}>
            <CartStatus />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
