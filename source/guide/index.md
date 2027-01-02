[Playwright](https://playwright.dev) helpers and shared end-to-end suites, so every site runs the same checks with one call each:

- **`prepareVisualSnapshot(page, url)`:** a frozen clock, fonts loaded, every reveal-on-scroll triggered and animations settled before a full-page screenshot. WebGL scenes run but don't draw, since snapshots mask their canvases (drawing them in software made a visual test take minutes); `drawWebGl: true` keeps them drawing.
- **`describeSearchEngine`:** every page's language, heading, canonical address, hreflang default, share image, Twitter card, JSON-LD types (a graph or a single node) and whether search engines may index it (`indexable: false` for demos), plus the sitemap, robots and manifest routes (`installable: false` for a site installed through another one: it must have no manifest).
- **`describeShareCards`:** every page in the sitemap has its own share card, the Next.js way: its `og:image` is its own segment's `opengraph-image` file (`<origin>/<locale><path>/opengraph-image`, Next.js's hash left aside), its `twitter:image` that one or the segment's `twitter-image`, each a 1200×630 PNG at the address the page names, no two pages share one, and each has an alt text, the same for Open Graph and Twitter and in every language (Next.js takes one per file), and the one `alt(path)` gives when given; `pages(paths)` keeps the pages to check (every one by default; a sample where many cards are drawn on request).
- **`describeInstallability(path)`:** Chromium reports no installability errors.
- **`describeLocaleMemory`:** `/` follows the browser's language until the visitor picks one, then remembers it.
- **`describeStyleMemory`:** a style group starts on its default and remembers the visitor's choice.
- Both memories take `signIn` (an optional function that signs the fresh browser context in before its first visit, for a site that opens only to signed-in accounts).
- **`describeConsent`:** Deny lasts for the visit, manual choices are kept, and the preferences link reopens the panel.

For Vitest component tests, `installBrowserEnvironment()` adds what happy-dom lacks: intersection and resize observers, media queries, `scrollTo`, and Motion animations that finish at once. `reportIntersection()` marks watched elements as visible.

## Use

```ts
// src/app/[locale]/search-engine-end-to-end-test.ts
import { describeSearchEngine } from "@sharadox/test-web-library/search-engine-suite";

describeSearchEngine({
  origin: "https://sharadox.com",
  structuredDataTypes: ["Organization", "WebSite"],
  pages: [
    { path: "/en", language: "en", heading: "Technologies" },
    { path: "/pt", language: "pt", heading: "Tecnologias" },
  ],
  routes: ["/en/opengraph-image"],
});
```
