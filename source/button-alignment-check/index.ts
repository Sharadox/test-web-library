/**
 * Runs in the page, on a part of it (`main`, or a card): every two controls of a card (an element marked
 * `data-card`, as the interface's `Card` is) that sit side by side, their heights overlapping, without sharing one
 * center line (within a pixel), in words. Controls are buttons, switches and links drawn as buttons (with a background
 * or an edge); a control's own parts aside, only those that show, and each nested card is checked on its own. Rows
 * apart are fine. Self-contained, since Playwright sends its source.
 *
 * @example
 * expect(await page.locator("main").evaluate(findButtonAlignmentProblems)).toEqual([]);
 */
export function findButtonAlignmentProblems(root: Element): string[] {
  const CONTROL = "button, [role='button'], [role='switch'], a[href]";
  const shows = (element: Element) => {
    const box = element.getBoundingClientRect();
    return (
      box.width > 1 && box.height > 1 && element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    );
  };
  // A link counts when it is drawn as a button: a background or an edge.
  const drawnAsButton = (element: Element) => {
    if (element.tagName !== "A") return true;
    const style = getComputedStyle(element);
    const background = style.backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    const filled = (background[3] ?? 1) > 0;
    const edged = style.borderTopStyle !== "none" && parseFloat(style.borderTopWidth) > 0;
    return filled || edged || /gradient|url\(/.test(style.backgroundImage);
  };
  const name = (element: Element) =>
    element.getAttribute("aria-label") || element.textContent!.trim() || element.tagName.toLowerCase();
  const cards = [...(root.matches("[data-card]") ? [root] : []), ...root.querySelectorAll("[data-card]")];
  const problems: string[] = [];
  for (const card of cards) {
    const controls = [...card.querySelectorAll(CONTROL)].filter(
      (control) =>
        control.closest("[data-card]") === card &&
        !control.parentElement!.closest(CONTROL) &&
        shows(control) &&
        drawnAsButton(control),
    );
    controls.forEach((first, index) => {
      const a = first.getBoundingClientRect();
      for (const second of controls.slice(index + 1)) {
        const b = second.getBoundingClientRect();
        const sideBySide = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
        const [centerA, centerB] = [(a.top + a.bottom) / 2, (b.top + b.bottom) / 2];
        if (sideBySide && Math.abs(centerA - centerB) > 1)
          problems.push(
            `on a card, "${name(first)}" (center ${Math.round(centerA)}) and "${name(second)}" (center ${Math.round(centerB)}) sit side by side off one center line`,
          );
      }
    });
  }
  return problems;
}
