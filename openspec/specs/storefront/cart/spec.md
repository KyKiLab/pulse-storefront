# storefront/cart Specification

## Purpose

Lets shoppers collect products before buying, change their mind, and find the same cart again when they come back.

## Requirements

### Requirement: Add to cart
The storefront SHALL let a shopper add an in-stock product or chosen variation to the cart and SHALL confirm the result without leaving the page.

#### Scenario: Add a simple product
- **WHEN** a shopper adds a product to an empty cart
- **THEN** the cart count in the header shows 1
- **AND** a confirmation names the added product

### Requirement: Cart page
The storefront SHALL show a cart page with each item's image, name, chosen attributes, unit price, quantity and line total, plus the cart totals as calculated by the store.

#### Scenario: Two items
- **GIVEN** a cart with two different products
- **WHEN** the shopper opens the cart
- **THEN** both items are listed with their line totals
- **AND** the subtotal and total match the store's calculation

### Requirement: Change quantity and remove
The storefront SHALL let shoppers change the quantity of an item and remove an item, updating the totals each time.

#### Scenario: Increase quantity
- **WHEN** a shopper changes an item's quantity from 1 to 3
- **THEN** the line total and cart totals are updated

#### Scenario: Remove the last item
- **WHEN** a shopper removes the only item
- **THEN** the cart page says the cart is empty and links to the product list

### Requirement: Store rules win
When the store rejects a cart change, for example because stock is too low, the storefront SHALL keep the cart as the store reports it and SHALL show the store's reason to the shopper.

#### Scenario: Not enough stock
- **GIVEN** a product with 2 units in stock
- **WHEN** a shopper sets its quantity to 5
- **THEN** the cart keeps the quantity the store allows
- **AND** a message explains that not enough stock is available

### Requirement: The cart survives reloads and return visits
The storefront SHALL keep the shopper's cart across page reloads and later visits from the same browser for as long as the store keeps the cart.

#### Scenario: Come back later
- **GIVEN** a shopper added a product and closed the tab
- **WHEN** the shopper opens the storefront again in the same browser
- **THEN** the product is still in the cart

### Requirement: Carts are private
A shopper SHALL only ever see and change their own cart.

#### Scenario: Two shoppers
- **GIVEN** shopper A has a product in the cart
- **WHEN** shopper B opens the cart in another browser
- **THEN** shopper B sees an empty cart
