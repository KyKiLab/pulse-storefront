import { readFileSync } from "node:fs";

export type Fixture = {
  status: number;
  headers: Record<string, string>;
  body: unknown;
};

/** Loads a recorded Store API answer from tests/fixtures/store-api. */
export function loadFixture(name: string): Fixture {
  const file = new URL(`../fixtures/store-api/${name}.json`, import.meta.url);
  return JSON.parse(readFileSync(file, "utf8")) as Fixture;
}

/** The fixture's body, typed by the caller. */
export function fixtureBody<T>(name: string): T {
  return loadFixture(name).body as T;
}

/** A `fetch` that answers every request with the recorded fixture. */
export function fetchReturning(fixture: Fixture): typeof fetch {
  return async () =>
    new Response(JSON.stringify(fixture.body), {
      status: fixture.status,
      headers: fixture.headers,
    });
}
