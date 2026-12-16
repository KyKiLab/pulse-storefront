# Proposal

## Why

A code review of the first version (`add-storefront-mvp`) found two places where the storefront trusts request headers that a visitor can set. The shopper's IP address, passed on to the store for Store API rate limiting, is taken from `X-Forwarded-For`, so a visitor can send a different address with every request and get round the limit. The site address used in link previews is built from the `Host` header, so a forged header can put someone else's address into a page.

## What Changes

- **Trusted client IP header.** A new optional setting names the one request header that the hosting platform sets with the shopper's IP address. The storefront passes an address on to the store only from that header.
- **BREAKING**: without the setting, no shopper address is passed on. Today the first `X-Forwarded-For` entry is passed on by default. Only stores that have switched on Store API rate limiting with proxy support notice the difference: until the setting is added, they count all shoppers as one visitor.
- **Site address setting.** A new optional setting holds the public address of the storefront. When set, link-preview addresses use it and ignore request headers. It is checked at startup like the store URL. When not set, the address still comes from the request, so local development needs no extra setup.
- **README.** The configuration section describes both settings, with the header to name on common hosting platforms, and says that the site address should be set in production.

Out of scope:

- A state or county field at checkout. The limit is already described in the README and does not affect the demo shop.
- Changing how the storefront checks that a product exists before rendering its page. Whether the in-memory cache of that check costs an extra Store API request per product view on serverless hosting can only be measured on a real deployment; it is listed as a follow-up.
- Deriving the cart cookie's `Secure` flag from the site address.
- Rate limiting in the storefront itself.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `storefront/store-connection`: adds requirements for where the shopper's IP address may come from and for a configured site address. No existing requirement changes. The capability is introduced by `add-storefront-mvp`, which must be archived before this change is.

## Impact

- Code: the settings module and startup check, the function that reads the shopper's IP address for cart and checkout calls, the function that works out the site address for page metadata.
- Configuration: two new optional environment variables. The store URL stays the only required one.
- Tests: unit tests for both settings and for header handling; one end-to-end check that a forged host header does not reach a link preview.
- Docs: README configuration and rate limiting sections.
- No change to WooCommerce, to the Store API calls made, or to dependencies.
