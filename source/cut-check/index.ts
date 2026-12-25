/**
 * Runs in the page, on a part of it (`main`, a dialog, or `document.body`): what is cut off sideways, in words. Each
 * box (a card, a field, a button) holding more than its own width, whether it clips it or lets it spill, and each
 * element drawn past the container's sides, by its tag, class and widths. Left out, as nothing in them is cut:
 * - what doesn't show (`display: none`, `visibility: hidden`, `hidden`, under 2 px: a visually hidden label);
 * - inline text (it measures no width of its own), and words ended with an ellipsis on purpose (a select's value);
 * - everything inside a box that scrolls sideways on purpose (`overflow-x: auto` or `scroll`: a phone's section menu,
 *   a row of tabs): all of it is a swipe away; the scrolling box itself is checked against its container;
 * - content no one sees yet: a closed disclosure's body (`<details>` without `open`; its summary is checked), inert
 *   content (`inert`), and whatever the browser doesn't render (`checkVisibility()` false: `content-visibility`).
 * Self-contained, since Playwright sends its source.
 *
 * @example
 * expect(await page.locator("main").evaluate(findCutProblems)).toEqual([]);
 */
export function findCutProblems(container: Element): string[] {
  const name = (element: Element) =>
    `<${element.tagName.toLowerCase()}${element.className && typeof element.className === "string" ? ` class="${element.className}"` : ""}>`;
  const box = container.getBoundingClientRect();
  const scrolls = (element: Element) => ["auto", "scroll"].includes(getComputedStyle(element).overflowX);
  // Inside a box that scrolls sideways, below the container: reached by a swipe, never cut.
  const insideScroller = (element: Element) => {
    for (let parent = element.parentElement; parent && parent !== container; parent = parent.parentElement)
      if (scrolls(parent)) return true;
    return false;
  };
  // Not seen yet: a closed disclosure's body (its own summary aside), inert or hidden content, or nothing rendered.
  const unseen = (element: Element) => {
    const closed = element.closest("details:not([open])");
    if (closed && !element.closest("summary")?.parentElement?.isSameNode(closed)) return true;
    if (element.closest("[inert], [hidden]")) return true;
    return element.checkVisibility?.() === false;
  };
  const cut: string[] = [];
  for (const element of Array.from(container.querySelectorAll("*"))) {
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") continue;
    if (insideScroller(element) || unseen(element)) continue;
    const rect = element.getBoundingClientRect();
    // Hidden to the eye (a visually hidden label or input): nothing to cut.
    if (rect.width <= 1 || rect.height <= 1) continue;
    // A box (inline text measures no width of its own) holding more than its width: cut, or spilling out of it. One
    // that scrolls holds more on purpose; one that ends its text with an ellipsis shortens it on purpose, and says so.
    const shortened = style.textOverflow === "ellipsis" && style.overflowX !== "visible";
    if (
      !style.display.startsWith("inline") &&
      !shortened &&
      !scrolls(element) &&
      element.scrollWidth > element.clientWidth + 1
    )
      cut.push(`${name(element)} holds ${element.scrollWidth} px in ${element.clientWidth} px`);
    else if (rect.left < box.left - 1 || rect.right > box.right + 1)
      cut.push(
        `${name(element)} reaches ${Math.round(rect.left - box.left)}–${Math.round(rect.right - box.left)} px of ${Math.round(box.width)} px`,
      );
  }
  return cut;
}
