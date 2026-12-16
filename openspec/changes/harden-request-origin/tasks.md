# Tasks

## 1. Trusted client IP header

- [x] 1.1 Add the optional `TRUSTED_CLIENT_IP_HEADER` setting to the settings module and the startup check, and verify with unit tests that an unset value is accepted, a valid header name is accepted in any letter case, and an invalid name stops startup with a message naming the setting
- [x] 1.2 Read the shopper's IP address only from the named header and only when it holds exactly one valid IPv4 or IPv6 address, and verify with unit tests for the four scenarios of the requirement (configured, forged `X-Forwarded-For`, not configured, more than one address)
- [x] 1.3 Verify with a unit test of the Store API client that no forwarding header is sent to the store when there is no shopper address, and that `npm run test:e2e` still passes with the setting unset
- [x] 1.4 Rewrite the README's "Store API rate limiting" section: the setting, what makes a header trustworthy, the header to name on Vercel, Cloudflare and behind nginx (each checked against the platform's documentation), and the changed default; verify every link in the section resolves

## 2. Site address

- [x] 2.1 Add the optional `SITE_URL` setting to the settings module and the startup check, and verify with unit tests that an unset value and a trailing slash are accepted and that a value without a protocol, with a path or with a user name stops startup with a message naming the setting
- [x] 2.2 Read the metadata docs of the installed Next.js version, then make the site address come from `SITE_URL` when set and from the request otherwise, and verify both branches with unit tests
- [x] 2.3 Start the end-to-end server with `SITE_URL` and add a Playwright request test that fetches a product page with a forged `X-Forwarded-Host` header; verify the preview image reference starts with the configured address and the forged name does not appear in the response
- [x] 2.4 Update the README's configuration section: one required and two optional settings in the settings table, and the advice to set `SITE_URL` in production; verify the documented start command works with all three settings

## 3. Integration

- [ ] 3.1 Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e`, and verify the GitHub Actions workflow is green on the pull request

## Workflow follow-up

- Archive `add-storefront-mvp` first: it introduces the `storefront/store-connection` capability that this change adds to.
- Archive this change with `openspec archive harden-request-origin` after the pull request is merged.
- After the first real deployment, measure whether the in-memory cache of the product-exists check in `src/proxy.ts` leads to an extra Store API request per product view on serverless hosting. If it does, open a separate change.
