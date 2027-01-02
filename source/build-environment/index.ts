import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The variables the build under test was made with: continuous integration builds a site once for its tests and its
 * deploy (git-hub-action-library's build action), keeping them in `.vercel/build.json` beside the build. A preview is
 * built with its branch (`VERCEL_ENV`, `VERCEL_GIT_COMMIT_REF`, …), so its pages carry the branch's own address; a
 * build made on a laptop, or for the tests only, has none (an empty object). Only what the build was made with, never
 * the test server's own environment: the test routes stay closed wherever a Vercel variable is set.
 *
 * @example
 * // The address a page's canonical link names, in any build:
 * describeSearchEngine({ origin: branchAddress("https://sharadox.com", buildEnvironment()), pages, structuredDataTypes });
 */
export function buildEnvironment(root: string = process.cwd()): Record<string, string> {
  const path = join(root, ".vercel/build.json");
  if (!existsSync(path)) return {};
  return (JSON.parse(readFileSync(path, "utf8")) as { environment?: Record<string, string> }).environment ?? {};
}
