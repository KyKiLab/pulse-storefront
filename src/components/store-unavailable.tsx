import { RetryButton } from "@/components/retry-button";

/**
 * Shown instead of page content whenever the store cannot be reached or
 * answers with an error. Never a raw error, never an empty catalogue.
 */
export function StoreUnavailable() {
  return (
    <section className="notice-page" aria-labelledby="unavailable-title">
      <meta name="robots" content="noindex" />
      <h1 id="unavailable-title">The shop is temporarily unavailable</h1>
      <p>
        We could not reach the shop just now. Nothing is lost: please try again in a moment.
      </p>
      <RetryButton />
    </section>
  );
}
