import Link from "next/link";

export function EmptyCart() {
  return (
    <div className="empty-state" data-testid="empty-cart">
      <p>Your cart is empty.</p>
      <Link className="button" href="/">
        Browse products
      </Link>
    </div>
  );
}
