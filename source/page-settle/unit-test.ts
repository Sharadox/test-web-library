// @vitest-environment happy-dom
import type { Page } from "@playwright/test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { announcementEnter, pageHydrated, settledNavigation, settlePage } from "@sharadox/test-web-library/page-settle";

let fontStatus = "loaded";

beforeEach(() => {
  document.body.innerHTML = "";
  fontStatus = "loaded";
  Object.defineProperty(document, "fonts", {
    value: {
      get status() {
        return fontStatus;
      },
    },
    configurable: true,
  });
  Object.defineProperty(document, "contentType", { value: "text/html", configurable: true });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Marks an element as hydrated the way React does: a `__reactProps$<random>` key on the element. */
const hydrate = (element: Element) => Object.assign(element, { __reactProps$abc123: {} });

/** A page that runs what it is asked to in this document, as Playwright runs it in the browser. */
function fakePage() {
  const calls: string[] = [];
  const page = {
    calls,
    evaluate: vi.fn(async (run: (argument?: unknown) => unknown, argument?: unknown) => run(argument)),
    waitForFunction: vi.fn(async (run: (argument: unknown) => unknown, argument: unknown) => {
      // Polls as Playwright does, until the function says yes.
      for (let tries = 0; tries < 100; tries += 1) {
        if (run(argument)) return;
        await new Promise((done) => setTimeout(done, 1));
      }
      throw new Error("never settled");
    }),
    goto: vi.fn(async (address: string) => {
      calls.push(`goto ${address}`);
      return { address };
    }),
    reload: vi.fn(async () => {
      calls.push("reload");
      return { reloaded: true };
    }),
  };
  return page;
}

test("a page is hydrated once the fonts are loaded and every element the selectors find carries React's props", () => {
  document.body.innerHTML = `<header></header><main></main><footer></footer>`;
  expect(pageHydrated(["header", "main"])).toBe(false);
  hydrate(document.querySelector("header")!);
  expect(pageHydrated(["header", "main"])).toBe(false);
  hydrate(document.querySelector("main")!);
  expect(pageHydrated(["header", "main"])).toBe(true);
  // The footer isn't asked for; once it is, it counts.
  expect(pageHydrated(["header", "main", "footer"])).toBe(false);
  fontStatus = "loading";
  expect(pageHydrated(["header", "main"])).toBe(false);
});

test("a selector that finds nothing holds nothing back", () => {
  expect(pageHydrated(["[data-nothing]"])).toBe(true);
});

test("the announcement bar's entrance: two frames, then every animation in it finished; none asked, only the frames", async () => {
  const frame = vi.spyOn(window, "requestAnimationFrame");
  await announcementEnter(null);
  expect(frame).toHaveBeenCalledTimes(2);
  document.body.innerHTML = `<div data-announcement-bar></div>`;
  let finish = () => {};
  const finished = new Promise<void>((done) => (finish = done));
  const bar = document.querySelector("[data-announcement-bar]")!;
  const animations = vi.fn(() => [{ finished }]);
  Object.assign(bar, { getAnimations: animations });
  let entered = false;
  const waiting = announcementEnter("[data-announcement-bar]").then(() => (entered = true));
  await new Promise((done) => setTimeout(done, 30));
  expect(entered).toBe(false);
  expect(animations).toHaveBeenCalledWith({ subtree: true });
  finish();
  await waiting;
  expect(entered).toBe(true);
  // A page without the bar (closed, or none today) goes on after the frames.
  document.body.innerHTML = "";
  await expect(announcementEnter("[data-announcement-bar]")).resolves.toBeUndefined();
});

test("settlePage waits for the fonts and header and main hydrated by default, and no announcement bar", async () => {
  document.body.innerHTML = `<header></header><main></main>`;
  const page = fakePage();
  setTimeout(() => {
    hydrate(document.querySelector("header")!);
    hydrate(document.querySelector("main")!);
  }, 5);
  await settlePage(page as unknown as Page);
  expect(page.waitForFunction).toHaveBeenCalledWith(pageHydrated, ["header", "main"]);
  expect(page.evaluate).toHaveBeenLastCalledWith(announcementEnter, null);
});

test("settlePage takes the site's own selectors and its announcement bar", async () => {
  document.body.innerHTML = `<nav></nav>`;
  hydrate(document.querySelector("nav")!);
  const page = fakePage();
  await settlePage(page as unknown as Page, { hydrated: ["nav"], announcement: "[data-announcement-bar]" });
  expect(page.waitForFunction).toHaveBeenCalledWith(pageHydrated, ["nav"]);
  expect(page.evaluate).toHaveBeenLastCalledWith(announcementEnter, "[data-announcement-bar]");
});

test("a file (robots.txt, an image) has nothing to settle", async () => {
  Object.defineProperty(document, "contentType", { value: "text/plain", configurable: true });
  const page = fakePage();
  await settlePage(page as unknown as Page);
  expect(page.waitForFunction).not.toHaveBeenCalled();
  expect(page.evaluate).toHaveBeenCalledTimes(1);
});

test("settledNavigation settles the page after every goto and reload, with the options given, and keeps the answers", async () => {
  document.body.innerHTML = `<main></main>`;
  hydrate(document.querySelector("main")!);
  const page = fakePage();
  const goto = page.goto;
  const reload = page.reload;
  const settled = settledNavigation(page as unknown as Page, { hydrated: ["main"] });
  expect(settled).toBe(page);
  expect(await settled.goto("/en")).toEqual({ address: "/en" });
  expect(goto).toHaveBeenCalledWith("/en");
  expect(page.waitForFunction).toHaveBeenCalledTimes(1);
  expect(page.waitForFunction).toHaveBeenLastCalledWith(pageHydrated, ["main"]);
  expect(await settled.reload()).toEqual({ reloaded: true });
  expect(reload).toHaveBeenCalled();
  expect(page.waitForFunction).toHaveBeenCalledTimes(2);
});
