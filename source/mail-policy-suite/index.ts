import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { MailPolicySuiteOptions } from "@sharadox/test-web-library/mail-policy-suite/type";

/**
 * Registers the unit tests of an MTA-STS application (mta-sts.<domain>): its policy enforces TLS for the domain's mail
 * servers and is cached for a day, and Vercel serves it as plain text while every other path leads, temporarily, to the
 * domain's site on the same branch: `mta-sts.<domain>` to `https://<domain>`, `development.mta-sts.<domain>` to
 * `https://development.<domain>`, `<feature>.development.mta-sts.<domain>` to `https://<feature>.development.<domain>`.
 *
 * @example
 * describeMailPolicy({ root: new URL("../../", import.meta.url), domain: "sharadox.com", mx: ["mail.protonmail.ch"] });
 */
export function describeMailPolicy({ root, domain, mx }: MailPolicySuiteOptions): void {
  const read = (path: string) => readFileSync(new URL(path, root), "utf8");
  const entries = read("public/.well-known/mta-sts.txt")
    .trim()
    .split("\n")
    .map((line) => line.split(": ") as [string, string]);
  const value = (key: string) => entries.filter(([name]) => name === key).map(([, entry]) => entry);

  test(`the policy enforces TLS for ${domain}'s mail servers`, () => {
    expect(value("version")).toEqual(["STSv1"]);
    expect(value("mode")).toEqual(["enforce"]);
    expect(value("mx")).toEqual([...mx]);
  });

  test("mail servers cache it for one day, so a change reaches them quickly", () => {
    expect(value("max_age")).toEqual(["86400"]);
  });

  test(`Vercel serves the policy as plain text and sends every other path to ${domain}, branch by branch`, () => {
    const configuration = JSON.parse(read("vercel.json")) as {
      outputDirectory: string;
      headers: { source: string; headers: { key: string; value: string }[] }[];
      redirects: Redirect[];
    };
    expect(configuration.outputDirectory).toBe("public");
    expect(configuration.headers[0]!.source).toBe("/.well-known/mta-sts.txt");
    expect(configuration.headers[0]!.headers).toContainEqual({
      key: "Content-Type",
      value: "text/plain; charset=utf-8",
    });
    // Every redirect is temporary.
    for (const redirect of configuration.redirects) expect(redirect.permanent).toBe(false);
    const visit = (host: string, path: string) => redirectOf(configuration.redirects, host, path);
    for (const [branch, site] of [
      ["", domain],
      ["development.", `development.${domain}`],
      ["hero.development.", `hero.development.${domain}`],
    ]) {
      const host = `${branch}mta-sts.${domain}`;
      expect(visit(host, "/.well-known/mta-sts.txt"), host).toBeUndefined();
      expect(visit(host, "/"), host).toBe(`https://${site}`);
      expect(visit(host, "/anything/else"), host).toBe(`https://${site}`);
    }
  });
}

/** A vercel.json redirect: its path pattern, the hosts it applies to (a named capture can name a part) and where it leads. */
interface Redirect {
  source: string;
  destination: string;
  permanent: boolean;
  has?: { type: string; value: string }[];
}

/**
 * Where Vercel sends a request, as it reads vercel.json: the first redirect whose path pattern matches the path and
 * whose host condition matches the whole host, with the host's named captures written into the destination
 * (`:branch`). Undefined when no redirect applies.
 */
function redirectOf(redirects: readonly Redirect[], host: string, path: string): string | undefined {
  for (const redirect of redirects) {
    const pattern = new RegExp(`^${redirect.source.replace("/((?!", "/(?!(?:").replace(").*)", ")).*")}$`);
    if (!pattern.test(path)) continue;
    const condition = redirect.has?.find(({ type }) => type === "host");
    const captures = condition ? new RegExp(`^(?:${condition.value})$`).exec(host) : { groups: undefined };
    if (!captures) continue;
    return Object.entries(captures.groups ?? {}).reduce<string>(
      (destination, [name, value]) => destination.replaceAll(`:${name}`, value),
      redirect.destination,
    );
  }
  return undefined;
}
