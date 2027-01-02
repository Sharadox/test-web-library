# @sharadox/test-web-library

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

## Install

```sh
pnpm add -D @playwright/test @sharadox/test-web-library
```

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

## API

| Import                     | Export                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `…/end-to-end-test`        | `test` and `expect` for a site's browser tests: each page runs its WebGL scenes without drawing them; `test.use({ drawWebGl: true })` keeps the drawing; `pageSettle` (in the configuration's `use`, or `test.use`; off by default) makes the page settle after every `goto` and `reload`                                                                                                                                                                                                                                                                                                                                                               |
| `…/page-settle`            | `settlePage(page, { hydrated?, announcement? })`: waits for the fonts, React's hydration of every element of `hydrated` (`["header", "main"]` by default) and, when `announcement` names it, the announcement bar's entrance; `settledNavigation(page, options?)` makes a page do it after every `goto` and `reload` (pages a test opens itself); `pageHydrated` and `announcementEnter` run in the page                                                                                                                                                                                                                                                |
| `…/web-gl-draw`            | `skipWebGlDraw`, the page-side script (for `page.addInitScript`) that makes WebGL drawing calls do nothing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `…/visual-snapshot`        | `prepareVisualSnapshot(page, url, { time?, step?, drawWebGl? })`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `…/search-engine-suite`    | `describeSearchEngine({ origin, pages, structuredDataTypes, routes? })`, `STANDARD_ROUTES`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `…/share-card-suite`       | `describeShareCards({ origin, alt?, pages? })`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `…/installability-suite`   | `describeInstallability(path)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `…/preference-suite`       | `describeLocaleMemory(options)`, `describeStyleMemory(options)`, `describeConsent(options)`; options in `…/preference-suite/type`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `…/bar-fit-suite`          | `describeBarFit({ paths, states?, widths? })`: the bar (`banner`) at every width from 320 to 1920 (`BAR_FIT_WIDTHS`), per page and state (`{ name, prepare?, shown?, serverRendered? }`), once alive (resized) and as the server sends it (loaded at each width with the page's scripts blocked): nothing off the screen, no two controls overlapping (`findBarProblems`, run in the page)                                                                                                                                                                                                                                                              |
| `…/button-alignment-check` | `findButtonAlignmentProblems(root)`, run in the page (`locator.evaluate`): on every card (`[data-card]`, the interface's `Card`), every two controls side by side (buttons, switches, links drawn as buttons) whose vertical centers differ by more than a pixel, in words; nested cards are checked on their own                                                                                                                                                                                                                                                                                                                                       |
| `…/button-contrast-check`  | `findButtonContrastProblems(root)`, run in the page: every enabled, visible button (and link drawn as one) whose words fall under WCAG AA (4.5:1, 3:1 large) against every background under them, blended down to the first opaque one (a linear gradient by the colors where the words lie on it, placed by its angle, background size and position; other gradients by every color; words painted with a gradient, `background-clip: text`, by its colors; thin underline gradients and pictures left out; the canvas follows `color-scheme`), as `"<words>" <ratio>:1 (needs 4.5:1)`                                                                 |
| `…/button-text-wrap-check` | `findButtonTextWraps(root)`, run in the page: every visible button (and link drawn as one: a background or an edge, not a thin underline gradient) whose words go onto more than one line, as `"<words>" wraps onto <n> lines`; each text node is measured on its own (`Range.getClientRects()`), so a button laid out in two lines of its own on purpose passes; words hidden to the eye, a nested control's words (checked on their own) and cards drawn as links (`data-card`: a tile) are left out                                                                                                                                                  |
| `…/cut-check`              | `findCutProblems(container)`, run in the page: each box holding more than its width and each element drawn past the container's sides, as `<tag class="…"> holds N px in M px` or `reaches A–B px of W px`. Left out: what doesn't show (`display: none`, `visibility: hidden`, `hidden`, 1 px), inline text, words ended with an ellipsis, everything inside a box that scrolls sideways on purpose (`overflow-x: auto`/`scroll`: a phone's section menu, a row of tabs; all a swipe away), and content no one sees yet: a closed `<details>` body (its summary is checked), `inert` content and what the browser doesn't render (`checkVisibility()`) |

The suites that need a clean browser open their own context with empty storage, whatever the project's starting state.

### Also exported

- `…/three-fiber`: a stand-in for `@react-three/fiber` in unit tests: `Canvas` renders a plain element, `useFrame` collects callbacks in `frames` to run by hand, `useThree` gives a renderer with a pixel ratio of 2

Smaller parts, mostly building blocks of the main exports:

- `…/browser-environment`: installBrowserEnvironment(), observers, reportIntersection(element, visible): matchMedia, IntersectionObserver and friends for component tests

## Develop

`pnpm verify` runs formatting, lint, type-check, tests with 100% coverage and the build. Branches follow `<feature>.development` → `development` → `index`, and releases are `v<version>` tags on `index`.

## License

Licença de Código Aberto Sharadox (Sharadox Open Source License), versão 0.3.0. See [LICENSE.md](LICENSE.md): the [Portuguese text](source/license/portuguese.md) is the binding one, the [English translation](source/license/english.md) is for convenience.
