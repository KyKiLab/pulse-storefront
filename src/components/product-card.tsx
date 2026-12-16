import Link from "next/link";

import { StoreImage } from "@/components/store-image";
import type { ProductSummary } from "@/lib/catalog-model";

export function ProductCard({ product, eager }: { product: ProductSummary; eager: boolean }) {
  return (
    <li className="product-card" data-testid="product-card">
      <Link className="product-card-link" href={`/product/${product.slug}`} prefetch={true}>
        <StoreImage
          image={product.image}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px"
          eager={eager}
        />
        <h2 className="product-card-name">{product.name}</h2>
      </Link>
      <p className="price" data-testid="product-card-price">
        {product.price}
      </p>
      {!product.inStock && <p className="badge badge-muted">Out of stock</p>}
    </li>
  );
}
