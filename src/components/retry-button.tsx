"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** Asks the server for the page again. Without scripts it is a link that reloads the page. */
export function RetryButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <a
      className="button"
      href=""
      aria-disabled={pending}
      onClick={(event) => {
        event.preventDefault();
        if (!pending) {
          startTransition(() => router.refresh());
        }
      }}
    >
      {pending ? "Trying again…" : "Try again"}
    </a>
  );
}
