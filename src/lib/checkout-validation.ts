import type { CheckoutAddress } from "@/lib/cart-model";
import { isCountryCode } from "@/lib/countries";

export type CheckoutField = keyof CheckoutAddress;
export type CheckoutErrors = Partial<Record<CheckoutField, string>>;

export const CHECKOUT_FIELDS: readonly CheckoutField[] = [
  "email",
  "firstName",
  "lastName",
  "address",
  "city",
  "postcode",
  "country",
];

// Something before the @, a dot somewhere after it, no spaces. The store does the real check.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const REQUIRED_MESSAGE: Record<CheckoutField, string> = {
  email: "Enter your email address.",
  firstName: "Enter your first name.",
  lastName: "Enter your last name.",
  address: "Enter your street address.",
  city: "Enter your town or city.",
  postcode: "Enter your postcode.",
  country: "Choose your country.",
};

/**
 * Checks the checkout details before they are sent. This runs in the browser to
 * give quick feedback and again on the server. It is a convenience only: the
 * store checks the order itself and has the final say.
 */
export function validateCheckout(values: CheckoutAddress): CheckoutErrors {
  const errors: CheckoutErrors = {};

  for (const field of CHECKOUT_FIELDS) {
    if (!values[field].trim()) {
      errors[field] = REQUIRED_MESSAGE[field];
    }
  }

  if (!errors.email && !EMAIL.test(values.email.trim())) {
    errors.email = "Enter a valid email address, like name@example.com.";
  }
  if (!errors.country && !isCountryCode(values.country)) {
    errors.country = "Choose a country from the list.";
  }

  return errors;
}

export function isValidEmail(email: string): boolean {
  return EMAIL.test(email.trim());
}

/** Reads the checkout fields from a submitted form, trimmed. */
export function addressFromForm(formData: FormData): CheckoutAddress {
  const read = (field: CheckoutField): string => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim().slice(0, 200) : "";
  };
  return {
    email: read("email"),
    firstName: read("firstName"),
    lastName: read("lastName"),
    address: read("address"),
    city: read("city"),
    postcode: read("postcode"),
    country: read("country").toUpperCase(),
  };
}
