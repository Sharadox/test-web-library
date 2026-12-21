// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { assertions, fake, registered, test as fakeTest } from "@sharadox/test-web-library/test-fixture/playwright";

vi.mock("@playwright/test", () => import("@sharadox/test-web-library/test-fixture/playwright"));
const { BAR_FIT_WIDTHS, describeBarFit, findBarProblems } = await import("@sharadox/test-web-library/bar-fit-suite");

beforeEach(() => {
  registered.length = 0;
  assertions.length = 0;
  vi.mocked(fakeTest.skip).mockClear();
  document.body.innerHTML = "";
  Object.defineProperty(document, "fonts", { configurable: true, value: { ready: Promise.resolve() } });
});
afterEach(() => vi.unstubAllGlobals());

/** Puts an element at `[left, right]` × `[top, bottom]` on a 1000 px wide screen; hidden when `shown` is false. */
function place(element: Element, [left, right, top, bottom]: number[], shown = true) {
  element.getBoundingClientRect = () =>
    ({ left, right, top, bottom, width: right! - left!, height: bottom! - top! }) as DOMRect;
  (element as Element & { checkVisibility: () => boolean }).checkVisibility = () => shown;
  return element;
}

function bar(html: string) {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1000 });
  document.body.innerHTML = `<header>${html}</header>`;
  return document.querySelector("header")!;
}

test("a bar that fits: every part on the screen, no two controls on top of each other", () => {
  const header = bar(
    `<div><a href="/" aria-label="Home"><svg></svg></a><a href="/x">Account</a><button>Menu</button></div>`,
  );
  const [row, home, icon, account, menu] = header.querySelectorAll("*");
  place(row!, [20, 980, 0, 72]);
  place(home!, [20, 64, 14, 58]);
  place(icon!, [20, 64, 14, 58]);
  // Touching is not overlapping (the lockup's two links).
  place(account!, [64, 140, 14, 58]);
  place(menu!, [936, 980, 14, 58]);
  expect(findBarProblems(header)).toEqual([]);
});

test("names whatever leaves the screen and every two controls that overlap", () => {
  const header = bar(
    `<div class="row  wide"><a href="/" aria-label="Home"></a><nav><a href="/a">Services</a></nav><span tabindex="0">EN</span><button aria-label="Menu"><span></span></button><a href="/b">Book a Visit</a><p></p></div>`,
  );
  const [row, home, nav, services, language, menu, line, book, hidden] = header.querySelectorAll("*");
  place(row!, [20, 1100, 0, 72]);
  place(home!, [-4, 40, 14, 58]);
  place(nav!, [80, 400, 20, 50]);
  place(services!, [80, 200, 20, 50]);
  place(language!, [190, 230, 20, 50]);
  place(menu!, [500, 544, 14, 58]);
  // A control's own parts never count against it.
  place(line!, [510, 534, 30, 31]);
  place(book!, [960, 1100, 14, 58]);
  // Hidden or empty parts don't count.
  place(hidden!, [2000, 2100, 0, 10], false);
  expect(findBarProblems(header)).toEqual([
    "div.row.wide is off the screen (20 to 1100 of 1000)",
    "Home is off the screen (-4 to 40 of 1000)",
    "Book a Visit is off the screen (960 to 1100 of 1000)",
    "Services overlaps EN",
  ]);
});

test("every width from 320 to 1920, every 40", () => {
  expect(BAR_FIT_WIDTHS[0]).toBe(320);
  expect(BAR_FIT_WIDTHS.at(-1)).toBe(1920);
  expect(BAR_FIT_WIDTHS).toHaveLength(41);
});

/** A fake page that records what the suite does with it. */
function page() {
  const route = vi.fn(async () => {});
  const evaluate = vi.fn(async () => []);
  const setViewportSize = vi.fn(async () => {});
  const goto = vi.fn(async () => {});
  const banner = { evaluate };
  return {
    route,
    evaluate,
    setViewportSize,
    goto,
    // What the suite runs in the page itself (waiting for the fonts) runs here.
    page: fake({
      route,
      setViewportSize,
      goto,
      evaluate: async (code: () => unknown) => code(),
      getByRole: () => banner,
    }),
  };
}

test("each page in each state, at every width: once alive (resizing it), and as the server sends it (loading it at each width, without its scripts)", async () => {
  const prepare = vi.fn(async () => {});
  const shown = vi.fn(async () => {});
  describeBarFit({
    paths: ["/en/privacy", "/pt/privacy"],
    states: [{ name: "signed out" }, { name: "signed in", prepare, shown, serverRendered: false }],
    widths: [1280, 320],
  });
  expect(registered.map(({ name }) => name)).toEqual([
    "the bar fits at every width (/en/privacy, signed out)",
    "the bar fits at every width before the page's scripts run (/en/privacy, signed out)",
    "the bar fits at every width (/en/privacy, signed in)",
    "the bar fits at every width (/pt/privacy, signed out)",
    "the bar fits at every width before the page's scripts run (/pt/privacy, signed out)",
    "the bar fits at every width (/pt/privacy, signed in)",
  ]);

  const alive = page();
  await registered[2]!.body({ page: alive.page, isMobile: false });
  expect(fakeTest.skip).toHaveBeenCalledWith(false, expect.any(String));
  // Time for every width, however busy the machine: a minute, and ten seconds a width.
  expect(fakeTest.setTimeout).toHaveBeenLastCalledWith(80_000);
  expect((prepare.mock.calls as unknown[][])[0]![0]).toBe(alive.page);
  expect((shown.mock.calls as unknown[][])[0]![0]).toBe(alive.page);
  expect(alive.goto).toHaveBeenCalledWith("/en/privacy");
  expect(alive.setViewportSize.mock.calls).toEqual([
    [{ width: 1920, height: 900 }],
    [{ width: 1280, height: 900 }],
    [{ width: 320, height: 900 }],
  ]);
  expect(alive.evaluate).toHaveBeenCalledWith(findBarProblems);
  expect(assertions.map(({ matcher, expected }) => [matcher, expected])).toEqual([
    ["poll.toEqual", [[]]],
    ["poll.toEqual", [[]]],
  ]);

  assertions.length = 0;
  const server = page();
  await registered[1]!.body({ page: server.page, isMobile: false });
  // The page's own scripts never load (its styles do).
  const [pattern, abort] = server.route.mock.calls[0] as unknown as [RegExp, (route: unknown) => Promise<void>];
  expect(pattern.test("/_next/static/chunks/0a1b.js")).toBe(true);
  expect(pattern.test("/_next/static/chunks/0a1b.js?dpl=x")).toBe(true);
  expect(pattern.test("/_next/static/chunks/0a1b.css")).toBe(false);
  const route = { abort: vi.fn(async () => {}) };
  await abort(route);
  expect(route.abort).toHaveBeenCalled();
  expect(server.goto.mock.calls).toEqual([["/en/privacy"], ["/en/privacy"]]);
  expect(fakeTest.setTimeout).toHaveBeenLastCalledWith(80_000);
  expect(server.setViewportSize.mock.calls).toEqual([[{ width: 1280, height: 900 }], [{ width: 320, height: 900 }]]);
  expect(assertions.map(({ matcher }) => matcher)).toEqual(["poll.toEqual", "poll.toEqual"]);

  // One screen size is enough: the phone project leaves them.
  await registered[0]!.body({ page: page().page, isMobile: true });
  expect(fakeTest.skip).toHaveBeenLastCalledWith(true, expect.any(String));
});

test("by default the page as it comes, at every width", async () => {
  describeBarFit({ paths: ["/en"] });
  expect(registered.map(({ name }) => name)).toEqual([
    "the bar fits at every width (/en)",
    "the bar fits at every width before the page's scripts run (/en)",
  ]);
  const alive = page();
  await registered[0]!.body({ page: alive.page, isMobile: false });
  expect(alive.setViewportSize).toHaveBeenCalledTimes(42);
  const server = page();
  await registered[1]!.body({ page: server.page, isMobile: false });
  expect(server.goto).toHaveBeenCalledTimes(41);
});
