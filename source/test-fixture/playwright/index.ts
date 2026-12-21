import { vi } from "vitest";

/** A stand-in for @playwright/test: records registered tests and every assertion, so suites can be run on fakes. */
export const registered: { name: string; body: (fixtures: Record<string, unknown>) => Promise<void> }[] = [];
export const assertions: { value: unknown; matcher: string; expected: unknown[] }[] = [];

/** What `test.extend(fixtures)` was given, in order, so a module's fixtures can be run on fakes. */
export const extensions: Record<string, unknown>[] = [];

export const test = Object.assign(
  (name: string, body: (fixtures: Record<string, unknown>) => Promise<void>) => registered.push({ name, body }),
  {
    skip: vi.fn(),
    setTimeout: vi.fn(),
    extend: (fixtures: Record<string, unknown>) => {
      extensions.push(fixtures);
      return test;
    },
  },
);

/** Records `expect(value).matcher(...)` and `expect(value).not.matcher(...)` (as "not.matcher"). */
const expectation = (value: unknown, prefix: string): Record<string, unknown> =>
  new Proxy(
    {},
    {
      get: (_, matcher: string) =>
        matcher === "not"
          ? expectation(value, "not.")
          : (...expected: unknown[]) => {
              assertions.push({ value, matcher: prefix + matcher, expected });
              return Promise.resolve();
            },
    },
  );

/**
 * Playwright's `expect(value, message?)`: the message only labels a failure, so it is left out of the record.
 * `expect.poll(read)` reads the value once and records it as "poll.matcher".
 */
export const expect = Object.assign((value: unknown): Record<string, unknown> => expectation(value, ""), {
  poll: (read: () => unknown): Record<string, unknown> =>
    new Proxy(
      {},
      {
        get:
          (_, matcher: string) =>
          async (...expected: unknown[]) => {
            assertions.push({ value: await read(), matcher: `poll.${matcher}`, expected });
          },
      },
    ),
});

/**
 * A fake page or locator: every method returns another fake, except the ones given in `answers`, which return
 * their value (wrapped in a promise when `async`).
 */
export function fake(answers: Record<string, unknown> = {}): Record<string, unknown> {
  return new Proxy(
    {},
    {
      get: (_, property: string) => {
        if (property === "then") return undefined;
        if (property in answers) return answers[property];
        return vi.fn(() => fake(answers));
      },
    },
  );
}
