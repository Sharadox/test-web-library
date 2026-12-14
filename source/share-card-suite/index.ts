import { expect, test } from "@sharadox/test-web-library/end-to-end-test";
import type { ShareCardSuiteOptions } from "@sharadox/test-web-library/share-card-suite/type";

/** A meta tag's content in a page's HTML, by its attribute (`property="og:image"`), or undefined. */
const metaContent = (html: string, attribute: string) =>
  new RegExp(`<meta ${attribute} content="([^"]+)"`).exec(html)?.[1];

/**
 * Registers end-to-end tests that every page in the sitemap names its own share card
 * (`/source/share-card/<locale><path>/index.png`, metadata-web-library's `shareCardPath`) as its Open Graph and
 * Twitter image, that each card is a 1200×630 PNG and no two pages share one, that a page the site doesn't have has
 * no card, and that the old one-card-per-language addresses lead to the home page's card with a 307.
 *
 * @example
 * describeShareCards({ origin: "https://sharadox.com", locales: ["en", "pt"] });
 */
export function describeShareCards({ origin, locales }: ShareCardSuiteOptions): void {
  test("every page in the sitemap has its own share card, a 1200×630 PNG", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]!).pathname);
    const cards = new Set<string | undefined>();
    for (const path of paths) {
      const [, locale, ...rest] = path.split("/");
      const expected = `${origin}/source/share-card/${locale}${rest.map((segment) => `/${segment}`).join("")}/index.png`;
      const html = await (await request.get(path)).text();
      const card = metaContent(html, 'property="og:image"');
      expect(card, path).toBe(expected);
      expect(metaContent(html, 'name="twitter:image"'), path).toBe(expected);
      cards.add(card);
      const response = await request.get(new URL(expected).pathname);
      expect(response.status(), expected).toBe(200);
      expect(response.headers()["content-type"], expected).toBe("image/png");
      // A PNG's width and height sit at bytes 16 and 20 of its header.
      const png = await response.body();
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], expected).toEqual([1200, 630]);
    }
    expect(cards.size).toBe(paths.length);
    expect((await request.get(`/source/share-card/${locales[0]}/missing-page/index.png`)).status()).toBe(404);
  });

  test("the old one-card-per-language addresses lead to the home page's card, temporarily", async ({ request }) => {
    for (const locale of locales)
      for (const file of ["opengraph-image", "twitter-image"]) {
        const response = await request.get(`/${locale}/${file}`, { maxRedirects: 0 });
        expect(response.status(), file).toBe(307);
        expect(response.headers().location, file).toBe(`/source/share-card/${locale}/index.png`);
      }
  });
}
