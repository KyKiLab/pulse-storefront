"use client";

import { useEffect } from "react";

/** The last line of defence: an unexpected error never reaches the shopper as a raw message. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="notice-page" aria-labelledby="error-title">
      <h1 id="error-title">Something went wrong</h1>
      <p>The page could not be shown. Please try again in a moment.</p>
      <button className="button" type="button" onClick={() => retry()}>
        Try again
      </button>
    </section>
  );
}
