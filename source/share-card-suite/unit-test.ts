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
<url><loc>https://example.com/en/privacy</loc></url><url><loc>https://example.com/pt/privacy</loc></url></urlset>`;
/** A page's head as Next.js writes it: its card's address with the file's hash, and the card's alt text. */
const head = (card: string, alt: string, twitter = card) =>
  `<meta property="og:image" content="${card}"/><meta property="og:image:alt" content="${alt}"/>` +
  `<meta name="twitter:image" content="${twitter}"/><meta name="twitter:image:alt" content="${alt}"/>`;
const PAGES: Record<string, string> = {
  "/en": head(
    "https://example.com/en/opengraph-image?a1b2",
    "Example &amp; Co",
    "https://example.com/en/twitter-image?c3d4",
  ),
  "/en/privacy": head("https://example.com/en/privacy/opengraph-image?e5f6", "Privacy Policy"),
  "/pt/privacy": head("https://example.com/pt/privacy/opengraph-image?e5f6", "Privacy Policy"),
};

const request = (pages = PAGES) => ({
  get: vi.fn(async (path: string) => ({
    status: () => 200,
    headers: () => ({ "content-type": "image/png" }),
    text: async () => (path === "/sitemap.xml" ? SITEMAP : (pages[path] ?? "")),
    body: async () => png(1200, 630),
  })),
});

test("checks every sitemap page has its own opengraph-image for Open Graph and Twitter, a 1200×630 PNG", async () => {
  describeShareCards({ origin: "https://example.com" });
  expect(registered.map(({ name }) => name)).toHaveLength(1);
  const fixtures = { request: request() };
  await registered[0]!.body(fixtures);
  // Each card is loaded at the address the page names, its hash included; the home page's Twitter card too.
  expect(fixtures.request.get.mock.calls.map(([path]) => path)).toEqual([
    "/sitemap.xml",
    "/en",
    "/en/opengraph-image?a1b2",
    "/en/twitter-image?c3d4",
    "/en/privacy",
    "/en/privacy/opengraph-image?e5f6",
    "/pt/privacy",
    "/pt/privacy/opengraph-image?e5f6",
  ]);
  expect(assertions).toContainEqual({
    value: "https://example.com/pt/privacy/opengraph-image",
    matcher: "toBe",
    expected: ["https://example.com/pt/privacy/opengraph-image"],
  });
  expect(assertions).toContainEqual({
    value: ["https://example.com/en/opengraph-image", "https://example.com/en/twitter-image"],
    matcher: "toContain",
    expected: ["https://example.com/en/twitter-image"],
  });
  expect(assertions).toContainEqual({ value: [1200, 630], matcher: "toEqual", expected: [[1200, 630]] });
  expect(assertions).toContainEqual({ value: "image/png", matcher: "toBe", expected: ["image/png"] });
  // The alt text, read as text, the same for Open Graph and Twitter, and the same in every language (one per file).
  expect(assertions).toContainEqual({ value: "Example & Co", matcher: "toBe", expected: ["Example & Co"] });
  expect(assertions).toContainEqual({ value: "Privacy Policy", matcher: "toBe", expected: ["Privacy Policy"] });
  // Every page's card is its own.
  expect(assertions.at(-1)).toEqual({ value: 3, matcher: "toBe", expected: [3] });
});

test("checks each page's alt text against the one given", async () => {
  describeShareCards({ origin: "https://example.com", alt: (path) => (path ? "Privacy" : "Example & Co") });
  await registered[0]!.body({ request: request() });
  expect(assertions).toContainEqual({ value: "Privacy Policy", matcher: "toBe", expected: ["Privacy"] });
  expect(assertions).toContainEqual({ value: "Example & Co", matcher: "toBe", expected: ["Example & Co"] });
});

test("reads a page without share card tags as having none", async () => {
  describeShareCards({ origin: "https://example.com" });
  const fixtures = { request: request({}) };
  await registered[0]!.body(fixtures);
  expect(fixtures.request.get.mock.calls.map(([path]) => path)).toEqual([
    "/sitemap.xml",
    "/en",
    "/en/privacy",
    "/pt/privacy",
  ]);
  expect(assertions).toContainEqual({
    value: undefined,
    matcher: "toBe",
    expected: ["https://example.com/en/opengraph-image"],
  });
  expect(assertions).toContainEqual({ value: undefined, matcher: "toBeTruthy", expected: [] });
});

test("checks only the pages `pages` keeps of the sitemap's (a site drawing many cards on request checks a sample)", async () => {
  describeShareCards({
    origin: "https://example.com",
    pages: (paths) => paths.filter((path) => path !== "/pt/privacy"),
  });
  const fixtures = { request: request() };
  await registered[0]!.body(fixtures);
  expect(fixtures.request.get.mock.calls.map(([path]) => path)).not.toContain("/pt/privacy");
  expect(fixtures.request.get.mock.calls.map(([path]) => path)).toContain("/en/privacy");
  // Every page checked has its own card.
  expect(assertions.at(-1)).toEqual({ value: 2, matcher: "toBe", expected: [2] });
});
