import { expect, test } from "@playwright/test";
import type { BarFitSuiteOptions } from "@sharadox/test-web-library/bar-fit-suite/type";

/** Every 40 pixels from a small phone's 320 to a large screen's 1920. */
export const BAR_FIT_WIDTHS: readonly number[] = Array.from({ length: 41 }, (_, index) => 320 + index * 40);

/**
 * Runs in the page, on the bar (`header`): what is wrong with how it lies on the screen, in words, or nothing. A part
 * that shows (with a size, not hidden, not transparent) and leaves the screen's width, and every two controls (links,
 * buttons, fields, anything focusable; a control's own parts aside) that overlap by more than half a pixel. Parts that
 * only touch, like a lockup drawn in two links, are fine. Self-contained, since Playwright sends its source.
 *
 * @example
 * expect(await page.getByRole("banner").evaluate(findBarProblems)).toEqual([]);
 */
export function findBarProblems(bar: Element): string[] {
  const CONTROL = "a, button, input, select, textarea, [role='button'], [tabindex]";
  const screenWidth = document.documentElement.clientWidth;
  const shows = (element: Element) => {
    const box = element.getBoundingClientRect();
    return (
      box.width > 1 && box.height > 1 && element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    );
  };
  const name = (element: Element) =>
    element.getAttribute("aria-label") ||
    (element.matches(CONTROL) || element.children.length === 0 ? element.textContent!.trim() : "") ||
    [element.tagName.toLowerCase(), ...element.classList].join(".");
  const problems: string[] = [];
  const parts = [...bar.querySelectorAll("*")].filter(shows);
  for (const part of parts) {
    const { left, right } = part.getBoundingClientRect();
    if (left < -0.5 || right > screenWidth + 0.5)
      problems.push(`${name(part)} is off the screen (${Math.round(left)} to ${Math.round(right)} of ${screenWidth})`);
  }
  const controls = parts.filter((part) => part.matches(CONTROL) && !part.parentElement!.closest(CONTROL));
  controls.forEach((first, index) => {
    const a = first.getBoundingClientRect();
    for (const second of controls.slice(index + 1)) {
      const b = second.getBoundingClientRect();
      const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (across > 0.5 && down > 0.5) problems.push(`${name(first)} overlaps ${name(second)}`);
    }
  });
  return problems;
}

/**
 * Registers the tests that a site's bar (the `banner` landmark) fits the screen at every width (`BAR_FIT_WIDTHS` by
 * default), for each page and each of the bar's states: nothing off the screen, no two controls on top of each other
 * (`findBarProblems`). Once alive, the page is resized through every width (the bar follows on its own); and as the
 * server sends it, before its scripts run, the page is loaded at each width with its scripts blocked (its styles
 * load), so the first picture of the bar fits too, not only the one after the page comes alive. Desktop project only:
 * the widths are set here.
 *
 * @example
 * describeBarFit({ paths: ["/en/privacy", "/pt/privacy"], states: [{ name: "signed out" }] });
 */
export function describeBarFit({ paths, states = [{ name: "" }], widths = BAR_FIT_WIDTHS }: BarFitSuiteOptions): void {
  const screen = (width: number) => ({ width, height: 900 });
  const reason = "the widths are set here, once is enough";
  // Every width is a step (a page load, before the scripts run): a minute, and ten seconds a width, however busy the
  // machine.
  const time = 60_000 + widths.length * 10_000;
  for (const path of paths)
    for (const { name, prepare, shown, serverRendered = true } of states) {
      const title = name ? `${path}, ${name}` : path;
      test(`the bar fits at every width (${title})`, async ({ page, isMobile }) => {
        test.skip(isMobile, reason);
        test.setTimeout(time);
        await prepare?.(page);
        await page.setViewportSize(screen(1920));
        await page.goto(path);
        await shown?.(page);
        for (const width of widths) {
          await page.setViewportSize(screen(width));
          await expect
            .poll(() => page.getByRole("banner").evaluate(findBarProblems), { message: `at ${width} pixels` })
            .toEqual([]);
        }
      });
      if (!serverRendered) continue;
      test(`the bar fits at every width before the page's scripts run (${title})`, async ({ page, isMobile }) => {
        test.skip(isMobile, reason);
        test.setTimeout(time);
        await prepare?.(page);
        await page.route(/\/_next\/static\/.*\.js(\?|$)/, (route) => route.abort());
        for (const width of widths) {
          await page.setViewportSize(screen(width));
          await page.goto(path);
          await page.evaluate(() => document.fonts.ready);
          await expect
            .poll(() => page.getByRole("banner").evaluate(findBarProblems), { message: `at ${width} pixels` })
            .toEqual([]);
        }
      });
    }
}
