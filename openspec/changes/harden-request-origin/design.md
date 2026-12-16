# Design

## Context

See proposal.md for motivation. Two functions read request headers today:

- The cart module reads the shopper's IP address from the first `X-Forwarded-For` entry, then `X-Real-IP`, and the Store API client sends it to the store as `X-Forwarded-For`. WooCommerce uses that header for Store API rate limiting only when the store has switched on rate limiting and its proxy support; both are off by default.
- The request-origin module builds the site address from `X-Forwarded-Host` or `Host` and `X-Forwarded-Proto`. The product list and product pages use it for the link-preview image address.

Which headers can be trusted depends on the hosting. A platform that overwrites `X-Forwarded-For` makes it safe; a reverse proxy that appends to it leaves the first entry under the visitor's control; a server reached directly has no trustworthy header at all. The application cannot tell these cases apart, so the operator has to say.

Settings are read in one module and checked once at startup; a bad value stops the process with a message that names the setting.

## Goals / Non-Goals

**Goals:**
- A visitor cannot choose the IP address the store sees for them.
- A visitor cannot put another site's address into a page when the site address is configured.
- Local development and the end-to-end tests keep working with only the store URL.

**Non-Goals:**
- Detecting the hosting platform automatically.
- Supporting a chain of proxies by counting entries in a forwarding header.
- Making the site address required.

## Decisions

**1. The operator names one trusted header: `TRUSTED_CLIENT_IP_HEADER`.**
The value is a header name such as `x-real-ip`. Only that header is read. Alternatives: keep reading `X-Forwarded-For` and describe the risk in the README (rejected: the default stays unsafe behind the most common self-hosted setup, a proxy that appends to the header); take the last entry of `X-Forwarded-For` (rejected: right only for exactly one proxy); detect the platform from its own environment variables (rejected: guesswork that fails silently on the next platform).

**2. Without the setting nothing is passed on.**
The store then sees the storefront server's address. With rate limiting on, all shoppers share one limit, which is visible and easy to diagnose; the opposite failure, a limit that anyone can step around, is silent. Rate limiting is off by default in WooCommerce, so most stores see no difference. Alternative: keep today's default and make the setting an override (rejected: unsafe unless configured).

**3. The header must hold exactly one valid IP address.**
The value is checked with the platform's IP parser for IPv4 and IPv6. A list, an empty value or anything else means no address is passed on. This also keeps an operator who names `X-Forwarded-For` behind an appending proxy from trusting a visitor-supplied entry.

**4. An optional `SITE_URL` setting wins over request headers.**
One function returns the site address: the setting when present, otherwise the address worked out from the request as today. Both pages keep calling that one function. The value must be an `http` or `https` origin without a path, user name or password; a trailing slash is accepted and removed. Alternative: make the setting required (rejected: adds a second required setting to the quick start, the tests and CI for no gain on localhost). Before touching the metadata code, read the metadata docs of the installed Next.js version; if a metadata base address is the documented way to do this, it may replace the hand-built addresses as long as the spec scenarios hold.

**5. Both settings join the startup check.**
The settings module gains one parser per setting with the same error type as the store URL, and startup validates all three. An unset optional setting is valid.

**6. Tests.**
Unit tests cover both parsers and the two header-reading functions, including every scenario in the spec delta. The end-to-end server is started with `SITE_URL` set to its own address, and one Playwright request test fetches a product page with a forged `X-Forwarded-Host` header. The IP path is covered by unit tests only: observing what the store receives would need rate limiting switched on in the shared demo backend, which would make the rest of the suite flaky.

## Risks / Trade-offs

- [The operator names a header that the platform does not overwrite] → the README lists the header for each common platform, each checked against that platform's documentation, and says what makes a header trustworthy.
- [A deployment that relied on the old default loses per-shopper rate limiting after the upgrade] → marked as breaking in the proposal and called out in the README's rate limiting section. No deployment exists yet.
- [Without `SITE_URL` the site address still comes from request headers] → the README says to set it in production.
- [Two more settings weaken "one setting" as a selling point] → both are optional and the store URL stays the only required one; the README says so first.

## Migration Plan

No data changes. Deployments that use Store API rate limiting add `TRUSTED_CLIENT_IP_HEADER`; production deployments add `SITE_URL`. Removing both settings returns to request-derived site addresses and no forwarded IP.
