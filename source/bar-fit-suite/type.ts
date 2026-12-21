import type { Page } from "@playwright/test";

/** One way the bar can look (signed out, signed in…), each tested at every width. */
export interface BarFitState {
  /** In the tests' titles: "signed out", "signed in". */
  name: string;
  /** Runs before the page opens: signing in, or answering a request the bar sends (`page.route`). */
  prepare?: (page: Page) => Promise<unknown>;
  /** Waits until the bar shows this state once the page is open (the Avatar visible, for example). */
  shown?: (page: Page) => Promise<unknown>;
  /**
   * Whether the server's HTML already shows this state, so it is also checked before the page's scripts run (true by
   * default). False for a state the browser fetches itself (the main site's Avatar, read from the account site).
   */
  serverRendered?: boolean;
}

export interface BarFitSuiteOptions {
  /** The pages to open, one per language at least: "/en/privacy", "/pt/privacy". */
  paths: readonly string[];
  /** The bar's states; one, as the page comes, by default. */
  states?: readonly BarFitState[];
  /** The screen widths, in pixels; every 40 from 320 to 1920 by default. */
  widths?: readonly number[];
}
