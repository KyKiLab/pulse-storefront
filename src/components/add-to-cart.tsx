"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";

import { addToCart, type AddToCartState } from "@/app/actions/cart";
import { findVariation, type ProductDetail } from "@/lib/catalog-model";

type Props = {
  product: Pick<
    ProductDetail,
    | "id"
    | "kind"
    | "price"
    | "inStock"
    | "purchasable"
    | "stockText"
    | "maxQuantity"
    | "attributes"
    | "variations"
  >;
};

const INITIAL: AddToCartState = { status: "idle" };

/**
 * Price, stock state and the add-to-cart action of a product page. For a
 * variable product the shopper first chooses every attribute; price and stock
 * then show the chosen variation, and only then can it be added.
 */
export function AddToCart({ product }: Props) {
  const [state, formAction, pending] = useActionState(addToCart, INITIAL);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const id = useId();

  const isVariable = product.kind === "variable";
  const variation = isVariable ? findVariation(product, chosen) : null;
  const allChosen = product.attributes.every((attribute) => chosen[attribute.name]);

  const price = variation?.price ?? product.price;
  const inStock = variation ? variation.inStock : product.inStock;
  const stockText = variation
    ? variation.stockText
    : isVariable && allChosen
      ? "This combination is not available"
      : product.stockText;
  const maxQuantity = variation?.maxQuantity ?? product.maxQuantity;

  // Out-of-stock and non-purchasable products get no add-to-cart action at all.
  const canBeBought = product.purchasable && product.inStock;
  const ready = canBeBought && (isVariable ? variation !== null && variation.inStock : true);

  return (
    <div className="buy-box">
      <p className="price price-large" data-testid="product-price">
        {price}
      </p>
      <p
        className={inStock ? "stock stock-in" : "stock stock-out"}
        data-testid="product-stock"
        role="status"
      >
        {stockText}
      </p>

      {canBeBought && (
        <form action={formAction} className="buy-form">
          <input type="hidden" name="productId" value={product.id} />
          {variation && <input type="hidden" name="variationId" value={variation.id} />}

          {product.attributes.map((attribute) => (
            <div className="field" key={attribute.name}>
              <label htmlFor={`${id}-${attribute.name}`}>{attribute.name}</label>
              <select
                id={`${id}-${attribute.name}`}
                name={`attribute:${attribute.name}`}
                value={chosen[attribute.name] ?? ""}
                onChange={(event) =>
                  setChosen((current) => ({ ...current, [attribute.name]: event.target.value }))
                }
                required
              >
                <option value="">Choose {attribute.name.toLowerCase()}</option>
                {attribute.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ))}

          <div className="field field-quantity">
            <label htmlFor={`${id}-quantity`}>Quantity</label>
            <input
              id={`${id}-quantity`}
              type="number"
              name="quantity"
              inputMode="numeric"
              min={1}
              max={maxQuantity}
              defaultValue={1}
              required
            />
          </div>

          <button className="button button-primary" type="submit" disabled={!ready || pending}>
            {pending ? "Adding…" : "Add to cart"}
          </button>
          {isVariable && !allChosen && (
            <p className="muted">Choose every option to add this product to your cart.</p>
          )}
        </form>
      )}

      <div aria-live="polite" data-testid="cart-confirmation">
        {state.status === "added" && (
          <p className="message message-success">
            {state.message} <Link href="/cart">View cart</Link>
          </p>
        )}
        {state.status === "error" && <p className="message message-error">{state.message}</p>}
      </div>
    </div>
  );
}
