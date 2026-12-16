# storefront/checkout Specification

## Purpose

Lets a guest shopper turn the cart into a real WooCommerce order: give contact and address details, choose shipping and an offline payment method, and get a confirmation.

## Requirements

### Requirement: Checkout needs a cart
The checkout SHALL only be available when the cart has at least one item.

#### Scenario: Empty cart
- **WHEN** a shopper opens the checkout with an empty cart
- **THEN** the shopper is sent to the cart page, which says the cart is empty

### Requirement: Contact and address details
The checkout SHALL collect email, first name, last name, address, city, postcode and country, validate them before submitting, and show each problem next to its field.

#### Scenario: Invalid email
- **WHEN** a shopper submits the checkout with "kate@" as email
- **THEN** the order is not placed
- **AND** an error is shown next to the email field

#### Scenario: Store rejects an address
- **WHEN** the store rejects the submitted address
- **THEN** the store's message is shown to the shopper and the entered data is kept

### Requirement: Shipping options
The checkout SHALL show the shipping options the store offers for the entered address with their prices, let the shopper choose one, and update the total.

#### Scenario: Choose flat rate
- **GIVEN** the store offers "Flat rate" and "Local pickup" for the address
- **WHEN** the shopper chooses "Flat rate"
- **THEN** the order total includes the flat rate price

### Requirement: Offline payment methods only
The checkout SHALL offer only the store's enabled payment methods that need no card or wallet data (bank transfer, cash on delivery, cheque), and SHALL explain that no payment is taken online.

#### Scenario: Card gateway is enabled in the store
- **GIVEN** the store has a card gateway and bank transfer enabled
- **WHEN** the shopper reaches the payment step
- **THEN** only bank transfer is offered

#### Scenario: No supported method
- **GIVEN** the store has no offline payment method enabled
- **WHEN** the shopper opens the checkout
- **THEN** a message says orders cannot be placed right now and no order form is shown

### Requirement: Place the order
Submitting a valid checkout SHALL create exactly one order in WooCommerce with the cart items, chosen shipping and payment method, and SHALL empty the cart.

#### Scenario: Successful order
- **WHEN** a shopper submits a valid checkout
- **THEN** one new order exists in WooCommerce with the same items and total
- **AND** the shopper's cart is empty

#### Scenario: Double submit
- **WHEN** a shopper activates the place-order action twice in a row
- **THEN** only one order is created

### Requirement: Order confirmation
After a successful order the storefront SHALL show a confirmation page with the order number, items, total and the payment instructions of the chosen method, visible only to the shopper who placed the order.

#### Scenario: Confirmation after bank transfer
- **WHEN** an order is placed with bank transfer
- **THEN** the confirmation page shows the order number, total and the bank transfer instructions

#### Scenario: Someone else opens the confirmation address
- **WHEN** the confirmation address is opened without the order's secret key
- **THEN** no order details are shown
