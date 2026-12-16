import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AddToCart } from "@/components/add-to-cart";
import { StoreImage } from "@/components/store-image";
import { StoreUnavailable } from "@/components/store-unavailable";
import { getProductBySlug, loadCatalog } from "@/lib/catalog";
import { requestOrigin } from "@/lib/request-origin";

type Props = PageProps<"/product/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await loadCatalog(() => getProductBySlug(slug));
  if (!result.ok || !result.data) {
    return { title: result.ok ? "Product not found" : "Temporarily unavailable" };
  }

  const product = result.data;
  const description = `${product.price}. ${product.summary}`.slice(0, 300);
  const picture = product.images[0];
  // Link previews need an absolute address; store images are served from /store-media.
  const image = picture
    ? picture.src.startsWith("/")
      ? `${await requestOrigin()}${picture.src}`
      : picture.src
    : undefined;

  return {
    title: product.name,
    description,
    openGraph: {
      title: product.name,
      description,
      type: "website",
      images: image ? [{ url: image, alt: picture.alt }] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      images: image ? [image] : undefined,
    },
  };
}

async function Product({ params }: Pick<Props, "params">) {
  const { slug } = await params;
  const result = await loadCatalog(() => getProductBySlug(slug));
  if (!result.ok) {
    return <StoreUnavailable />;
  }
  const product = result.data;
  if (!product) {
    notFound();
  }

  const [mainImage, ...moreImages] = product.images;

  return (
    <article className="product">
      <div className="product-gallery">
        <StoreImage
          className="product-image"
          image={mainImage ?? null}
          sizes="(max-width: 768px) 100vw, 520px"
          eager
        />
        {moreImages.length > 0 && (
          <ul className="product-thumbnails">
            {moreImages.map((image) => (
              <li key={image.src}>
                <StoreImage image={image} sizes="120px" />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="product-details">
        <p className="breadcrumb">
          <Link href="/">All products</Link>
        </p>
        <h1>{product.name}</h1>

        <AddToCart
          product={{
            id: product.id,
            kind: product.kind,
            price: product.price,
            inStock: product.inStock,
            purchasable: product.purchasable,
            stockText: product.stockText,
            maxQuantity: product.maxQuantity,
            attributes: product.attributes,
            variations: product.variations,
          }}
        />

        {product.descriptionHtml && (
          <section aria-labelledby="description-title">
            <h2 id="description-title">Description</h2>
            {/* Sanitised in src/lib/catalog-model.ts: only plain formatting tags remain. */}
            <div
              className="product-description"
              dangerouslySetInnerHTML={{ __html: product.descriptionHtml }}
            />
          </section>
        )}
      </div>
    </article>
  );
}

function ProductSkeleton() {
  return (
    <div aria-busy="true">
      <p className="muted">Loading product…</p>
    </div>
  );
}

export default function ProductPage({ params }: Props) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <Product params={params} />
    </Suspense>
  );
}
