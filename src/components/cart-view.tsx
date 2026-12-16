"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";

import { setQuantity } from "@/app/actions/cart";
import { StoreImage } from "@/components/store-image";
import type { CartLine, CartView as Cart } from "@/lib/cart-model";

type Change = { key: string; quantity: number };

/** Adds what the storefront knows about stock to the store's reason for refusing a quantity. */
function explain(reason: string, line: CartLine, wanted: number): string {
  if (line.lowStockRemaining !== null && wanted > line.lowStockRemaining) {
    return `${reason}. Not enough stock: only ${line.lowStockRemaining} left.`.replace("..", ".");
  }
  return reason;
}

function QuantityField({
  line,
  disabled,
  onChange,
}: {
  line: CartLine;
  disabled: boolean;
  onChange: (quantity: number) => void;
}) {
  const [draft, setDraft] = useState(String(line.quantity));
  const inputId = `quantity-${line.key}`;

  const commit = () => {
    const quantity = Number.parseInt(draft, 10);
    if (!Number.isInteger(quantity) || quantity < 0) {
      setDraft(String(line.quantity));
    } else if (quantity !== line.quantity) {
      onChange(quantity);
    }
  };

  return (
    <div className="quantity">
      <label className="visually-hidden" htmlFor={inputId}>
        Quantity of {line.name}
      </label>
      <button
        type="button"
        aria-label={`Decrease quantity of ${line.name}`}
        disabled={disabled || line.quantity <= line.minQuantity}
        onClick={() => onChange(line.quantity - 1)}
      >
        −
      </button>
      <input
        id={inputId}
        type="number"
        inputMode="numeric"
        min={0}
        value={draft}
        disabled={disabled}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }
        }}
      />
      <button
        type="button"
        aria-label={`Increase quantity of ${line.name}`}
        disabled={disabled || line.quantity >= line.maxQuantity}
        onClick={() => onChange(line.quantity + 1)}
      >
        +
      </button>
    </div>
  );
}

/**
 * The cart page. A quantity change shows at once (optimistic), then the server
 * answers with the cart as the store has it and that replaces the guess: line
 * totals and cart totals are always the store's numbers, never added up here.
 */
export function CartView({ cart }: { cart: Cart }) {
  const [lines, applyChange] = useOptimistic(cart.lines, (current: CartLine[], change: Change) =>
    change.quantity === 0
      ? current.filter((line) => line.key !== change.key)
      : current.map((line) =>
          line.key === change.key ? { ...line, quantity: change.quantity } : line,
        ),
  );
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  // Bumped after every answer, so quantity fields drop what was typed and show the store's number.
  const [revision, setRevision] = useState(0);

  const change = (line: CartLine, quantity: number) => {
    setMessage(null);
    startTransition(async () => {
      applyChange({ key: line.key, quantity });
      const result = await setQuantity(line.key, quantity);
      if (result.error) {
        setMessage(explain(result.error, line, quantity));
      }
      setRevision((current) => current + 1);
    });
  };

  return (
    <div className="cart" aria-busy={pending}>
      <div aria-live="assertive">
        {message && (
          <p className="message message-error" data-testid="cart-message">
            {message}
          </p>
        )}
      </div>

      <ul className="cart-lines">
        {lines.map((line) => (
          <li className="cart-line" key={line.key} data-testid="cart-line">
            <StoreImage className="cart-line-image" image={line.image} sizes="96px" />
            <div className="cart-line-main">
              <h2 className="cart-line-name">{line.name}</h2>
              {line.attributes.length > 0 && (
                <dl className="cart-line-attributes">
                  {line.attributes.map((attribute) => (
                    <div key={attribute.name}>
                      <dt>{attribute.name}:</dt> <dd>{attribute.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="muted">
                <span className="visually-hidden">Unit price: </span>
                <span data-testid="cart-line-unit-price">{line.unitPrice}</span> each
              </p>
            </div>
            <div className="cart-line-controls">
              {line.editable ? (
                <QuantityField
                  key={`${line.quantity}:${revision}`}
                  line={line}
                  disabled={false}
                  onChange={(quantity) => change(line, quantity)}
                />
              ) : (
                <p>Quantity: {line.quantity}</p>
              )}
              <button
                className="link-button"
                type="button"
                onClick={() => change(line, 0)}
                aria-label={`Remove ${line.name} from the cart`}
              >
                Remove
              </button>
            </div>
            <p className={pending ? "cart-line-total is-updating" : "cart-line-total"}>
              <span className="visually-hidden">Line total: </span>
              <span data-testid="cart-line-total">{line.lineTotal}</span>
            </p>
          </li>
        ))}
      </ul>

      <section
        className={pending ? "totals is-updating" : "totals"}
        aria-labelledby="totals-title"
        aria-live="polite"
      >
        <h2 id="totals-title">Order summary</h2>
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd data-testid="cart-subtotal">{cart.subtotal}</dd>
          </div>
          {cart.needsShipping && (
            <div>
              <dt>Shipping</dt>
              <dd data-testid="cart-shipping">{cart.shipping ?? "Calculated at checkout"}</dd>
            </div>
          )}
          <div className="totals-total">
            <dt>Total</dt>
            <dd data-testid="cart-total">{cart.total}</dd>
          </div>
        </dl>
        <Link className="button button-primary" href="/checkout">
          Go to checkout
        </Link>
      </section>
    </div>
  );
}
