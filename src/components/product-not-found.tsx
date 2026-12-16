import Link from "next/link";

export function ProductNotFound() {
  return (
    <section className="notice-page" aria-labelledby="product-not-found-title">
      <h1 id="product-not-found-title">Product not found</h1>
      <p>This product does not exist or is no longer sold.</p>
      <Link className="button" href="/">
        View all products
      </Link>
    </section>
  );
}
