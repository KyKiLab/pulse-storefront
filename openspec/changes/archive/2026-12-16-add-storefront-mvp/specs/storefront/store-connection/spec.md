# Spec Delta

## Purpose

Defines how the storefront reaches the WooCommerce store, which data never reaches the browser, and what shoppers see when the store cannot be reached.

## ADDED Requirements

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
