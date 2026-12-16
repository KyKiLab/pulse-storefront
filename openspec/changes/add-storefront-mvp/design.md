# Design

## Context

See proposal.md for motivation. New repository. The WooCommerce Store API is public and unauthenticated; it identifies a cart either by session cookie plus nonce or by a `Cart-Token` header, and with a Cart-Token no nonce is needed. Next.js 16 is the current major version; its caching APIs changed between 15 and 16, so the installed version's docs are the reference.

## Goals / Non-Goals

**Goals:**
- A storefront that works against any WooCommerce 10.9+ store with only its URL.
- No cross-origin setup on WordPress and no token in page scripts.
- Every shopper journey covered by an end-to-end test against a real WooCommerce.

**Non-Goals:**
- A design system or theme engine; the UI is one clean, accessible theme.
- Supporting WPGraphQL or the authenticated WooCommerce REST API.

## Decisions

**1. Store API only, called from the server.**
One typed server-side client module wraps `/wp-json/wc/store/v1/`. Pages and server actions call it; the browser calls only the Next.js app. This removes CORS setup and keeps the cart token out of scripts. Alternative: call the Store API from the browser (possible since the Cart-Token header is exposed to CORS); rejected because it needs CORS changes on every store and exposes the token to scripts.

**2. Cart-Token in an httpOnly cookie.**
The first cart request returns a `Cart-Token` response header; the server stores it in an httpOnly, SameSite=Lax cookie and sends it back as a header on later cart and checkout calls. Alternative: forward WooCommerce session cookies and nonces; rejected as more moving parts for the same result.

**3. Server Components for the catalogue, server actions for cart and checkout.**
Catalogue pages render on the server and are cached with a short time-based revalidation (60 seconds), so they are fast and indexable. Cart and checkout are always dynamic and never cached. Filters, search, sort and page live in URL search params.

**4. Totals and validation come from the store.**
The app formats what the store returns (amounts in minor units plus currency settings) and never recalculates. Client-side form validation is a convenience; the store's response is the authority and its messages are shown.

**5. Offline payment methods by allowlist.**
The checkout offers the intersection of the store's enabled methods and `bacs`, `cod`, `cheque`. Card gateways need gateway-specific payment data and client SDKs; out of scope.

**6. Order confirmation reads the order with its key.**
After checkout the server redirects to `/order/<id>?key=<order_key>` and loads the order through the Store API order endpoint, which requires the key (and the billing email for guest orders; confirm the exact parameters in the Store API docs for the installed WooCommerce). Without a valid key nothing is shown.

**7. Backend for development and CI lives in `/backend`.**
wp-env with WooCommerce and a seed script that creates the demo coffee shop: simple products, one variable product, one out-of-stock product, categories, flat rate and local pickup, bank transfer and cash on delivery. Playwright runs against it. Unit tests (Vitest) cover price formatting, the Store API client's error mapping and the payment allowlist with recorded responses.

## Risks / Trade-offs

- [Every cart action costs one server round trip] → use optimistic UI for quantity changes and reconcile with the store's answer.
- [Catalogue cache can show a product as in stock for up to 60 seconds after it sells out] → the store rejects the add-to-cart and the shopper sees the store's reason (cart spec, "Store rules win").
- [Store API rate limiting, when enabled on a store, sees all shoppers as the Next.js server's IP] → forward the shopper's IP in the standard proxy headers and document the WooCommerce setting in the README.
- [Next.js minor releases change caching behaviour] → pin the Next.js version, keep caching in one place, and cover "new product appears within the revalidation window" with a test.

## Open Questions

- Where the public demo backend is hosted (a subdomain of the author's site or a managed WordPress host). It does not change specs or tasks: the app only needs the store URL.
