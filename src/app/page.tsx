import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CatalogToolbar } from "@/components/catalog-toolbar";
import { Pagination } from "@/components/pagination";
import { ProductCard } from "@/components/product-card";
import { StoreUnavailable } from "@/components/store-unavailable";
import { getCategories, getProducts, loadCatalog } from "@/lib/catalog";
import { parseCatalogQuery } from "@/lib/catalog-url";
import { requestOrigin } from "@/lib/request-origin";

const DESCRIPTION =
  "Browse the shop: coffee, tea, brewing equipment and more. Filter by category, search and sort.";

export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const query = parseCatalogQuery(await searchParams);
  const categories = await loadCatalog(getCategories);
  const category = categories.ok
    ? categories.data.find((candidate) => candidate.slug === query.category)
    : undefined;

  const title = query.search
    ? `Search results for “${query.search}”`
    : category
      ? category.name
      : "All products";
  const image = `${await requestOrigin()}/og-image`;

  return {
    // The title template of the root layout does not apply to the root page itself.
    title: { absolute: `${title} – Pulse Storefront` },
    description: DESCRIPTION,
    openGraph: {
      title,
      description: DESCRIPTION,
      type: "website",
      images: [{ url: image, width: 1200, height: 630, alt: "Pulse Storefront" }],
    },
    twitter: { card: "summary_large_image", images: [image] },
  };
}

async function Catalog({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const query = parseCatalogQuery(await searchParams);

  const categories = await loadCatalog(getCategories);
  if (!categories.ok) {
    return <StoreUnavailable />;
  }
  const category = categories.data.find((candidate) => candidate.slug === query.category);

  // A category that does not exist has no products; the store is not asked.
  const list =
    query.category && !category
      ? ({ ok: true, data: { products: [], total: 0, totalPages: 0 } } as const)
      : await loadCatalog(() =>
          getProducts({
            page: query.page,
            categoryId: category?.id,
            search: query.search || undefined,
            sort: query.sort,
          }),
        );
  if (!list.ok) {
    return <StoreUnavailable />;
  }
  const { products, total, totalPages } = list.data;

  const heading = query.search
    ? `Search results for “${query.search}”`
    : (category?.name ?? "All products");

  return (
    <>
      <h1>{heading}</h1>
      <CatalogToolbar query={query} categories={categories.data} />

      {products.length === 0 ? (
        <div className="empty-state" role="status">
          <p>No products were found.</p>
          <Link className="button" href="/">
            View all products
          </Link>
        </div>
      ) : (
        <>
          <p className="result-count" role="status">
            {total} {total === 1 ? "product" : "products"}
            {totalPages > 1 && `, page ${query.page} of ${totalPages}`}
          </p>
          <ul className="product-grid">
            {products.map((product, index) => (
              <ProductCard key={product.id} product={product} eager={index < 4} />
            ))}
          </ul>
          <Pagination query={query} totalPages={totalPages} />
        </>
      )}
    </>
  );
}

function CatalogSkeleton() {
  return (
    <div aria-busy="true">
      <h1>Products</h1>
      <p className="muted">Loading products…</p>
    </div>
  );
}

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <Catalog searchParams={searchParams} />
    </Suspense>
  );
}
