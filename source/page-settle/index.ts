import type { Page } from "@playwright/test";
import type { PageSettleOptions } from "@sharadox/test-web-library/page-settle/type";

/** What `settlePage` waits for by default: the page's header and main content hydrated, no announcement bar. */
const HYDRATED = ["header", "main"] as const;

/**
 * Runs in the page: whether its fonts are loaded (they change every size) and every element the selectors find is
 * hydrated by React (it carries React's `__reactProps$…` key). Self-contained, since Playwright sends its source.
 *
 * @example
 * await page.waitForFunction(pageHydrated, ["header", "main"]);
 */
export function pageHydrated(selectors: readonly string[]): boolean {
  const hydrated = (element: Element) => Object.keys(element).some((key) => key.startsWith("__reactProps$"));
  return (
    document.fonts.status === "loaded" &&
    selectors.every((selector) => [...document.querySelectorAll(selector)].every(hydrated))
  );
}

/**
 * Runs in the page: waits two frames (a bar drawn once the page runs comes in the render right after hydration), then
 * until every animation in the bar the selector finds has finished (`null`, or no bar: only the frames).
 * Self-contained, since Playwright sends its source.
 *
 * @example
 * await page.evaluate(announcementEnter, "[data-announcement-bar]");
 */
export async function announcementEnter(selector: string | null): Promise<void> {
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const bar = selector === null ? null : document.querySelector(selector);
  if (bar) await Promise.all(bar.getAnimations({ subtree: true }).map((animation) => animation.finished));
}

/**
 * Waits until a page is ready to be read and used as a visitor would: its fonts loaded, the elements of `hydrated`
 * (the header and the main content by default) hydrated by React, and, when `announcement` names one, the announcement
 * bar's entrance finished (it pushes the header down as it comes in, moving what is measured or clicked). A file
 * (robots.txt, an image) has nothing to settle.
 *
 * @example
 * await page.goto("/en");
 * await settlePage(page, { announcement: "[data-announcement-bar]" });
 */
export async function settlePage(
  page: Page,
  { hydrated = HYDRATED, announcement = null }: PageSettleOptions = {},
): Promise<void> {
  if (!(await page.evaluate(() => document.contentType === "text/html"))) return;
  await page.waitForFunction(pageHydrated, hydrated);
  await page.evaluate(announcementEnter, announcement);
}

/**
 * Makes a page settle (`settlePage`, with the options given) after every navigation it is told to make (`goto`,
 * `reload`), so no test reads or clicks a page still starting. Returns the same page. For pages a test opens itself
 * (`browser.newContext()`); the `test` of `@sharadox/test-web-library/end-to-end-test` does it for its own page when
 * the site sets `pageSettle`.
 *
 * @example
 * const page = settledNavigation(await context.newPage(), { announcement: "[data-announcement-bar]" });
 */
export function settledNavigation(page: Page, options: PageSettleOptions = {}): Page {
  const goto = page.goto.bind(page);
  const reload = page.reload.bind(page);
  page.goto = async (...parameters) => {
    const response = await goto(...parameters);
    await settlePage(page, options);
    return response;
  };
  page.reload = async (...parameters) => {
    const response = await reload(...parameters);
    await settlePage(page, options);
    return response;
  };
  return page;
}
