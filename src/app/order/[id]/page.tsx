import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { StoreImage } from "@/components/store-image";
import { StoreUnavailable } from "@/components/store-unavailable";
import { readOrder, recallOrder, type OrderView } from "@/lib/order";
import { findPaymentMethod } from "@/lib/payment-methods";
import { isStoreApiError } from "@/lib/store-api/errors";

type Props = PageProps<"/order/[id]">;

export const metadata: Metadata = {
  title: "Order confirmation",
  robots: { index: false },
};

function OrderNotShown() {
  return (
    <section className="notice-page" aria-labelledby="order-hidden-title" data-testid="order-hidden">
      <h1 id="order-hidden-title">This order cannot be shown</h1>
      <p>
        Order details are only shown to the person who placed the order, in the browser they used,
        with the full address of the confirmation page. The shop has also sent the details by
        email.
      </p>
      <Link className="button" href="/">
        View all products
      </Link>
    </section>
  );
}

/** Never cached: the order is read from the store for every request. */
async function Order({ params, searchParams }: Props) {
  const id = Number.parseInt((await params).id, 10);
  const keyParam = (await searchParams).key;
  const key = Array.isArray(keyParam) ? keyParam[0] : keyParam;

  // Without the secret key, or outside the browser that placed the order, nothing is shown.
  const placed = Number.isInteger(id) && key ? await recallOrder(id) : null;
  if (!placed || !key) {
    return <OrderNotShown />;
  }

  let order: OrderView;
  try {
    order = await readOrder(id, key, placed.email);
  } catch (error) {
    unstable_rethrow(error);
    if (isStoreApiError(error) && error.kind === "unavailable") {
      return <StoreUnavailable />;
    }
    return <OrderNotShown />;
  }

  const paymentMethod = findPaymentMethod(placed.paymentMethod);

  return (
    <article className="order" data-testid="order-confirmation">
      <h1>Thank you. Your order has been received.</h1>
      <dl className="order-facts">
        <div>
          <dt>Order number</dt>
          <dd data-testid="order-number">{placed.number}</dd>
        </div>
        <div>
          <dt>Confirmation sent to</dt>
          <dd>{placed.email}</dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd data-testid="order-total">{order.total}</dd>
        </div>
      </dl>

      {paymentMethod && (
        <section className="payment-instructions" aria-labelledby="payment-title">
          <h2 id="payment-title">How to pay: {paymentMethod.label}</h2>
          <p data-testid="payment-instructions">{paymentMethod.instructions}</p>
          <p>
            Order number: <strong>{placed.number}</strong>. Amount: <strong>{order.total}</strong>.
          </p>
        </section>
      )}

      <section aria-labelledby="order-items-title">
        <h2 id="order-items-title">What you ordered</h2>
        <ul className="cart-lines">
          {order.lines.map((line, index) => (
            <li className="cart-line" key={index} data-testid="order-line">
              <StoreImage className="cart-line-image" image={line.image} sizes="96px" />
              <div className="cart-line-main">
                <h3 className="cart-line-name">{line.name}</h3>
                {line.attributes.length > 0 && (
                  <dl className="cart-line-attributes">
                    {line.attributes.map((attribute) => (
                      <div key={attribute.name}>
                        <dt>{attribute.name}:</dt> <dd>{attribute.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <p className="muted">Quantity: {line.quantity}</p>
              </div>
              <p className="cart-line-total">{line.lineTotal}</p>
            </li>
          ))}
        </ul>
        <div className="totals">
          <dl>
            <div>
              <dt>Subtotal</dt>
              <dd>{order.subtotal}</dd>
            </div>
            {order.shipping !== null && (
              <div>
                <dt>Shipping</dt>
                <dd>{order.shipping}</dd>
              </div>
            )}
            <div className="totals-total">
              <dt>Total</dt>
              <dd>{order.total}</dd>
            </div>
          </dl>
        </div>
      </section>

      <Link className="button" href="/">
        Continue shopping
      </Link>
    </article>
  );
}

export default function OrderPage(props: Props) {
  return (
    <Suspense
      fallback={
        <div aria-busy="true">
          <p className="muted">Loading your order…</p>
        </div>
      }
    >
      <Order {...props} />
    </Suspense>
  );
}
