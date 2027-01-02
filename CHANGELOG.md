# Changelog

What changed in each version of `@sharadox/test-web-library`, newest first.

## 0.18.0

page-settle: settlePage and settledNavigation wait for the fonts, React's hydration of the chosen elements (header and main by default) and, when named, the announcement bar's entrance, after every goto and reload; the end-to-end test's pageSettle option (off by default) gives every test's page that settling. build-environment: buildEnvironment gives the variables the build under test was made with (continuous integration's one build per run keeps them in `.vercel/build.json`), so a test expects a preview's own branch address (`branchAddress(origin, buildEnvironment())`); a laptop's build has none.

## 0.17.0

describeShareCards takes pages(paths): the sitemap's pages to check, every one by default (a site drawing many cards on request checks a sample).

## 0.16.0

describeLocaleMemory and describeStyleMemory take signIn: signs the fresh browser context in before its first visit (for a site closed to signed-out visitors).

## 0.15.1

findButtonTextWraps leaves out cards drawn as links (data-card: a home's tile, whose running text may take lines) and links whose only drawing is a thin underline gradient (a table row's name).

## 0.15.0

Two new in-page browser checks: findCutProblems (cut-check), what is cut off sideways, leaving out boxes that scroll sideways on purpose and content no one sees yet (a closed disclosure, inert or hidden content); and findButtonTextWraps (button-text-wrap-check), every button whose words go onto more than one line.

## 0.14.1

findButtonContrastProblems measures a linear gradient where the words lie on it (angle, background size and position), and words painted with a gradient (background-clip: text) by its colors.

## 0.14.0

Two in-page checks: findButtonAlignmentProblems (a card's buttons side by side share one center line) and findButtonContrastProblems (every button's words pass WCAG AA against what is behind them).

## 0.13.2

Uses web-library 0.12.1-development.75, so the Luis Pires Decor sites install one copy of it.

## 0.13.1

bar-fit-suite gives each test a minute and ten seconds a width, so a busy runner loading the page at every width doesn't time out.

## 0.13.0

bar-fit-suite: describeBarFit checks a site's bar at every width from 320 to 1920, per page and state, alive and as the server sends it (scripts blocked): nothing off the screen, no two controls overlapping (findBarProblems).

## 0.12.0

share-card-suite: describeShareCards checks every sitemap page has its own 1200×630 share card, the Next.js way: its og:image its own segment's opengraph-image file (Next.js's hash left aside), its twitter:image that one or the segment's twitter-image, each loading at the address the page names, with an alt text the same for Open Graph and Twitter and in every language, and the one `alt(path)` gives. Unreleased, this replaces the first draft of 0.12.0, which checked cards under /source/share-card/ and the old addresses' redirects: the `locales` option is gone.

## 0.11.0

Actions named by their verb: the export path `web-gl-drawing` is now `web-gl-draw`, and `skipWebGlDrawing` is `skipWebGlDraw`.

## 0.10.1

Examples and tests use the bare `<html lang>` tags sites now have (`pt`, `en`).

## 0.10.0

`describeMailPolicy` checks that every other path leads to the domain's site on the same branch (`mta-sts.<domain>` → `https://<domain>`, `development.mta-sts.<domain>` → `https://development.<domain>`, `<feature>.development.mta-sts.<domain>` → `https://<feature>.development.<domain>`), through vercel.json host conditions with a named capture, every redirect temporary. The license moves to the hub layout (`LICENSE.md`, texts in `source/license/`).

## 0.9.3

`describeSearchEngine` takes `installable: false` for a site installed through another one: it then checks the site has no manifest.

## 0.9.2

Workflows from git-hub-action-library v0.2.2: npm Trusted Publishing only

## 0.9.1

Tested with motion 14 and vitest-configuration-web-library 0.2.1 (no change to the package).

## 0.9.0

`end-to-end-test`: `test` and `expect` whose pages run WebGL scenes without drawing them (no browser test compares a scene's pixels; drawing them in software took most of the time); `test.use({ drawWebGl: true })` keeps it. Every suite here uses it. `web-gl-drawing`: the shared page-side script, also used by `prepareVisualSnapshot`.

## 0.8.0

Visual snapshots skip WebGL drawing by default (`drawWebGl` keeps it): the canvases are masked anyway, and drawing them in software on a runner without a GPU made each visual test take minutes (Luis Pires Decor's home: 5.6 minutes to 13 seconds, same screenshot).

## 0.7.0

`mail-policy-suite`: `describeMailPolicy({ root, domain, mx })`, the unit tests every MTA-STS application wrote on its own: the policy enforces TLS for the domain's mail servers for a day, and Vercel serves it as plain text and sends every other path to the domain, temporarily.

## 0.6.0

- `logo-suite`: `describeLogoBackToTop({ path, prepare? })`, that the home page's logo glides back to the top without reloading.
- `consumer-notice-suite`: `describeConsumerNotices(path)`, that the footer carries the complaints book and the dispute resolution center.
- The Playwright stand-in supports `expect.poll`.

## 0.5.0

- `social-image-suite`: `describeSocialImages({ locales, images })`, the end-to-end check every site ran on its own: each social image served in every language as a PNG of its size, other names not found.
- The Playwright stand-in's `expect(value, message)` ignores the message, as Playwright only uses it to label a failure (it used to be read as part of the matcher's name).

## 0.4.0

three-fiber: the @react-three/fiber stand-in globe-web-library and luis-pires-decor-web-library each kept as a test fixture; react is an optional peer

## 0.3.3

- Workflows from the shared source (#14)
- Workflows from the shared source (#15)
- Latest Sharadox libraries: web-library ^0.8.0 (#17)

## 0.3.2

DescribeLocaleMemory waits for each page to load, with 15 seconds per step, so a busy machine (CI) no longer fails it now and then

## 0.3.1

- American English; engines follows the Node.js LTS (#5)

## 0.3.0

- Search engine suite: single JSON-LD nodes and demos (0.3.0) (#3)

## 0.2.0

- Browser environment for Vitest component tests (0.2.0) (#1)

## 0.1.0

- Start test-web-library (0.1.0)
