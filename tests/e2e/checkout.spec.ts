import { expect, test, type Page } from "@playwright/test";

import { listOrders, wpEval } from "./backend";
import { ADDRESS, PRODUCTS, addToCart, cartCount, fillCheckout } from "./shop";

const placeOrder = (page: Page) => page.getByRole("button", { name: "Place order" });

/** Switches the offline payment gateways of the store on or off. */
function setOfflinePayments(enabled: boolean): void {
  wpEval(`
    foreach ( WC()->payment_gateways()->payment_gateways() as $gateway ) {
      if ( in_array( $gateway->id, array( 'bacs', 'cod' ), true ) ) {
        $gateway->update_option( 'enabled', '${enabled ? "yes" : "no"}' );
      }
    }
    pulse_result( true );
  `);
}

test.describe("Checkout needs a cart", () => {
  test("Empty cart: a shopper without a cart is sent to the cart page", async ({ page }) => {
    await page.goto("/checkout");

    await expect(page).toHaveURL("/cart");
    await expect(page.getByTestId("empty-cart")).toContainText("Your cart is empty.");
  });

  test("Empty cart: a shopper who emptied the cart is sent to the cart page", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/cart");
    await page.getByRole("button", { name: `Remove ${PRODUCTS.espresso.name} from the cart` }).click();
    await expect(page.getByTestId("empty-cart")).toBeVisible();

    await page.goto("/checkout");

    await expect(page).toHaveURL("/cart");
    await expect(page.getByTestId("empty-cart")).toContainText("Your cart is empty.");
  });
});

test.describe("Contact and address details", () => {
  test('Invalid email: "kate@" is not accepted and the error is next to the email field', async ({ page }) => {
    const ordersBefore = listOrders().length;
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/checkout");
    await fillCheckout(page, { email: "kate@" });

    await placeOrder(page).click();

    const email = page.getByLabel("Email address");
    await expect(page.getByTestId("error-email")).toHaveText(
      "Enter a valid email address, like name@example.com.",
    );
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(email).toHaveAttribute("aria-describedby", "checkout-email-error");
    await expect(email).toBeFocused();
    // The error belongs to the email field: it sits in the same field block.
    await expect(page.locator(".field", { has: email }).getByTestId("error-email")).toBeVisible();

    await expect(page).toHaveURL("/checkout");
    expect(listOrders().length).toBe(ordersBefore);
  });

  test("every missing field gets its own message", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/checkout");
    await page.getByLabel("Country").selectOption("");

    await placeOrder(page).click();

    for (const field of ["email", "firstName", "lastName", "address", "city", "postcode", "country"]) {
      await expect(page.getByTestId(`error-${field}`)).toBeVisible();
    }
    await expect(page.getByLabel("Email address")).toBeFocused();

    // A message goes away when its field is corrected.
    await page.getByLabel("First name").fill("Ada");
    await expect(page.getByTestId("error-firstName")).toHaveCount(0);
  });

  test("Store rejects an address: the store's message is shown and the entered data is kept", async ({ page }) => {
    const ordersBefore = listOrders().length;
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/checkout");
    // Passes the storefront's own checks, but the store knows it is not a UK postcode.
    await fillCheckout(page, { postcode: "NOT-A-POSTCODE" });

    await placeOrder(page).click();

    await expect(page.getByTestId("checkout-message")).toHaveText("The provided postcode / ZIP is not valid");
    await expect(page).toHaveURL("/checkout");
    await expect(page.getByLabel("Email address")).toHaveValue(ADDRESS.email);
    await expect(page.getByLabel("First name")).toHaveValue(ADDRESS.firstName);
    await expect(page.getByLabel("Last name")).toHaveValue(ADDRESS.lastName);
    await expect(page.getByLabel("Street address")).toHaveValue(ADDRESS.address);
    await expect(page.getByLabel("Town or city")).toHaveValue(ADDRESS.city);
    await expect(page.getByLabel("Postcode")).toHaveValue("NOT-A-POSTCODE");
    await expect(page.getByLabel("Country")).toHaveValue("GB");
    expect(listOrders().length).toBe(ordersBefore);

    // Correcting the postcode lets the order through.
    await page.getByLabel("Postcode").fill(ADDRESS.postcode);
    await placeOrder(page).click();
    await expect(page.getByTestId("order-confirmation")).toBeVisible();
    expect(listOrders().length).toBe(ordersBefore + 1);
  });
});

test.describe("Shipping options", () => {
  test("Choose flat rate: the total includes the flat rate price", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/checkout");
    await fillCheckout(page);

    const flatRate = page.getByRole("radio", { name: /Flat rate/ });
    const localPickup = page.getByRole("radio", { name: /Local pickup/ });
    await expect(page.locator("label", { has: flatRate })).toContainText("$5.00");
    await expect(page.locator("label", { has: localPickup })).toContainText("$0.00");

    await localPickup.check();
    await expect(localPickup).toBeChecked();
    await expect(page.getByTestId("checkout-shipping")).toHaveText("$0.00");
    await expect(page.getByTestId("checkout-total")).toHaveText("$12.50");

    await flatRate.check();
    await expect(flatRate).toBeChecked();
    await expect(page.getByTestId("checkout-subtotal")).toHaveText("$12.50");
    await expect(page.getByTestId("checkout-shipping")).toHaveText("$5.00");
    await expect(page.getByTestId("checkout-total")).toHaveText("$17.50");
  });
});

test.describe("Offline payment methods only", () => {
  test("offers the store's offline methods and says that no payment is taken online", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/checkout");

    const methods = page.getByRole("radiogroup", { name: "Payment method" });
    await expect(methods.getByRole("radio")).toHaveCount(2);
    await expect(methods.getByRole("radio", { name: /Bank transfer/ })).toBeChecked();
    await expect(methods.getByRole("radio", { name: /Cash on delivery/ })).toBeVisible();
    await expect(page.getByText("No payment is taken online.")).toBeVisible();
  });

  test("No supported method: orders cannot be placed and no order form is shown", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    setOfflinePayments(false);
    try {
      await page.goto("/checkout");

      await expect(
        page.getByRole("heading", { level: 1, name: "Orders cannot be placed right now" }),
      ).toBeVisible();
      await expect(page.getByTestId("no-payment-method")).toBeVisible();
      await expect(page.locator("form")).toHaveCount(0);
      await expect(placeOrder(page)).toHaveCount(0);
    } finally {
      setOfflinePayments(true);
    }

    // With the methods back, the same cart can be checked out.
    await page.reload();
    await expect(placeOrder(page)).toBeVisible();
  });
});

test.describe("Place the order", () => {
  test("Successful order: one order with the same items and total, and an empty cart", async ({ page }) => {
    const ordersBefore = listOrders();
    await addToCart(page, PRODUCTS.espresso);
    await addToCart(page, PRODUCTS.grinder);
    await page.goto("/checkout");
    await fillCheckout(page);
    await page.getByRole("radio", { name: /Flat rate/ }).check();
    await expect(page.getByTestId("checkout-total")).toHaveText("$66.50");
    await page.getByRole("radio", { name: /Cash on delivery/ }).check();

    await placeOrder(page).click();

    await expect(page).toHaveURL(/\/order\/\d+\?key=wc_order_\w+$/);
    await expect(page.getByTestId("order-confirmation")).toBeVisible();

    const orders = listOrders();
    expect(orders.length).toBe(ordersBefore.length + 1);
    const order = orders[0];
    expect(order.email).toBe(ADDRESS.email);
    expect(order.total).toBe("66.50");
    expect(order.payment_method).toBe("cod");
    expect(order.shipping_method).toBe("Flat rate");
    expect(order.items).toEqual(
      expect.arrayContaining([
        { name: PRODUCTS.espresso.name, quantity: 1 },
        { name: PRODUCTS.grinder.name, quantity: 1 },
      ]),
    );
    expect(order.items).toHaveLength(2);
    await expect(page.getByTestId("order-number")).toHaveText(String(order.id));

    // The cart is empty again.
    await expect(cartCount(page)).toHaveText("0");
    await page.goto("/cart");
    await expect(page.getByTestId("empty-cart")).toBeVisible();
  });

  test("Double submit: activating place order twice creates one order", async ({ page }) => {
    const ordersBefore = listOrders().length;
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/checkout");
    await fillCheckout(page);

    await placeOrder(page).dblclick();

    await expect(page.getByTestId("order-confirmation")).toBeVisible();
    expect(listOrders().length).toBe(ordersBefore + 1);
  });

  test("Double submit: two submit events in the same instant create one order", async ({ page }) => {
    const ordersBefore = listOrders().length;
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/checkout");
    await fillCheckout(page);
    await page.getByLabel("Postcode").blur();
    await expect(page.locator("form.checkout")).toHaveAttribute("aria-busy", "false");

    // Faster than any pointer: the button has no chance to be disabled in between.
    await page.evaluate(() => {
      const form = document.querySelector<HTMLFormElement>("form.checkout")!;
      form.requestSubmit();
      form.requestSubmit();
    });

    await expect(page.getByTestId("order-confirmation")).toBeVisible();
    expect(listOrders().length).toBe(ordersBefore + 1);
  });
});

test.describe("Order confirmation", () => {
  test("Confirmation after bank transfer: order number, total and bank transfer instructions", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/checkout");
    await fillCheckout(page);
    await page.getByRole("radio", { name: /Flat rate/ }).check();
    await expect(page.getByTestId("checkout-total")).toHaveText("$17.50");
    await page.getByRole("radio", { name: /Bank transfer/ }).check();
    await placeOrder(page).click();

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thank you. Your order has been received.");
    const order = listOrders()[0];
    expect(order.payment_method).toBe("bacs");
    await expect(page.getByTestId("order-number")).toHaveText(String(order.id));
    await expect(page.getByTestId("order-total")).toHaveText("$17.50");
    await expect(page.getByRole("heading", { name: "How to pay: Bank transfer" })).toBeVisible();
    await expect(page.getByTestId("payment-instructions")).toContainText("Pay by bank transfer.");
    await expect(page.getByTestId("payment-instructions")).toContainText("order number as the payment reference");
    await expect(page.getByTestId("order-line")).toHaveCount(1);
    await expect(page.getByTestId("order-line")).toContainText(PRODUCTS.espresso.name);

    // The confirmation survives a reload.
    await page.reload();
    await expect(page.getByTestId("order-number")).toHaveText(String(order.id));
  });

  test("Someone else opens the confirmation address: no order details without the secret key", async ({
    page,
    browser,
  }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/checkout");
    await fillCheckout(page);
    await placeOrder(page).click();
    await expect(page.getByTestId("order-confirmation")).toBeVisible();
    const confirmation = new URL(page.url());
    const orderPath = confirmation.pathname;

    const expectHidden = async (target: Page) => {
      await expect(target.getByTestId("order-hidden")).toBeVisible();
      await expect(target.getByTestId("order-confirmation")).toHaveCount(0);
      await expect(target.getByText(ADDRESS.email)).toHaveCount(0);
      await expect(target.getByText(PRODUCTS.espresso.name)).toHaveCount(0);
    };

    // Without the key, even in the browser that placed the order.
    await page.goto(orderPath);
    await expectHidden(page);

    // With a wrong key.
    await page.goto(`${orderPath}?key=wc_order_wrongkey12345`);
    await expectHidden(page);

    // Someone else, without the key.
    const other = await browser.newContext();
    const stranger = await other.newPage();
    await stranger.goto(orderPath);
    await expectHidden(stranger);

    // Another order number with this order's key.
    const id = Number(orderPath.split("/").pop());
    await page.goto(`/order/${id - 1}${confirmation.search}`);
    await expectHidden(page);
    await other.close();

    // The shopper still sees the order with the full address.
    await page.goto(`${orderPath}${confirmation.search}`);
    await expect(page.getByTestId("order-confirmation")).toBeVisible();
  });
});
