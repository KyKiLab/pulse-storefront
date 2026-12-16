"use server";

import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";

import { cartChange } from "@/lib/cart";
import { failureMessage } from "@/lib/failure";

export type AddToCartState =
  | { status: "idle" }
  | { status: "added"; message: string }
  | { status: "error"; message: string };

function positiveInteger(value: FormDataEntryValue | null): number | null {
  const number = typeof value === "string" ? Number.parseInt(value, 10) : Number.NaN;
  return Number.isInteger(number) && number > 0 ? number : null;
}

/**
 * Adds a product, or the chosen variation of a product, to the shopper's cart.
 * Form fields: `productId`, `quantity`, and for a variation `variationId` plus
 * one `attribute:<name>` field per chosen attribute.
 */
export async function addToCart(
  _previous: AddToCartState,
  formData: FormData,
): Promise<AddToCartState> {
  const productId = positiveInteger(formData.get("variationId")) ?? positiveInteger(formData.get("productId"));
  const quantity = positiveInteger(formData.get("quantity")) ?? 1;
  if (!productId) {
    return { status: "error", message: "Choose a product to add." };
  }

  const variation: { attribute: string; value: string }[] = [];
  for (const [name, value] of formData.entries()) {
    if (name.startsWith("attribute:") && typeof value === "string" && value) {
      variation.push({ attribute: name.slice("attribute:".length), value });
    }
  }

  try {
    const cart = await cartChange("/cart/add-item", {
      id: productId,
      quantity,
      ...(variation.length > 0 ? { variation } : {}),
    });
    refresh();

    const name = cart.lines.find((line) => line.productId === productId)?.name ?? "The product";
    return {
      status: "added",
      message: `${name} is in your cart. Your cart now has ${cart.itemCount} ${cart.itemCount === 1 ? "item" : "items"}.`,
    };
  } catch (error) {
    unstable_rethrow(error);
    return { status: "error", message: failureMessage(error) };
  }
}

export type CartChangeResult = { error?: string };

/** Sets the quantity of a cart line. The page re-renders with the cart as the store reports it. */
export async function setQuantity(key: string, quantity: number): Promise<CartChangeResult> {
  if (typeof key !== "string" || !key || !Number.isInteger(quantity) || quantity < 0) {
    return { error: "That quantity is not valid." };
  }
  try {
    if (quantity === 0) {
      await cartChange("/cart/remove-item", { key });
    } else {
      await cartChange("/cart/update-item", { key, quantity });
    }
    return {};
  } catch (error) {
    unstable_rethrow(error);
    return { error: failureMessage(error) };
  } finally {
    // Whatever happened, show the cart the store has now.
    refresh();
  }
}

export async function removeItem(key: string): Promise<CartChangeResult> {
  return setQuantity(key, 0);
}
