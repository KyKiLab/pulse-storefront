# Pulse Storefront

[![CI](https://github.com/KyKiLab/pulse-storefront/actions/workflows/ci.yml/badge.svg)](https://github.com/KyKiLab/pulse-storefront/actions/workflows/ci.yml)

A headless storefront for WooCommerce, built with Next.js 16 on the public
[WooCommerce Store API](https://developer.woocommerce.com/docs/apis/store-api/) alone.

Shoppers browse products, fill a cart and place a guest order. WooCommerce keeps
doing what it is good at: products, stock, shipping, totals and orders. The
storefront needs one setting, the address of the store. It holds no API keys,
no application passwords and no other store credential.

- **Catalogue**: product list with category filter, search, sorting and pagination; product pages with variations and stock state.
- **Cart**: add, change quantity, remove; the cart survives reloads and return visits.
- **Checkout**: guest checkout with address, shipping option and an offline payment method, ending on an order confirmation page.
- **Tested end to end** against a real WooCommerce that runs in Docker, locally and in CI.

Not included: customer accounts, card payments, coupons, reviews, multi-currency
and translations. See [Checkout scope and limits](#checkout-scope-and-limits).

## Contents

- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [The demo backend](#the-demo-backend)
- [How it works](#how-it-works)
- [The cart](#the-cart)
- [Checkout scope and limits](#checkout-scope-and-limits)
- [Tests and checks](#tests-and-checks)
- [Project layout](#project-layout)
- [How this was built](#how-this-was-built)
- [License](#license)

## Requirements

| What | Version | Needed for |
| --- | --- | --- |
| Node.js | 22 or newer | everything |
| npm | 10 or newer | everything |
| Docker | a running Docker engine | the demo backend and the end-to-end tests |
| WooCommerce | 10.9 or newer | only when you connect your own store |

Your own store needs nothing installed and no settings changed. Its Store API
must be reachable from the server that runs the storefront. The browser never
calls WordPress, so no CORS setup is needed.

## Quick start

```bash
git clone https://github.com/KyKiLab/pulse-storefront.git
cd pulse-storefront
npm ci

# 1. Start WordPress with WooCommerce in Docker (http://localhost:8890).
#    The first start downloads WordPress and WooCommerce and takes a few minutes.
npm run backend:start

# 2. Fill it with the demo coffee shop: 30 products, shipping, payment methods.
npm run backend:seed

# 3. Start the storefront (http://localhost:3000).
WOOCOMMERCE_STORE_URL=http://localhost:8890 npm run dev
```

Open <http://localhost:3000>. To run the production build instead:

```bash
WOOCOMMERCE_STORE_URL=http://localhost:8890 npm run build
WOOCOMMERCE_STORE_URL=http://localhost:8890 npm run start
```

## Configuration

The storefront needs one setting. Two more are optional and matter in production.

| Setting | Required | Example | Meaning |
| --- | --- | --- | --- |
| `WOOCOMMERCE_STORE_URL` | yes | `http://localhost:8890` or `https://shop.example.com` | The address of the WordPress site that runs WooCommerce, without `/wp-json`. |
| `SITE_URL` | no, but set it in production | `https://storefront.example.com` | The public address of the storefront itself, without a path. Used for the absolute addresses in link previews. |
| `TRUSTED_CLIENT_IP_HEADER` | no | `x-real-ip` | The request header your hosting sets with the visitor's IP address. Only needed when the store limits Store API requests. See [Store API rate limiting](#store-api-rate-limiting). |

Set them as environment variables, as in the commands above, or put them in a
file named `.env.local` in the project root, which Next.js reads on start and
git ignores:

```
WOOCOMMERCE_STORE_URL=http://localhost:8890
```

In production, with all three:

```bash
WOOCOMMERCE_STORE_URL=https://shop.example.com \
SITE_URL=https://storefront.example.com \
TRUSTED_CLIENT_IP_HEADER=x-real-ip \
npm run start
```

The server reads the settings when it starts. If the store URL is missing, or
any setting has an unusable value, the server stops with a message that names
the setting. No setting is ever sent to the browser.

**Set `SITE_URL` in production.** Link previews need the full address of their
image. Without the setting the storefront works that address out from the
request's `Host` and `X-Forwarded-Host` headers, which a visitor can set to
anything unless your hosting overwrites them. With the setting, those headers
are ignored. On localhost you can leave it out.

### Store API rate limiting

WooCommerce can limit how often one visitor calls the Store API. It is off by
default. If you switch it on, also switch on its proxy support in the store:

```php
add_filter( 'woocommerce_store_api_rate_limit_options', function ( $options ) {
	$options['enabled']       = true;
	$options['proxy_support'] = true; // Count the shopper's address, not the storefront's.
	return $options;
} );
```

All Store API calls come from the storefront's server, so the store only sees
shoppers as separate visitors when the storefront passes each shopper's IP
address on. It does that only when you name the header to read the address
from in `TRUSTED_CLIENT_IP_HEADER`.

**Without `TRUSTED_CLIENT_IP_HEADER` no address is passed on**, and a store with
rate limiting counts all shoppers as one visitor. This is on purpose. A visitor
can send any request header, including `X-Forwarded-For`, so reading the address
from a header that your hosting does not set itself would let anyone step
around the limit by sending a new address with every request.

A header is safe to name when both are true:

- your hosting platform or reverse proxy sets it on every request and overwrites whatever the visitor sent;
- visitors cannot reach the storefront except through that platform or proxy.

The header must hold exactly one IP address. If it is missing or holds a list,
no address is passed on.

| Hosting | Header to name | Notes |
| --- | --- | --- |
| Vercel | `x-real-ip` | Vercel sets it to the visitor's address and does not forward addresses supplied from outside. See [Vercel request headers](https://vercel.com/docs/headers/request-headers). |
| Cloudflare in front of your server | `cf-connecting-ip` | Holds one address. Do not name `x-forwarded-for`: Cloudflare appends to the value the visitor sent. Make sure your server accepts connections only from Cloudflare, for example with [Authenticated Origin Pulls](https://developers.cloudflare.com/ssl/origin-configuration/authenticated-origin-pull/). See [Cloudflare HTTP headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/). |
| nginx in front of `npm run start` | `x-real-ip` | Add `proxy_set_header X-Real-IP $remote_addr;` to the nginx configuration. Do not use [`$proxy_add_x_forwarded_for`](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#var_proxy_add_x_forwarded_for): it appends to the value the visitor sent. |
| The server is reached directly | leave it unset | No header can be trusted. |

## The demo backend

[`backend/`](backend/) holds a local WooCommerce for development and CI. It runs
on [wp-env](https://developer.wordpress.org/block-editor/reference-guides/packages/packages-env/),
which starts WordPress in Docker.

| Command | What it does |
| --- | --- |
| `npm run backend:start` | Starts WordPress with the latest stable WooCommerce on <http://localhost:8890>. |
| `npm run backend:seed` | Puts the demo shop into a known state. Safe to repeat. |
| `npm run backend:stop` | Stops the containers and keeps the data. |
| `npm run backend:destroy` | Asks for confirmation, then removes the containers, the data and the Docker images this environment used. |

The port is set in [`backend/.wp-env.json`](backend/.wp-env.json). If you change
it, change `WOOCOMMERCE_STORE_URL` to match. The WordPress admin is at
<http://localhost:8890/wp-admin> with the wp-env default login `admin` /
`password`.

The seed script, [`backend/seed/seed.php`](backend/seed/seed.php), creates the
shop "Pulse Coffee":

- 30 products in four categories (Coffee, Tea, Equipment, Merch), each with a generated image;
- one variable product (Pulse hoodie, sizes Medium and Large), one out-of-stock product (Paper filters) and one with only two left (Kenya AA 250g);
- prices in US dollars, taxes off;
- two shipping options everywhere: Flat rate ($5.00) and Local pickup (free);
- two payment methods: bank transfer and cash on delivery.

Running the seed again deletes all orders and the seeded products and creates
them again, so it is only meant for this demo site.

## How it works

```
Browser ── pages, server actions ──▶ Next.js server ── Store API ──▶ WooCommerce
          (same origin only)                         /wp-json/wc/store/v1/
```

- **One server-side client.** [`src/lib/store-api/`](src/lib/store-api/) is the only code that calls WooCommerce. It has typed responses, an 8-second timeout and maps failures to three kinds: unavailable, rejected and not found.
- **The store is the authority.** Prices, shipping costs and totals are shown as the store returns them (amounts in minor units plus the currency settings). The storefront formats them and never calculates. When the store rejects something, its message is shown.
- **Catalogue pages are cached for 60 seconds.** Product lists and product pages render on the server with titles, descriptions and link-preview images. A change in WooCommerce shows up within about a minute. All caching lives in [`src/lib/catalog.ts`](src/lib/catalog.ts). Cart, checkout and order pages are never cached.
- **Filters live in the address.** Category, search, sorting and page are URL parameters (`?category=coffee&q=dark&sort=price-asc&page=2`), so a filtered list can be shared.
- **Images go through the storefront** at `/store-media/…`, so pages load everything from one origin.
- **When the store is down** the shopper sees "The shop is temporarily unavailable" with a "Try again" action, never a raw error or an empty catalogue.
- **Unknown products answer with HTTP 404.** [`src/proxy.ts`](src/proxy.ts) asks the store whether the product exists before the page starts to render.

## The cart

The Store API identifies a cart by a **Cart-Token**, a signed token that
WooCommerce issues with the first cart request and accepts for 48 hours.

1. The first time a shopper adds a product, the server asks the store for a cart and receives a Cart-Token.
2. The server keeps the token in a cookie named `pulse_cart_token`. The cookie is `HttpOnly` (page scripts cannot read it), `SameSite=Lax`, `Secure` on HTTPS, and expires when the token does.
3. Every later cart call runs on the server, in a server action or while the page renders. The server reads the cookie and sends the token to the store in the `Cart-Token` header.
4. The browser only ever talks to the storefront. It never sees the store's address or the token's content.

What follows from this:

- The cart survives reloads and return visits for as long as the token is valid. After that the shopper starts with an empty cart.
- Each browser has its own cart. Nothing is shared between shoppers.
- A shopper who has never added anything has no cookie, and no cart request is made for them.
- Quantity changes show at once and are then replaced by the store's answer. If the store refuses a change, for example because there is not enough stock, the cart goes back to the store's state and shows the store's reason.
- The catalogue cache can show a product as in stock for up to a minute after it sells out. The store then refuses the add-to-cart and the shopper sees why.

## Checkout scope and limits

What the checkout does:

- **Guest checkout only.** The shopper enters an email address, name, street address, town, postcode and country. There are no accounts, no login and no order history.
- **Shipping options from the store.** After the address is entered, the store's shipping options for it are offered and the total updates with the chosen one.
- **Offline payment methods only.** The checkout offers the store's enabled methods that are also on the storefront's allowlist: bank transfer (`bacs`), cash on delivery (`cod`) and cheque (`cheque`). See [`src/lib/payment-methods.ts`](src/lib/payment-methods.ts). No payment is taken online and no card data ever passes through the storefront.
- **One order per submit.** Activating "Place order" twice creates one order. After the order the cart is empty.
- **Order confirmation** at `/order/<id>?key=<order key>` with the order number, total, items and how to pay.

Limits to know before you use it for a real shop:

- **No card or wallet payments.** Gateways such as Stripe or PayPal need their own scripts and payment data from the browser. They are ignored even when the store has them enabled. If the store has none of the three offline methods enabled, the checkout says that orders cannot be placed and shows no order form.
- **One address.** The same address is used for billing and delivery.
- **No state or county field.** For countries where WooCommerce requires a state, such as the United States, the store rejects the address and the shopper sees the store's message. The demo shop is based in the United Kingdom, where no state is needed.
- **Any country can be chosen.** The Store API does not list the countries a store sells to, so the store decides when the address is sent and its reason is shown.
- **Payment instructions are the storefront's own text.** The Store API does not expose a gateway's instructions or bank details. The confirmation page explains the chosen method in general words; the bank details reach the customer in WooCommerce's order email.
- **The confirmation page is private to the shopper's browser.** The Store API shows a guest order only with the order key and the billing email. The key is in the address; the email is kept for seven days in an `HttpOnly` cookie in the browser that placed the order. Anyone else who opens the address, or the shopper on another device, sees "This order cannot be shown".
- **No coupons, order notes, reviews or wishlists.**
- **One currency and English only.** Prices follow the store's currency settings.

## Tests and checks

| Command | What it checks |
| --- | --- |
| `npm run lint` | ESLint. |
| `npm run typecheck` | TypeScript in strict mode. |
| `npm test` | Unit tests (Vitest): price formatting, the Store API client against recorded responses, the payment allowlist, form validation. No backend needed. |
| `npm run build` | The production build. |
| `npm run test:e2e` | End-to-end tests (Playwright) against the demo backend. |

Before the first end-to-end run, install the browser and start the backend:

```bash
npx playwright install chromium
npm run backend:start
npm run test:e2e
```

Things to know about the end-to-end run:

- It seeds the backend first, so it **deletes all orders** in the demo shop.
- It builds the storefront and serves it on port 3100, so it does not clash with `npm run dev`.
- One test stops the WordPress container for a moment to check the "temporarily unavailable" page, and starts it again.
- One test waits for the 60-second catalogue cache, so the run takes a few minutes.
- [axe](https://github.com/dequelabs/axe-core) checks the product list, product page, cart, checkout and confirmation for critical and serious accessibility problems.

The same checks run on every pull request in GitHub Actions:
[`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Project layout

```
backend/                 Demo WooCommerce: wp-env configuration and seed script
src/app/                 Pages, server actions and route handlers
src/components/          UI components
src/lib/                 Store API client, catalogue, cart, checkout and formatting logic
src/proxy.ts             404 for unknown products, redirect from checkout without a cart
tests/unit/              Vitest unit tests
tests/fixtures/          Store API responses recorded from the demo backend
tests/e2e/               Playwright tests
openspec/                The specification this project was built from
.github/workflows/       Continuous integration
```

## How this was built

Pulse Storefront was built spec-first with [OpenSpec](https://github.com/Fission-AI/OpenSpec).
Every change starts as a proposal, specs, a design and a task list, and those are
reviewed before any code is written. Every scenario in the specs has a test with the same name.

- The current specs are in [openspec/specs/storefront/](openspec/specs/storefront/):
  [store connection](openspec/specs/storefront/store-connection/spec.md),
  [catalogue](openspec/specs/storefront/catalog/spec.md),
  [cart](openspec/specs/storefront/cart/spec.md) and
  [checkout](openspec/specs/storefront/checkout/spec.md).
- The first change is archived, with its proposal, design and tasks, in
  [openspec/changes/archive/2026-12-16-add-storefront-mvp/](openspec/changes/archive/2026-12-16-add-storefront-mvp/).
  Its code landed in [pull request #1](https://github.com/KyKiLab/pulse-storefront/pull/1).
- The second change followed a code review: the storefront stopped trusting request headers
  for the shopper's IP address and for its own public address. It is archived in
  [openspec/changes/archive/2026-12-16-harden-request-origin/](openspec/changes/archive/2026-12-16-harden-request-origin/),
  and its code landed in [pull request #2](https://github.com/KyKiLab/pulse-storefront/pull/2).
- The code was written with AI coding agents (Claude) and reviewed by the author.
- Every pull request runs ESLint, the TypeScript check, the Vitest unit tests, a production
  build and the Playwright end-to-end tests against a real WooCommerce in GitHub Actions.

Built by [Kate Kulikova](https://katekulikova.dev).

## License

[MIT](LICENSE)
