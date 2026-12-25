// @vitest-environment happy-dom
import { beforeEach, expect, test } from "vitest";
import { findCutProblems } from "@sharadox/test-web-library/cut-check";

beforeEach(() => {
  document.body.innerHTML = "";
});

/** Gives an element a box at `[left, right]` and its widths: the room it has and what it holds. */
function measure(element: Element, [left, right]: number[], holds = right! - left!, shown = true) {
  element.getBoundingClientRect = () =>
    ({ left, right, top: 0, bottom: 20, width: right! - left!, height: 20 }) as DOMRect;
  Object.defineProperty(element, "clientWidth", { value: right! - left!, configurable: true });
  Object.defineProperty(element, "scrollWidth", { value: holds, configurable: true });
  (element as Element & { checkVisibility: () => boolean }).checkVisibility = () => shown;
  return element;
}

function page(html: string) {
  document.body.innerHTML = `<main>${html}</main>`;
  const main = document.querySelector("main")!;
  measure(main, [0, 390]);
  return main;
}

test("a page whose every box holds its content inside the page has nothing cut", () => {
  const main = page(`<div class="card"><button>Save</button></div>`);
  measure(main.querySelector("div")!, [16, 374]);
  measure(main.querySelector("button")!, [32, 120]);
  expect(findCutProblems(main)).toEqual([]);
});

test("names a box holding more than its width, and an element drawn past the container's sides", () => {
  const main = page(`<div class="card"><button class="wide">Delete Everything</button></div><p>Far</p>`);
  measure(main.querySelector("div")!, [16, 374], 420);
  measure(main.querySelector("button")!, [32, 140]);
  measure(main.querySelector("p")!, [300, 480]);
  expect(findCutProblems(main)).toEqual([
    '<div class="card"> holds 420 px in 358 px',
    "<p> reaches 300–480 px of 390 px",
  ]);
});

test("leaves out what is hidden, what is too small to see, inline text and words ended with an ellipsis on purpose", () => {
  const main = page(
    `<div style="display: none">None</div><div style="visibility: hidden">Hidden</div><label class="hidden">Label</label><span>Inline</span><output style="text-overflow: ellipsis; overflow: hidden">Chosen value</output>`,
  );
  const [none, hidden, label, inline, chosen] = main.children;
  measure(none!, [0, 500], 600);
  measure(hidden!, [0, 500], 600);
  measure(label!, [0, 1], 300);
  measure(inline!, [0, 100], 200);
  inline!.setAttribute("style", "display: inline");
  measure(chosen!, [0, 100], 200);
  expect(findCutProblems(main)).toEqual([]);
});

test("a row that scrolls sideways on purpose (a phone's section menu, a row of tabs) is cut nowhere: everything in it is a swipe away", () => {
  const main = page(
    `<nav class="sections" style="overflow-x: auto"><ul><li><a>Items</a></li><li><a>Warehouses</a></li></ul></nav><div role="tablist" style="overflow-x: scroll"><button>Drafts</button></div>`,
  );
  measure(main.querySelector("nav")!, [16, 374], 493);
  measure(main.querySelector("ul")!, [16, 509]);
  const [first, second] = main.querySelectorAll("li");
  measure(first!, [16, 100]);
  measure(second!, [300, 505]);
  measure(main.querySelector("[role=tablist]")!, [16, 374], 500);
  measure(main.querySelector("[role=tablist] button")!, [300, 480]);
  expect(findCutProblems(main)).toEqual([]);
});

test("a row that only clips (overflow hidden) is still cut", () => {
  const main = page(`<nav style="overflow-x: hidden"><a>Warehouses</a></nav>`);
  measure(main.querySelector("nav")!, [16, 374], 493);
  expect(findCutProblems(main)).toEqual(["<nav> holds 493 px in 358 px"]);
});

test("content no one sees yet is left out: a closed disclosure's body (its summary still checked), inert or hidden content, and what the browser doesn't render", () => {
  const main = page(
    `<details><summary class="summary">More Filters</summary><div class="chips">Chips</div></details><div inert=""><span style="display: block" class="group">Inert</span></div><div hidden=""><p>Hidden</p></div><div class="skipped">Skipped</div><details open=""><summary>Open</summary><div class="body">Body</div></details>`,
  );
  const summary = main.querySelector(".summary")!;
  measure(summary, [16, 200], 250);
  measure(main.querySelector(".chips")!, [16, 20], 130);
  measure(main.querySelector(".group")!, [16, 78], 95);
  measure(main.querySelector("[hidden] p")!, [16, 20], 130);
  measure(main.querySelector(".skipped")!, [16, 20], 130, false);
  measure(main.querySelector(".body")!, [16, 20], 130);
  expect(findCutProblems(main)).toEqual([
    '<summary class="summary"> holds 250 px in 184 px',
    '<div class="body"> holds 130 px in 4 px',
  ]);
});
