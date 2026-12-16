import { describe, expect, it } from "vitest";

import type { CheckoutAddress } from "@/lib/cart-model";
import { addressFromForm, validateCheckout } from "@/lib/checkout-validation";

const VALID: CheckoutAddress = {
  email: "ada@example.test",
  firstName: "Ada",
  lastName: "Lovelace",
  address: "1 Main St",
  city: "London",
  postcode: "SW1A 1AA",
  country: "GB",
};

describe("checkout validation", () => {
  it("accepts complete details", () => {
    expect(validateCheckout(VALID)).toEqual({});
  });

  it('reports "kate@" as an invalid email, next to the email field only', () => {
    expect(validateCheckout({ ...VALID, email: "kate@" })).toEqual({
      email: "Enter a valid email address, like name@example.com.",
    });
  });

  it.each(["kate", "kate@example", "kate @example.com", "@example.com"])(
    "rejects the email %j",
    (email) => {
      expect(validateCheckout({ ...VALID, email }).email).toBeDefined();
    },
  );

  it("reports every missing field", () => {
    const errors = validateCheckout({
      email: "",
      firstName: " ",
      lastName: "",
      address: "",
      city: "",
      postcode: "",
      country: "",
    });
    expect(Object.keys(errors).sort()).toEqual(
      ["address", "city", "country", "email", "firstName", "lastName", "postcode"].sort(),
    );
    expect(errors.email).toBe("Enter your email address.");
    expect(errors.country).toBe("Choose your country.");
  });

  it("only accepts countries from the list", () => {
    expect(validateCheckout({ ...VALID, country: "XX" }).country).toBe("Choose a country from the list.");
  });

  it("reads and trims the fields of a submitted form", () => {
    const form = new FormData();
    form.set("email", "  ada@example.test ");
    form.set("firstName", "Ada");
    form.set("lastName", "Lovelace");
    form.set("address", "1 Main St");
    form.set("city", "London");
    form.set("postcode", "SW1A 1AA");
    form.set("country", "gb");
    expect(addressFromForm(form)).toEqual(VALID);
  });
});
