# storefront/catalog Specification

## Purpose

Lets shoppers find a product: browse the catalogue, narrow it by category and search, and read a product page with enough detail to decide to buy.

## Requirements

### Requirement: Product list
The storefront SHALL show published, visible products with image, name and price, 12 per page, with pagination.

#### Scenario: First page
- **GIVEN** a store with 30 visible products
- **WHEN** a shopper opens the product list
- **THEN** 12 products are shown with image, name and price
- **AND** the shopper can go to pages 2 and 3

### Requirement: Category filter
The storefront SHALL let shoppers filter the product list by one product category, and the filter SHALL be part of the page address so it can be shared.

#### Scenario: Filter by category
- **WHEN** a shopper chooses the category "Coffee"
- **THEN** only products in "Coffee" are listed
- **AND** opening the same address in a new tab shows the same filtered list

### Requirement: Search
The storefront SHALL let shoppers search products by text and SHALL say so when nothing matches.

#### Scenario: No results
- **WHEN** a shopper searches for text that matches no product
- **THEN** a message says no products were found
- **AND** a link back to all products is offered

### Requirement: Sorting
The storefront SHALL let shoppers sort the list by newest, price ascending and price descending, defaulting to newest.

#### Scenario: Cheapest first
- **WHEN** a shopper sorts by price ascending
- **THEN** the cheapest matching product is listed first

### Requirement: Product page
Each product SHALL have its own page with name, images, price, description and stock state, reachable by a stable address based on the product slug.

#### Scenario: Open a product
- **WHEN** a shopper opens a product from the list
- **THEN** the page shows its name, images, price, description and whether it is in stock

#### Scenario: Unknown product
- **WHEN** a shopper opens an address for a product that does not exist
- **THEN** a "product not found" page is shown with HTTP status 404

### Requirement: Variations
For a variable product the storefront SHALL require the shopper to choose every attribute before adding to the cart, and SHALL show the price and stock state of the chosen variation.

#### Scenario: Choose a size
- **GIVEN** a hoodie with sizes Medium and Large
- **WHEN** a shopper chooses Large
- **THEN** the price and stock state of the Large variation are shown
- **AND** the add-to-cart action becomes available

### Requirement: Out-of-stock products cannot be added
The storefront SHALL show out-of-stock products as unavailable and SHALL NOT offer an add-to-cart action for them.

#### Scenario: Sold-out product
- **GIVEN** a product that is out of stock
- **WHEN** a shopper opens its page
- **THEN** it is marked "Out of stock" and has no add-to-cart action

### Requirement: Catalogue pages can be found and shared
Product list and product pages SHALL be rendered on the server with a page title, description and a preview image for link sharing.

#### Scenario: Shared product link
- **WHEN** a product page address is fetched without running scripts
- **THEN** the response contains the product name, price and a preview image reference
