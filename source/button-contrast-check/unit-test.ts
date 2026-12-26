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

test("words painted with a gradient (background-clip: text) are measured by its colors, against what is behind the button", () => {
  const body = page(
    `<a href="/en" style="color: rgba(0, 0, 0, 0); background-image: linear-gradient(115deg, rgb(201, 162, 78) 0%, rgb(246, 227, 168) 100%); background-clip: text; border: 1px solid rgb(201, 162, 78)">EN</a>` +
      `<a href="/pt" style="color: rgba(0, 0, 0, 0); background-image: linear-gradient(rgb(20, 20, 20), rgb(30, 30, 30)); background-clip: text; border: 1px solid rgb(20, 20, 20)">PT</a>`,
  );
  expect(findButtonContrastProblems(body)).toEqual(['"PT" 1.14:1 (needs 4.5:1)']);
});

test("only the part of a gradient behind the words counts: a wide gradient slid to show its light end passes, its dark end fails", () => {
  const button = (position: string) =>
    `<button style="background-image: linear-gradient(90deg, rgb(0, 0, 0) 0%, rgb(255, 255, 255) 50%, rgb(255, 255, 255) 100%); background-size: 220% 100%; background-position: ${position}; color: rgb(0, 0, 0)"><span>Book</span></button>`;
  const body = page(button("100% 50%") + button("0% 50%"));
  // The words sit from 20 to 80 of the button's 100 pixels.
  for (const words of body.querySelectorAll("span"))
    words.getBoundingClientRect = () =>
      ({ left: 20, right: 80, top: 10, bottom: 30, width: 60, height: 20 }) as DOMRect;
  expect(findButtonContrastProblems(body)).toEqual(['"Book" 1.55:1 (needs 4.5:1)']);
});

test("gradients by keyword and in pixels are placed too (the words on the 200 px image's light half pass); past the last stop it keeps its color; any other gradient counts whole", () => {
  const body = page(
    `<button style="background-image: radial-gradient(circle, rgb(0, 0, 0), rgb(255, 255, 255)); color: rgb(0, 0, 0)">Radial</button>` +
      `<button style="background-image: linear-gradient(to right, rgb(255, 255, 255) 20%, rgb(0, 0, 0) 80%); background-size: 200px 40px; background-position: 0px 0px; color: rgb(0, 0, 0)">Pixels</button>` +
      `<button style="background-image: linear-gradient(to left, rgb(0, 0, 0) 0%, rgb(0, 0, 0) 30%); color: rgb(255, 255, 255)">Past</button>`,
  );
  expect(findButtonContrastProblems(body)).toEqual(['"Radial" 1.00:1 (needs 4.5:1)']);
});
