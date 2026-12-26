// @vitest-environment happy-dom
import { beforeEach, expect, test } from "vitest";
import { findButtonAlignmentProblems } from "@sharadox/test-web-library/button-alignment-check";

beforeEach(() => {
  document.body.innerHTML = "";
});

/** Puts an element at `[left, right]` × `[top, bottom]`; hidden when `shown` is false. */
function place(element: Element, [left, right, top, bottom]: number[], shown = true) {
  element.getBoundingClientRect = () =>
    ({ left, right, top, bottom, width: right! - left!, height: bottom! - top! }) as DOMRect;
  (element as Element & { checkVisibility: () => boolean }).checkVisibility = () => shown;
  return element;
}

function page(html: string) {
  document.body.innerHTML = `<main>${html}</main>`;
  return document.querySelector("main")!;
}

test("a card whose buttons side by side share one center line has no problem; rows apart are fine", () => {
  const main = page(
    `<div data-card=""><button>Delete</button><button>Edit</button><button>Add</button><span>Text</span></div>`,
  );
  const [remove, edit, add, text] = main.querySelectorAll("button, span");
  place(remove!, [800, 900, 100, 140]);
  // A smaller button, centered on the same line (120).
  place(edit!, [910, 990, 108, 132]);
  // Another row, under them.
  place(add!, [800, 900, 160, 200]);
  place(text!, [0, 700, 100, 300]);
  expect(findButtonAlignmentProblems(main)).toEqual([]);
});

test("names every two controls side by side on a card whose centers differ (the Access card's Edit and Delete)", () => {
  const main = page(
    `<section data-card=""><div><button aria-label="Edit Type">Edit</button></div><div><button>Delete</button></div><div role="switch" aria-label="Bell"></div></section>`,
  );
  const [edit, remove, bell] = main.querySelectorAll("button, [role=switch]");
  place(edit!, [927, 1041, 427, 475]);
  place(remove!, [1058, 1195, 465, 513]);
  // Far below both: not side by side.
  place(bell!, [900, 940, 600, 620]);
  expect(findButtonAlignmentProblems(main)).toEqual([
    'on a card, "Edit Type" (center 451) and "Delete" (center 489) sit side by side off one center line',
  ]);
});

test("only the controls of the same card are compared: a nested card's, hidden ones and inner parts are left out", () => {
  const main = page(
    `<div data-card=""><button>Edit</button><button>Hidden</button><div data-card=""><button>Remove</button></div><button><span role="button">Inner</span>Outer</button></div>`,
  );
  const [edit, hidden, nested, inner, outer] = [
    ...main.querySelectorAll("button"),
    main.querySelector("[role=button]")!,
  ].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  place(edit!, [800, 900, 100, 140]);
  place(hidden!, [600, 700, 110, 150], false);
  // In its own card, side by side but off center: the nested card is checked on its own, alone in it.
  place(nested!, [500, 580, 125, 145]);
  place(inner!, [300, 340, 112, 128]);
  place(outer!, [300, 400, 100, 140]);
  expect(findButtonAlignmentProblems(main)).toEqual([]);
});

test("links drawn as buttons count, plain links in text don't; the root itself may be the card", () => {
  document.body.innerHTML = `<div data-card=""><a href="/a" style="background-color: rgb(1, 2, 3)">Download</a><a href="/b">Rules</a><a href="/c" style="border: 1px solid rgb(0, 0, 0)">Edit</a></div>`;
  const card = document.querySelector("[data-card]")!;
  const [download, rules, edit] = card.querySelectorAll("a");
  place(download!, [800, 900, 100, 140]);
  place(rules!, [600, 640, 90, 110]);
  place(edit!, [910, 990, 110, 150]);
  expect(findButtonAlignmentProblems(card)).toEqual([
    'on a card, "Download" (center 120) and "Edit" (center 130) sit side by side off one center line',
  ]);
});

test("a control without words is named by its kind", () => {
  const main = page(`<div data-card=""><button></button><div role="switch"></div></div>`);
  const [button, toggle] = main.querySelectorAll("button, [role=switch]");
  place(button!, [800, 840, 100, 140]);
  place(toggle!, [850, 890, 104, 124]);
  expect(findButtonAlignmentProblems(main)).toEqual([
    'on a card, "button" (center 120) and "div" (center 114) sit side by side off one center line',
  ]);
});
