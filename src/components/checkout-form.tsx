"use client";

import { useActionState, useEffect, useOptimistic, useRef, useState, useTransition } from "react";

import {
  chooseShipping,
  placeOrder,
  updateAddress,
  type PlaceOrderState,
} from "@/app/actions/checkout";
import type { CartView, CheckoutAddress } from "@/lib/cart-model";
import {
  CHECKOUT_FIELDS,
  validateCheckout,
  type CheckoutErrors,
  type CheckoutField,
} from "@/lib/checkout-validation";
import type { Country } from "@/lib/countries";
import type { PaymentMethod } from "@/lib/payment-methods";

type Props = {
  cart: CartView;
  paymentMethods: PaymentMethod[];
  countries: Country[];
};

const FIELD_LABELS: Record<CheckoutField, string> = {
  email: "Email address",
  firstName: "First name",
  lastName: "Last name",
  address: "Street address",
  city: "Town or city",
  postcode: "Postcode",
  country: "Country",
};

const AUTOCOMPLETE: Record<CheckoutField, string> = {
  email: "email",
  firstName: "given-name",
  lastName: "family-name",
  address: "address-line1",
  city: "address-level2",
  postcode: "postal-code",
  country: "country",
};

const INITIAL: PlaceOrderState = {};

/**
 * The guest checkout: contact and address details, the store's shipping
 * options, an offline payment method and the place-order action.
 *
 * Field values live in this component, so they survive every round trip to the
 * server. Shipping options and totals come from the store through the `cart`
 * prop, which the server re-renders after each address or shipping change.
 */
export function CheckoutForm({ cart, paymentMethods, countries }: Props) {
  const [values, setValues] = useState<CheckoutAddress>(cart.address);
  const [paymentMethod, setPaymentMethod] = useState(paymentMethods[0]?.id ?? "");
  const [clientErrors, setClientErrors] = useState<CheckoutErrors>({});
  const [storeMessage, setStoreMessage] = useState<string | null>(null);
  const [updating, startUpdate] = useTransition();
  // The shipping option the shopper just picked, by package, until the store has answered.
  const [pickedRates, pickRate] = useOptimistic<Record<number, string>, [number, string]>(
    {},
    (current, [packageId, rateId]) => ({ ...current, [packageId]: rateId }),
  );
  const [state, formAction, placing] = useActionState(placeOrder, INITIAL);
  const formRef = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);
  const lastSent = useRef(JSON.stringify(cart.address));

  // Problems found in the browser win until the field changes; then the server's are shown.
  const errors: CheckoutErrors = { ...state.fieldErrors, ...clientErrors };

  useEffect(() => {
    // The action answered without leaving the page, so another attempt is allowed.
    if (!placing) {
      submitted.current = false;
    }
  }, [placing, state]);

  const set = (field: CheckoutField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setClientErrors((current) => ({ ...current, [field]: undefined }));
  };

  /** Sends the address to the store so it can offer shipping options and update the total. */
  const syncAddress = (next: CheckoutAddress) => {
    const snapshot = JSON.stringify(next);
    if (!next.country || snapshot === lastSent.current) {
      return;
    }
    lastSent.current = snapshot;
    startUpdate(async () => {
      const result = await updateAddress(next);
      setStoreMessage(result.error ?? null);
    });
  };

  const selectShipping = (packageId: number, rateId: string) => {
    startUpdate(async () => {
      // The choice shows at once; the prices and the total wait for the store.
      pickRate([packageId, rateId]);
      const result = await chooseShipping(packageId, rateId);
      setStoreMessage(result.error ?? null);
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const found = validateCheckout(values);
    setClientErrors(found);
    const firstInvalid = CHECKOUT_FIELDS.find((field) => found[field]);
    if (firstInvalid) {
      event.preventDefault();
      formRef.current?.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }
    // A second activation while the first order is on its way does nothing.
    if (submitted.current || placing) {
      event.preventDefault();
      return;
    }
    submitted.current = true;
  };

  const textField = (field: Exclude<CheckoutField, "country">, type = "text") => (
    <div className="field">
      <label htmlFor={`checkout-${field}`}>{FIELD_LABELS[field]}</label>
      <input
        id={`checkout-${field}`}
        name={field}
        type={type}
        autoComplete={AUTOCOMPLETE[field]}
        value={values[field]}
        onChange={(event) => set(field, event.target.value)}
        onBlur={() => syncAddress(values)}
        aria-invalid={errors[field] ? true : undefined}
        aria-describedby={errors[field] ? `checkout-${field}-error` : undefined}
        aria-required="true"
      />
      {errors[field] && (
        <p className="field-error" id={`checkout-${field}-error`} data-testid={`error-${field}`}>
          {errors[field]}
        </p>
      )}
    </div>
  );

  return (
    <form
      ref={formRef}
      className="checkout"
      action={formAction}
      onSubmit={handleSubmit}
      noValidate
      aria-busy={updating || placing}
    >
      <div className="checkout-main">
        <div aria-live="assertive">
          {state.message && (
            <p className="message message-error" data-testid="checkout-message">
              {state.message}
            </p>
          )}
        </div>

        <fieldset>
          <legend>Contact</legend>
          {textField("email", "email")}
        </fieldset>

        <fieldset>
          <legend>Delivery address</legend>
          <div className="field-row">
            {textField("firstName")}
            {textField("lastName")}
          </div>
          {textField("address")}
          <div className="field-row">
            {textField("city")}
            {textField("postcode")}
          </div>
          <div className="field">
            <label htmlFor="checkout-country">{FIELD_LABELS.country}</label>
            <select
              id="checkout-country"
              name="country"
              autoComplete={AUTOCOMPLETE.country}
              value={values.country}
              onChange={(event) => {
                const next = { ...values, country: event.target.value };
                set("country", event.target.value);
                syncAddress(next);
              }}
              aria-invalid={errors.country ? true : undefined}
              aria-describedby={errors.country ? "checkout-country-error" : undefined}
              aria-required="true"
            >
              <option value="">Choose a country</option>
              {countries.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
            {errors.country && (
              <p className="field-error" id="checkout-country-error" data-testid="error-country">
                {errors.country}
              </p>
            )}
          </div>
        </fieldset>

        {cart.needsShipping && (
          <fieldset>
            <legend>Shipping</legend>
            <div aria-live="polite">
              {storeMessage && (
                <p className="message message-error" data-testid="shipping-message">
                  {storeMessage}
                </p>
              )}
            </div>
            {cart.shippingPackages.every((shippingPackage) => shippingPackage.options.length === 0) ? (
              <p className="muted">
                Enter your address to see the shipping options for it.
              </p>
            ) : (
              cart.shippingPackages.map((shippingPackage) => (
                <div
                  className="options"
                  key={shippingPackage.id}
                  role="radiogroup"
                  aria-label={
                    cart.shippingPackages.length > 1 ? shippingPackage.name : "Shipping option"
                  }
                >
                  {shippingPackage.options.map((option) => (
                    <label className="option" key={option.id}>
                      <input
                        type="radio"
                        name={`shipping-${shippingPackage.id}`}
                        value={option.id}
                        checked={
                          pickedRates[shippingPackage.id] === undefined
                            ? option.selected
                            : pickedRates[shippingPackage.id] === option.id
                        }
                        onChange={() => selectShipping(shippingPackage.id, option.id)}
                      />
                      <span className="option-name">{option.name}</span>
                      <span className="option-price">{option.price}</span>
                    </label>
                  ))}
                </div>
              ))
            )}
          </fieldset>
        )}

        <fieldset>
          <legend>Payment</legend>
          <p className="muted">
            No payment is taken online. You pay the shop directly, as described for the method
            you choose.
          </p>
          <div className="options" role="radiogroup" aria-label="Payment method">
            {paymentMethods.map((method) => (
              <label className="option" key={method.id}>
                <input
                  type="radio"
                  name="paymentMethod"
                  value={method.id}
                  checked={paymentMethod === method.id}
                  onChange={() => setPaymentMethod(method.id)}
                />
                <span className="option-name">{method.label}</span>
                <span className="option-description">{method.description}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <aside className={updating ? "totals is-updating" : "totals"} aria-labelledby="summary-title">
        <h2 id="summary-title">Order summary</h2>
        <ul className="summary-lines">
          {cart.lines.map((line) => (
            <li key={line.key}>
              <span>
                {line.name}
                {line.attributes.map((attribute) => `, ${attribute.value}`).join("")} ×{" "}
                {line.quantity}
              </span>
              <span>{line.lineTotal}</span>
            </li>
          ))}
        </ul>
        <dl aria-live="polite">
          <div>
            <dt>Subtotal</dt>
            <dd data-testid="checkout-subtotal">{cart.subtotal}</dd>
          </div>
          {cart.needsShipping && (
            <div>
              <dt>Shipping</dt>
              <dd data-testid="checkout-shipping">{cart.shipping ?? "Enter your address"}</dd>
            </div>
          )}
          <div className="totals-total">
            <dt>Total</dt>
            <dd data-testid="checkout-total">{cart.total}</dd>
          </div>
        </dl>
        <button className="button button-primary" type="submit" disabled={placing}>
          {placing ? "Placing your order…" : "Place order"}
        </button>
      </aside>
    </form>
  );
}
