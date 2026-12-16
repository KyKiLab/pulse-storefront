# Proposal

## Why

Store owners who outgrow a WooCommerce theme want a fast, custom front end without giving up WooCommerce for orders, stock and payments. A small, well-tested reference storefront shows how to do that on the public Store API alone, with no store credentials in the front end.

## What Changes

- New Next.js application **Pulse Storefront** that sells the products of an existing WooCommerce store.
- Catalogue: product list with category filter, search, sorting and pagination; product page with variation selection and stock state.
- Cart: add, change quantity and remove items; the cart survives reloads and return visits.
- Checkout: guest checkout with address, shipping option and an offline payment method, ending on an order confirmation page.
- Store connection: one configured store URL, server-side Store API calls only, clear behaviour when the store is unreachable.
- Local and CI backend in `/backend`: wp-env with WooCommerce and a seed script.

Out of scope for this change:

- Customer accounts, login, order history.
- Card payments and any gateway that needs payment data from the browser.
- Coupons, reviews, wishlists, related products.
- Multi-currency and translations of the storefront UI.
- AI product search (a later change).
- Hosting the public demo backend (decided outside this change).

## Capabilities

### New Capabilities

- `storefront/store-connection`: how the storefront reaches the WooCommerce store, what it never sends to the browser, and how it behaves when the store fails.
- `storefront/catalog`: browsing, filtering, searching and viewing products.
- `storefront/cart`: building and keeping a cart.
- `storefront/checkout`: turning a cart into a WooCommerce order as a guest.

### Modified Capabilities

None.

## Impact

- New repository; no changes to WooCommerce or WordPress.
- The store needs WooCommerce 10.9+ with the Store API reachable from the Next.js server, at least one shipping method and at least one offline payment method enabled.
- Tooling: Node.js 22, Next.js 16, TypeScript, ESLint, Vitest, Playwright, wp-env (Docker), GitHub Actions.
