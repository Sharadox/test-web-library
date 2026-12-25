/**
 * Runs in the page, on a part of it (`document.body` for the whole page): every button (buttons, `role="button"`,
 * and links drawn as buttons, with a background or an edge) whose words go onto more than one line, in words with the
 * number of lines. A button's words always keep one line: when they don't fit, the button shows only its icon (the
 * interface's `ButtonGroup`), its words staying its name and its tip. Each text node of a button is measured on its
 * own (its line boxes, `Range.getClientRects()`), so a button laid out on purpose in two lines of their own (a name
 * over an email) is fine while either one wrapping is not. Hidden buttons, words hidden to the eye (a visually
 * hidden name, 1 px) and a button's own nested controls are left out (each nested control is checked on its own), and
 * so is a card drawn as a link (marked `data-card`: a home's tile, whose running text may take lines).
 * Self-contained, since Playwright sends its source.
 *
 * @example
 * expect(await page.locator("body").evaluate(findButtonTextWraps)).toEqual([]);
 */
export function findButtonTextWraps(root: Element): string[] {
  const CONTROL = "button, [role='button'], a[href]";
  // A link counts when it is drawn as a button: a background or an edge (a thin underline drawn as a gradient, 2 px
  // or less, is no background).
  const drawnAsButton = (element: Element) => {
    if (element.tagName !== "A") return true;
    const style = getComputedStyle(element);
    const background = style.backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    const filled = (background[3] ?? 1) > 0;
    const edged = style.borderTopStyle !== "none" && parseFloat(style.borderTopWidth) > 0;
    const thin = style.backgroundSize.split(" ").some((size) => /^[\d.]+px$/.test(size) && parseFloat(size) <= 2);
    return filled || edged || (/gradient|url\(/.test(style.backgroundImage) && !thin);
  };
  const controls = [...(root.matches(CONTROL) ? [root] : []), ...root.querySelectorAll(CONTROL)].filter(
    (control) =>
      !control.matches("[data-card]") &&
      control.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      drawnAsButton(control),
  );
  const problems: string[] = [];
  for (const control of controls) {
    const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const words = node.textContent!.trim();
      const parent = node.parentElement!;
      // Another control's words (a nested one) are checked with it.
      if (!words || parent.closest(CONTROL) !== control) continue;
      const box = parent.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      // One line per distinct top (a pixel apart or more: a line box's fragments share one).
      const tops: number[] = [];
      for (const rect of Array.from(range.getClientRects()))
        if (rect.height > 0 && tops.every((top) => Math.abs(top - rect.top) >= 1)) tops.push(rect.top);
      if (tops.length > 1) problems.push(`"${words}" wraps onto ${tops.length} lines`);
    }
  }
  return problems;
}
