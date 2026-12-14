import { beforeEach, expect, test, vi } from "vitest";
import { assertions, registered } from "@sharadox/test-web-library/test-fixture/playwright";

vi.mock("@playwright/test", () => import("@sharadox/test-web-library/test-fixture/playwright"));
const { describeShareCards } = await import("@sharadox/test-web-library/share-card-suite");

beforeEach(() => {
  registered.length = 0;
  assertions.length = 0;
});

const png = (width: number, height: number) => {
  const header = Buffer.alloc(24);
  header.writeUInt32BE(width, 16);
  header.writeUInt32BE(height, 20);
  return header;
};
const SITEMAP = `<urlset><url><loc>https://example.com/en</loc><xhtml:link href="https://example.com/pt"/></url>
<url><loc>https://example.com/pt/privacy</loc></url></urlset>`;
const head = (card: string) =>
  `<meta property="og:image" content="${card}"/><meta name="twitter:image" content="${card}"/>`;
const PAGES: Record<string, string> = {
  "/en": head("https://example.com/source/share-card/en/index.png"),
  "/pt/privacy": head("https://example.com/source/share-card/pt/privacy/index.png"),
};

const request = () => ({
  get: vi.fn(async (path: string) => ({
    status: () => (path.includes("missing") ? 404 : path.includes("-image") ? 307 : 200),
    headers: () => ({
      "content-type": "image/png",
      location: path.replace(/^\/(\w+)\/.*$/, "/source/share-card/$1/index.png"),
    }),
    text: async () => (path === "/sitemap.xml" ? SITEMAP : (PAGES[path] ?? "")),
    body: async () => png(1200, 630),
  })),
});

test("checks every sitemap page names its own card for Open Graph and Twitter, and that the card is a 1200×630 PNG", async () => {
  describeShareCards({ origin: "https://example.com", locales: ["en", "pt"] });
  expect(registered.map(({ name }) => name)).toHaveLength(2);
  const fixtures = { request: request() };
  await registered[0]!.body(fixtures);
  expect(fixtures.request.get.mock.calls.map(([path]) => path)).toEqual([
    "/sitemap.xml",
    "/en",
    "/source/share-card/en/index.png",
    "/pt/privacy",
    "/source/share-card/pt/privacy/index.png",
    "/source/share-card/en/missing-page/index.png",
  ]);
  for (const card of [
    "https://example.com/source/share-card/en/index.png",
    "https://example.com/source/share-card/pt/privacy/index.png",
  ])
    expect(assertions.filter(({ value }) => value === card)).toHaveLength(2);
  expect(assertions).toContainEqual({ value: [1200, 630], matcher: "toEqual", expected: [[1200, 630]] });
  // Every page's card is its own.
  expect(assertions).toContainEqual({ value: 2, matcher: "toBe", expected: [2] });
  expect(assertions.at(-1)).toMatchObject({ value: 404, matcher: "toBe", expected: [404] });
});

test("checks the old one-card-per-language addresses lead to the home page's card, temporarily", async () => {
  describeShareCards({ origin: "https://example.com", locales: ["en", "pt"] });
  const fixtures = { request: request() };
  await registered[1]!.body(fixtures);
  expect(fixtures.request.get.mock.calls.map(([path]) => path)).toEqual([
    "/en/opengraph-image",
    "/en/twitter-image",
    "/pt/opengraph-image",
    "/pt/twitter-image",
  ]);
  expect(assertions).toContainEqual({ value: 307, matcher: "toBe", expected: [307] });
  expect(assertions).toContainEqual({
    value: "/source/share-card/pt/index.png",
    matcher: "toBe",
    expected: ["/source/share-card/pt/index.png"],
  });
});

test("reads a page without share card tags as having none", async () => {
  describeShareCards({ origin: "https://example.com", locales: ["en"] });
  const get = vi.fn(async (path: string) => ({
    status: () => 200,
    headers: () => ({ "content-type": "image/png" }),
    text: async () => (path === "/sitemap.xml" ? "<loc>https://example.com/en</loc>" : "<html></html>"),
    body: async () => png(1200, 630),
  }));
  await registered[0]!.body({ request: { get } });
  expect(assertions).toContainEqual({
    value: undefined,
    matcher: "toBe",
    expected: ["https://example.com/source/share-card/en/index.png"],
  });
});
