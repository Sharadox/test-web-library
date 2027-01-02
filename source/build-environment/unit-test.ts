import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { buildEnvironment } from "@sharadox/test-web-library/build-environment";

/** A site's folder, with the build record continuous integration's build keeps (`.vercel/build.json`), if any. */
function site(record?: unknown): string {
  const root = mkdtempSync(join(tmpdir(), "build-environment-"));
  if (record !== undefined) {
    mkdirSync(join(root, ".vercel"));
    writeFileSync(join(root, ".vercel/build.json"), JSON.stringify(record));
  }
  return root;
}

test("gives the variables the tested build was made with: a preview's branch, so tests expect its own address", () => {
  const environment = { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "menu.development" };
  expect(buildEnvironment(site({ buildId: "be751d55bec7-1-1", target: "preview", environment }))).toEqual(environment);
});

test("a build made on a laptop, or for the tests only, was made with none", () => {
  expect(buildEnvironment(site())).toEqual({});
  expect(buildEnvironment(site({ buildId: "x", target: null, environment: {} }))).toEqual({});
  expect(buildEnvironment(site({ buildId: "x" }))).toEqual({});
});

test("reads the current folder by default (Playwright runs in the site's own)", () => {
  expect(buildEnvironment()).toEqual(buildEnvironment(process.cwd()));
});
