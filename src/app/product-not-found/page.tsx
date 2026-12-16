import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Product not found" };

/**
 * The page behind every address of a product that does not exist.
 *
 * Product pages stream, and a streamed response has already answered "200 OK"
 * by the time the page knows the product is missing. So src/proxy.ts checks the
 * slug before rendering starts and sends unknown products here. This page is
 * prerendered as "not found", which gives it a real HTTP 404 status.
 */
export default function ProductNotFoundPage() {
  notFound();
}
