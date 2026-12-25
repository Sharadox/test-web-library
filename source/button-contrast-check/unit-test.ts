// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { findButtonContrastProblems } from "@sharadox/test-web-library/button-contrast-check";

beforeEach(() => {
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("style");
  // happy-dom can't compute colors written as `color(srgb …)`, which browsers give for some colors: an element's
  // `data-color` stands for its computed color, written that way.
  const computed = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element) => {
    const style = computed(element);
    const color = element.getAttribute("data-color");
    return color
      ? new Proxy(style, { get: (target, key) => (key === "color" ? color : Reflect.get(target, key)) })
      : style;
  });
});
afterEach(() => vi.restoreAllMocks());

/** Gives every element a size and makes it show (happy-dom lays nothing out). */
function lay(root: Element) {
  for (const element of [root, ...root.querySelectorAll("*")]) {
    element.getBoundingClientRect = () =>
      ({ left: 0, right: 100, top: 0, bottom: 40, width: 100, height: 40 }) as DOMRect;
    (element as Element & { checkVisibility: () => boolean }).checkVisibility = () => !(element as HTMLElement).hidden;
  }
  return root;
}

function page(html: string, body = "background-color: rgb(0, 0, 0)") {
  document.body.setAttribute("style", body);
  document.body.innerHTML = html;
  return lay(document.body);
}

test("buttons whose words stand out from what is behind them pass: filled, outlined, on a gradient, large words at 3:1", () => {
  const body = page(
    `<button style="background-color: rgb(255, 255, 255); color: rgb(0, 0, 0)">Save</button>` +
      `<button style="color: rgb(255, 255, 255)"><span>Edit</span></button>` +
      `<button style="background-image: linear-gradient(90deg, rgb(240, 208, 128), rgb(200, 160, 80)); color: rgb(0, 0, 0)">Book a Visit</button>` +
      `<button style="color: rgb(90, 90, 90); font-size: 24px">Large</button>` +
      `<a href="/x" style="background-color: rgb(255, 255, 255); color: rgb(0, 0, 0)">Download</a>` +
      `<a href="/plain" style="color: rgb(255, 255, 255); background-image: linear-gradient(rgb(255, 255, 255), rgb(255, 255, 255)); background-size: 30% 1px">Plain</a>` +
      `<button disabled style="color: rgb(20, 20, 20)">Disabled</button>` +
      `<button hidden style="color: rgb(0, 0, 0)">Hidden</button>` +
      `<button style="color: rgb(0, 0, 0)" aria-label="Icon"><svg></svg></button>`,
  );
  expect(findButtonContrastProblems(body)).toEqual([]);
});

test("names every button whose words don't reach WCAG AA, with its ratio (the old Download My Data link)", () => {
  const body = page(
    `<div style="background-color: rgb(20, 20, 20)">` +
      `<a href="/download" style="background-color: rgb(240, 208, 128); color: rgb(255, 255, 255)">Download My Data</a>` +
      `<button style="background-color: rgba(255, 255, 255, 0.5)" data-color="color(srgb 1 1 1)">Half</button>` +
      `<button style="background-image: linear-gradient(rgb(0, 0, 0), rgb(255, 255, 255)); color: rgb(0, 0, 0)"><span style="color: rgba(0, 0, 0, 1)">Gradient</span></button>` +
      `</div>`,
  );
  expect(findButtonContrastProblems(body)).toEqual([
    '"Download My Data" 1.50:1 (needs 4.5:1)',
    '"Half" 3.48:1 (needs 4.5:1)',
    '"Gradient" 1.00:1 (needs 4.5:1)',
  ]);
});

test("a picture behind the words can't be measured: left out; with nothing behind, the canvas follows the color scheme", () => {
  const body = page(
    `<button style="background-image: url(a.png); color: rgb(255, 255, 255)">Picture</button>` +
      `<button style="color: rgb(255, 255, 255)">White</button>`,
    "",
  );
  expect(findButtonContrastProblems(body)).toEqual(['"White" 1.00:1 (needs 4.5:1)']);
  document.documentElement.style.colorScheme = "dark";
  expect(findButtonContrastProblems(body)).toEqual([]);
});

test("bold words from 18.66px count as large too", () => {
  const body = page(`<button style="color: rgb(100, 100, 100); font-size: 19px; font-weight: 700">Bold</button>`);
  expect(findButtonContrastProblems(body)).toEqual([]);
});

test("a see-through gradient is blended over what is under it; the root may be the button itself", () => {
  const body = page(
    `<button style="background-color: rgb(255, 255, 255); background-image: linear-gradient(rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.5)); color: rgb(255, 255, 255)">Shade</button>`,
  );
  const button = body.querySelector("button")!;
  expect(findButtonContrastProblems(button)).toEqual(['"Shade" 3.98:1 (needs 4.5:1)']);
});
