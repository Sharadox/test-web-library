// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { findButtonTextWraps } from "@sharadox/test-web-library/button-text-wrap-check";

/** The line tops each text node's words lie on, by its text. */
let lines: Record<string, number[]> = {};

beforeEach(() => {
  document.body.innerHTML = "";
  lines = {};
  vi.spyOn(document, "createRange").mockImplementation(() => {
    let text = "";
    return {
      selectNodeContents: (node: Node) => {
        text = node.textContent!;
      },
      getClientRects: () =>
        (lines[text] ?? [0]).map((top) => ({ top, bottom: top + 16, left: 0, right: 40, width: 40, height: 16 })),
    } as unknown as Range;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Shows an element (or hides it, when `shown` is false). */
function show(element: Element, shown = true, style: Partial<CSSStyleDeclaration> = {}) {
  (element as Element & { checkVisibility: () => boolean }).checkVisibility = () => shown;
  element.getBoundingClientRect = () =>
    ({ left: 0, right: 100, top: 0, bottom: 40, width: 100, height: 40 }) as DOMRect;
  Object.assign((element as HTMLElement).style, style);
  return element;
}

function page(html: string) {
  document.body.innerHTML = `<main>${html}</main>`;
  return document.querySelector("main")!;
}

test("buttons whose words each keep one line have no problem", () => {
  const main = page(`<button><svg></svg><span>Show Locations</span></button><div role="button">Print Labels</div>`);
  main.querySelectorAll("button, [role=button]").forEach((button) => show(button));
  expect(findButtonTextWraps(main)).toEqual([]);
});

test("names every button whose words go onto more than one line (Show Locations on a phone)", () => {
  const main = page(
    `<button><span>Show Locations</span></button><a href="/label" class="drawn">Print Labels</a><button>Fine</button>`,
  );
  const [show1, print, fine] = main.querySelectorAll("button, a");
  show(show1!);
  show(print!, true, { borderTopStyle: "solid", borderTopWidth: "1px" });
  show(fine!);
  show(show1!.querySelector("span")!);
  lines = { "Show Locations": [100, 118], "Print Labels": [100, 100.5, 118, 136] };
  expect(findButtonTextWraps(main)).toEqual([
    '"Show Locations" wraps onto 2 lines',
    '"Print Labels" wraps onto 3 lines',
  ]);
});

test("leaves out hidden buttons, words hidden to the eye, empty text, plain links and a button's own nested controls", () => {
  const main = page(
    `<button class="hidden">Hidden Button</button><button><span class="word">Only Its Name</span><svg></svg></button><button>  </button><a href="/more">Read More About It</a><button><span role="button">Inner Words</span></button>`,
  );
  const [hidden, iconOnly, empty, link, outer] = main.querySelectorAll(":scope > *");
  show(hidden!, false);
  show(iconOnly!);
  show(empty!);
  show(link!);
  show(outer!);
  show(outer!.querySelector("span")!);
  const word = main.querySelector(".word")!;
  word.getBoundingClientRect = () => ({ left: 0, right: 1, top: 0, bottom: 1, width: 1, height: 1 }) as DOMRect;
  lines = {
    "Hidden Button": [0, 20],
    "Only Its Name": [0, 20],
    "Read More About It": [0, 20],
  };
  expect(findButtonTextWraps(main)).toEqual([]);
  lines["Inner Words"] = [0, 20];
  expect(findButtonTextWraps(main)).toEqual(['"Inner Words" wraps onto 2 lines']);
});

test("a link filled like a button counts", () => {
  const main = page(`<a href="/visit">Book a Visit</a>`);
  show(main.querySelector("a")!, true, { backgroundColor: "rgb(200, 160, 80)" });
  lines = { "Book a Visit": [0, 20] };
  expect(findButtonTextWraps(main)).toEqual(['"Book a Visit" wraps onto 2 lines']);
});

test("checks the root itself when it is a button", () => {
  const main = page(`<button>Save Changes</button>`);
  const button = show(main.querySelector("button")!);
  lines = { "Save Changes": [0, 20] };
  expect(findButtonTextWraps(button)).toEqual(['"Save Changes" wraps onto 2 lines']);
});

test("a card drawn as a link (a home's tile, marked data-card) is no button: its running text may take lines", () => {
  const main = page(`<a href="/en/job" data-card=""><span>Sent, waiting for the client's answer</span></a>`);
  const tile = show(main.querySelector("a")!, true, { borderTopStyle: "solid", borderTopWidth: "1px" });
  show(tile.querySelector("span")!);
  lines = { "Sent, waiting for the client's answer": [0, 20] };
  expect(findButtonTextWraps(main)).toEqual([]);
});

test("a link whose only drawing is a thin underline (a table row's name, a gradient 1 px high) is no button", () => {
  const main = page(`<a href="/en/client/1">Maria Fernandes Albuquerque de Sousa Coutinho</a>`);
  show(main.querySelector("a")!, true, {
    backgroundImage: "linear-gradient(rgb(0, 0, 0), rgb(0, 0, 0))",
    backgroundSize: "0% 1px",
  });
  lines = { "Maria Fernandes Albuquerque de Sousa Coutinho": [0, 20] };
  expect(findButtonTextWraps(main)).toEqual([]);
});
