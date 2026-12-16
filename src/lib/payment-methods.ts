/**
 * The payment methods the storefront can offer: only those that need no card
 * or wallet data from the browser. A store may have many more gateways enabled;
 * anything that is not on this list is never shown and never sent to the store.
 */
export type PaymentMethod = {
  id: string;
  label: string;
  /** Shown next to the option at the checkout. */
  description: string;
  /** Shown on the order confirmation page. */
  instructions: string;
};

const OFFLINE_PAYMENT_METHODS: readonly PaymentMethod[] = [
  {
    id: "bacs",
    label: "Bank transfer",
    description: "Pay by bank transfer after you place the order.",
    instructions:
      "Pay by bank transfer. Use your order number as the payment reference. The shop sends its bank details with the order email and ships your order when the payment arrives.",
  },
  {
    id: "cod",
    label: "Cash on delivery",
    description: "Pay in cash when your order arrives.",
    instructions: "Pay in cash when your order arrives. There is nothing to pay now.",
  },
  {
    id: "cheque",
    label: "Cheque",
    description: "Send a cheque after you place the order.",
    instructions:
      "Send a cheque for the order total and write your order number on the back. The shop ships your order when the cheque has cleared.",
  },
];

/** The store's enabled methods that the storefront supports, in the storefront's order. */
export function supportedPaymentMethods(storeMethodIds: readonly string[]): PaymentMethod[] {
  return OFFLINE_PAYMENT_METHODS.filter((method) => storeMethodIds.includes(method.id));
}

export function findPaymentMethod(id: string | undefined | null): PaymentMethod | undefined {
  return OFFLINE_PAYMENT_METHODS.find((method) => method.id === id);
}
