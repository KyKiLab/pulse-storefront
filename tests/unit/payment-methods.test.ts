import { describe, expect, it } from "vitest";

import { findPaymentMethod, supportedPaymentMethods } from "@/lib/payment-methods";

const ids = (storeMethods: string[]) => supportedPaymentMethods(storeMethods).map((method) => method.id);

describe("offline payment allowlist", () => {
  it("offers bank transfer, cash on delivery and cheque when the store has them", () => {
    expect(ids(["bacs", "cod", "cheque"])).toEqual(["bacs", "cod", "cheque"]);
  });

  it("offers only bank transfer when the store also has a card gateway", () => {
    expect(ids(["stripe", "bacs"])).toEqual(["bacs"]);
    expect(ids(["woocommerce_payments", "ppcp-gateway", "bacs", "klarna_payments"])).toEqual(["bacs"]);
  });

  it("offers nothing when the store has no offline method", () => {
    expect(ids([])).toEqual([]);
    expect(ids(["stripe", "paypal", "woocommerce_payments"])).toEqual([]);
  });

  it("never offers a method the store has not enabled", () => {
    expect(ids(["cod"])).toEqual(["cod"]);
  });

  it("does not match by prefix or case", () => {
    expect(ids(["bacs_custom", "BACS", "cod2"])).toEqual([]);
  });

  it("gives every method a label and instructions for the confirmation page", () => {
    for (const method of supportedPaymentMethods(["bacs", "cod", "cheque"])) {
      expect(method.label).not.toBe("");
      expect(method.description).not.toBe("");
      expect(method.instructions).not.toBe("");
    }
  });

  it("only finds methods on the allowlist", () => {
    expect(findPaymentMethod("bacs")?.label).toBe("Bank transfer");
    expect(findPaymentMethod("stripe")).toBeUndefined();
    expect(findPaymentMethod("")).toBeUndefined();
    expect(findPaymentMethod(undefined)).toBeUndefined();
  });
});
