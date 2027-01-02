import { expect, test as base } from "@playwright/test";
import { settledNavigation } from "@sharadox/test-web-library/page-settle";
import type { PageSettleOptions } from "@sharadox/test-web-library/page-settle/type";
import { skipWebGlDraw } from "@sharadox/test-web-library/web-gl-draw";

/**
 * Playwright's `test` for Sharadox sites: each test's page runs its WebGL scenes without drawing them
 * (`skipWebGlDraw`), since no browser test compares a scene's pixels and drawing them in software on a runner without
 * a GPU took most of the time. A test about a scene's pixels opts back in with `test.use({ drawWebGl: true })`.
 *
 * A site that sets `pageSettle` (in its Playwright configuration's `use`, or `test.use`) gets a page that settles after
 * every `goto` and `reload` (`settledNavigation`): fonts loaded, the chosen elements hydrated by React (the header and
 * main content by default) and, when named, the announcement bar's entrance finished. Off (`false`) by default.
 *
 * @example
 * import { expect, test } from "@sharadox/test-web-library/end-to-end-test";
 * // playwright.config.ts: use: { ...configuration.use, pageSettle: { announcement: "[data-announcement-bar]" } }
 */
export const test = base.extend<{ drawWebGl: boolean; pageSettle: PageSettleOptions | false }>({
  drawWebGl: [false, { option: true }],
  pageSettle: [false, { option: true }],
  page: async ({ page, drawWebGl, pageSettle }, use) => {
    if (!drawWebGl) await page.addInitScript(skipWebGlDraw);
    await use(pageSettle ? settledNavigation(page, pageSettle) : page);
  },
});

export { expect };
