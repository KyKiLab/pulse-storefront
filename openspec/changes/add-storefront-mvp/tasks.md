# Tasks

## 1. Setup

- [x] 1.1 Create the Next.js 16 app with TypeScript strict mode, ESLint and the App Router, and verify `npm run lint`, `npm run typecheck` and `npm run build` pass on the empty app
- [x] 1.2 Add `/backend` with `.wp-env.json` (WordPress, WooCommerce) and verify `npm run backend:start` serves a working store
- [x] 1.3 Add the seed script for the demo coffee shop (simple products, one variable product, one out-of-stock product, categories, two shipping methods, bank transfer and cash on delivery) and verify `npm run backend:seed` is repeatable and the Store API lists the products
- [x] 1.4 Add Vitest and Playwright with one passing smoke test each and verify `npm test` and `npm run test:e2e` run

## 2. Store connection

- [x] 2.1 Validate the store URL setting at startup and verify with a unit test that a missing or invalid value fails with a message naming the setting
- [x] 2.2 Implement the server-side Store API client (typed responses, error mapping, timeout) and verify with unit tests against recorded responses, including a 500 and a timeout
- [x] 2.3 Implement price formatting from minor units and currency settings and verify with unit tests for USD, EUR with comma decimals and a zero-decimal currency
- [x] 2.4 Add the "temporarily unavailable" page with retry and verify with a Playwright test that stops the backend and opens the product list
- [x] 2.5 Write the README sections on requirements, configuration and running the backend, and verify the steps on a fresh clone

## 3. Catalogue

- [x] 3.1 Build the product list with 12 products per page and pagination, and verify the "First page" scenario in Playwright
- [x] 3.2 Add category filter, search and sorting driven by URL search params, and verify the filter, no-results and cheapest-first scenarios in Playwright
- [x] 3.3 Build the product page by slug with images, price, description and stock state, plus the 404 page, and verify both product-page scenarios in Playwright
- [x] 3.4 Add variation selection with per-variation price and stock, and verify the "Choose a size" scenario in Playwright
- [x] 3.5 Mark out-of-stock products as unavailable without an add-to-cart action and verify in Playwright
- [x] 3.6 Add page titles, descriptions and link-preview images, cache catalogue pages for 60 seconds, and verify the "Shared product link" scenario with a no-script request test

## 4. Cart

- [x] 4.1 Store the Cart-Token in an httpOnly cookie and send it on cart calls, and verify with a Playwright test that the cookie is not readable from page scripts and that requests go only to the app's origin
- [x] 4.2 Implement add to cart with header count and confirmation, and verify the "Add a simple product" scenario in Playwright
- [x] 4.3 Build the cart page with line items and store-calculated totals, and verify the "Two items" scenario in Playwright
- [x] 4.4 Implement quantity change and remove with optimistic UI reconciled with the store, and verify the quantity, remove-last-item and not-enough-stock scenarios in Playwright
- [x] 4.5 Verify cart persistence across a new browser context with the same cookies and cart privacy across two separate contexts in Playwright
- [x] 4.6 Document how the cart works (Cart-Token, server-side calls) in the README

## 5. Checkout

- [x] 5.1 Build the checkout form with client-side validation and the empty-cart redirect, and verify the empty-cart and invalid-email scenarios in Playwright
- [x] 5.2 Send address changes to the store, show shipping options and update totals, and verify the "Choose flat rate" scenario in Playwright
- [x] 5.3 Offer only allowlisted offline payment methods and verify the allowlist with unit tests and the "No supported method" scenario in Playwright
- [x] 5.4 Place the order, prevent double submits, empty the cart and show store errors with entered data kept, and verify the successful-order, double-submit and rejected-address scenarios in Playwright
- [x] 5.5 Build the order confirmation page that needs the order key and verify both confirmation scenarios in Playwright
- [x] 5.6 Document checkout scope and limits (guest only, offline payments) in the README

## 6. Integration and CI

- [x] 6.1 Add one full-journey Playwright test (browse, filter, choose variation, add to cart, check out, confirmation, order exists in WooCommerce) and verify it passes against a freshly seeded backend
- [x] 6.2 Add an automated accessibility check (axe) on the product list, product page, cart and checkout, and verify there are no critical or serious violations
- [ ] 6.3 Add a GitHub Actions workflow running ESLint, typecheck, Vitest, build and Playwright against wp-env, and verify it is green on a pull request
- [x] 6.4 Add LICENSE, a README intro and a "How this was built" section linking to the OpenSpec change, and verify all README links resolve and no image points to a missing file

## Workflow follow-up

- Deploy the app and point it at the public demo backend once its hosting is decided.
- Archive the change with `openspec archive add-storefront-mvp` after the pull request is merged.
