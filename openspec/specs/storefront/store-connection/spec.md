# storefront/store-connection Specification

## Purpose

Defines how the storefront reaches the WooCommerce store, which data never reaches the browser, and what shoppers see when the store cannot be reached.

## Requirements

### Requirement: One configured store
The storefront SHALL read the WooCommerce store URL from a single server-side setting and SHALL refuse to start with a clear message when the setting is missing or is not a valid URL.

#### Scenario: Missing store URL
- **WHEN** the application starts without the store URL setting
- **THEN** startup fails with a message that names the missing setting

### Requirement: No store credentials
The storefront SHALL use only the public WooCommerce Store API and SHALL NOT require, store or send any store credential.

#### Scenario: Fresh setup
- **GIVEN** a WooCommerce store with default Store API access
- **WHEN** the storefront is configured with only the store URL
- **THEN** catalogue, cart and checkout all work

### Requirement: The browser never talks to the store directly
All requests to the WooCommerce store SHALL be made by the storefront server, and the cart token SHALL be kept in a cookie that page scripts cannot read.

#### Scenario: Shopper adds a product
- **WHEN** a shopper adds a product to the cart
- **THEN** the browser sends requests only to the storefront's own origin
- **AND** the cart token is not readable from page scripts

### Requirement: Prices are shown as the store defines them
The storefront SHALL format every price from the amount, currency and decimal settings returned by the store, and SHALL NOT recalculate prices, taxes or totals itself.

#### Scenario: Price with minor units
- **GIVEN** the store returns the amount 1250 with currency USD and two decimals
- **WHEN** the price is displayed
- **THEN** the shopper sees $12.50

### Requirement: Clear behaviour when the store is unreachable
When the store does not respond or returns a server error, the storefront SHALL show a page that says the shop is temporarily unavailable and offers a retry, and SHALL NOT show a raw error or an empty catalogue.

#### Scenario: Store is down
- **GIVEN** the WooCommerce store does not respond
- **WHEN** a shopper opens the product list
- **THEN** a "temporarily unavailable" message with a retry action is shown

### Requirement: The shopper's IP address comes only from a trusted header
The storefront SHALL pass a shopper's IP address on to the store only when the operator has named a trusted request header, and only from that header. It SHALL NOT take the address from any other request header, and SHALL pass no address on when the named header is missing or does not hold exactly one valid IP address.

#### Scenario: Trusted header is configured
- **GIVEN** the operator has named `x-real-ip` as the trusted header
- **WHEN** a cart request arrives with `x-real-ip: 203.0.113.7`
- **THEN** the storefront's call to the store carries the address 203.0.113.7

#### Scenario: Forged forwarding header
- **GIVEN** the operator has named `x-real-ip` as the trusted header
- **WHEN** a cart request arrives with `x-real-ip: 203.0.113.7` and `x-forwarded-for: 198.51.100.1`
- **THEN** the storefront's call to the store carries the address 203.0.113.7
- **AND** the address 198.51.100.1 is not passed on

#### Scenario: No trusted header is configured
- **GIVEN** the operator has not named a trusted header
- **WHEN** a cart request arrives with `x-forwarded-for: 198.51.100.1`
- **THEN** the storefront's call to the store carries no shopper address

#### Scenario: Trusted header holds more than one address
- **GIVEN** the operator has named `x-forwarded-for` as the trusted header
- **WHEN** a cart request arrives with `x-forwarded-for: 198.51.100.1, 203.0.113.7`
- **THEN** the storefront's call to the store carries no shopper address

### Requirement: Invalid trusted header setting stops startup
The storefront SHALL refuse to start with a message that names the setting when the trusted header setting is present but is not a valid HTTP header name.

#### Scenario: Header name with a space
- **WHEN** the application starts with the trusted header setting set to `x real ip`
- **THEN** startup fails with a message that names the setting

### Requirement: Configured site address for link previews
When the operator has configured the storefront's public address, the storefront SHALL build every absolute address in page metadata from it and SHALL ignore the host and protocol headers of the request.

#### Scenario: Forged host header
- **GIVEN** the site address is configured as `https://shop.example.com`
- **WHEN** a product page is fetched with a host header naming another site
- **THEN** the preview image reference in the response starts with `https://shop.example.com/`
- **AND** the other site's name does not appear in the response

#### Scenario: Site address is not configured
- **GIVEN** no site address is configured
- **WHEN** a product page is fetched at `http://localhost:3000`
- **THEN** the preview image reference in the response starts with `http://localhost:3000/`

### Requirement: Invalid site address stops startup
The storefront SHALL refuse to start with a message that names the setting when the site address setting is present but is not an `http` or `https` address without a path, user name or password.

#### Scenario: Site address without a protocol
- **WHEN** the application starts with the site address setting set to `shop.example.com`
- **THEN** startup fails with a message that names the setting

#### Scenario: Site address with a path
- **WHEN** the application starts with the site address setting set to `https://example.com/shop`
- **THEN** startup fails with a message that names the setting
