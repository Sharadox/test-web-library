import { expect, test, vi } from "vitest";
import { extensions } from "@sharadox/test-web-library/test-fixture/playwright";
import { skipWebGlDraw } from "@sharadox/test-web-library/web-gl-draw";

vi.mock("@playwright/test", () => import("@sharadox/test-web-library/test-fixture/playwright"));
const module = await import("@sharadox/test-web-library/end-to-end-test");

type PageFixture = (
  fixtures: { page: unknown; drawWebGl: boolean },
  use: (page: unknown) => Promise<void>,
) => Promise<void>;

test("gives every test a page whose WebGL scenes run without drawing, unless a test asks for drawWebGl", async () => {
  const fixtures = extensions.at(-1)! as { drawWebGl: [boolean, { option: boolean }]; page: PageFixture };
  expect(fixtures.drawWebGl).toEqual([false, { option: true }]);
  const page = { addInitScript: vi.fn(async () => {}) };
  const use = vi.fn(async () => {});
  await fixtures.page({ page, drawWebGl: false }, use);
  expect(page.addInitScript).toHaveBeenCalledWith(skipWebGlDraw);
  expect(use).toHaveBeenCalledWith(page);
  page.addInitScript.mockClear();
  await fixtures.page({ page, drawWebGl: true }, use);
  expect(page.addInitScript).not.toHaveBeenCalled();
  expect(typeof module.test).toBe("function");
  expect(typeof module.expect).toBe("function");
});

test("settles the page after every goto and reload when a site sets pageSettle (off by default)", async () => {
  const fixtures = extensions.at(-1)! as {
    pageSettle: [unknown, { option: boolean }];
    page: (
      fixtures: { page: unknown; drawWebGl: boolean; pageSettle: unknown },
      use: (page: unknown) => Promise<void>,
    ) => Promise<void>;
  };
  expect(fixtures.pageSettle).toEqual([false, { option: true }]);
  const goto = vi.fn(async () => null);
  const page = { addInitScript: vi.fn(async () => {}), goto, reload: vi.fn(async () => null) };
  const use = vi.fn(async () => {});
  await fixtures.page({ page, drawWebGl: true, pageSettle: false }, use);
  expect(page.goto).toBe(goto);
  const settled = {
    ...page,
    goto,
    evaluate: vi.fn(async () => false),
    waitForFunction: vi.fn(async () => {}),
  };
  await fixtures.page({ page: settled, drawWebGl: true, pageSettle: { hydrated: ["main"] } }, use);
  expect(use).toHaveBeenLastCalledWith(settled);
  expect(settled.goto).not.toBe(goto);
  await settled.goto();
  expect(goto).toHaveBeenCalled();
  // Its content type read, a page that isn't html: nothing more to wait for.
  expect(settled.evaluate).toHaveBeenCalledTimes(1);
});
