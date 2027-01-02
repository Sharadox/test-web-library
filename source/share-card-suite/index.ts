import { expect, test } from "@sharadox/test-web-library/end-to-end-test";
import type { ShareCardSuiteOptions } from "@sharadox/test-web-library/share-card-suite/type";

/** The characters Next.js escapes in an attribute, read back. */
const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#x27;": "'" };

/** A meta tag's content in a page's HTML, by its attribute (`property="og:image"`), read as text, or undefined. */
const metaContent = (html: string, attribute: string) =>
  new RegExp(`<meta ${attribute} content="([^"]+)"`)
    .exec(html)?.[1]
    ?.replace(/&(?:amp|lt|gt|quot|#x27);/g, (entity) => ENTITIES[entity]!);

/** An image's address without the hash Next.js puts after it (`?a1b2…`). */
const withoutHash = (address: string | undefined) => address?.replace(/\?.*$/, "");

/**
 * Registers an end-to-end test that every page in the sitemap has its own share card, the Next.js way: its
 * `og:image` is its own segment's `opengraph-image` file on the site's address (`<origin>/<locale><path>/opengraph-image`,
 * the hash Next.js adds left aside), its `twitter:image` that one or its segment's `twitter-image`, each a 1200×630 PNG
 * at the address the page names, no two pages share one, and each has an alt text, the same for Open Graph and
 * Twitter and in every language (Next.js takes one per file), and the one `alt` gives when given.
 *
 * @example
 * describeShareCards({ origin: "https://sharadox.com", alt: (path) => sitePage("en", path)?.title ?? "Sharadox" });
 */
export function describeShareCards({ origin, alt, pages = (paths) => paths }: ShareCardSuiteOptions): void {
  test("every page in the sitemap has its own share card, a 1200×630 PNG with its alt text", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const paths = pages([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]!).pathname));
    const cards = new Set<string | undefined>();
    const alts = new Map<string, string | undefined>();
    for (const path of paths) {
      const html = await (await request.get(path)).text();
      const card = metaContent(html, 'property="og:image"');
      const twitter = metaContent(html, 'name="twitter:image"');
      const own = `${origin}${path}/opengraph-image`;
      expect(withoutHash(card), path).toBe(own);
      expect([own, `${origin}${path}/twitter-image`], path).toContain(withoutHash(twitter));
      cards.add(withoutHash(card));
      const text = metaContent(html, 'property="og:image:alt"');
      expect(text, path).toBeTruthy();
      expect(metaContent(html, 'name="twitter:image:alt"'), path).toBe(text);
      // The page's address after its locale: every language's page shares one file, and its alt text.
      const page = path.replace(/^\/[^/]+/, "");
      if (alt) expect(text, path).toBe(alt(page));
      if (alts.has(page)) expect(text, path).toBe(alts.get(page));
      else alts.set(page, text);
      for (const image of new Set([card, twitter])) {
        if (!image) continue;
        const address = new URL(image);
        const response = await request.get(`${address.pathname}${address.search}`);
        expect(response.status(), image).toBe(200);
        expect(response.headers()["content-type"], image).toBe("image/png");
        // A PNG's width and height sit at bytes 16 and 20 of its header.
        const png = await response.body();
        expect([png.readUInt32BE(16), png.readUInt32BE(20)], image).toEqual([1200, 630]);
      }
    }
    expect(cards.size).toBe(paths.length);
  });
}
