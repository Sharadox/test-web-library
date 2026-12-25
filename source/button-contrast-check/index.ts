/**
 * Runs in the page, on a part of it (`document.body` for the whole page): every button (buttons, `role="button"`, and
 * links drawn as buttons, with a background or an edge) whose words don't stand out from what is behind them by WCAG
 * AA's ratio (4.5:1, 3:1 for large words: 24px, or 18.66px bold), in words with the ratio. What is behind is every
 * background under the words, blended down to the first opaque one (each color of a gradient tried; a thin underline
 * drawn as a gradient is no background; a picture can't be measured, so its words are left out), or the canvas, white
 * unless the page asks for a dark color scheme. Disabled and hidden buttons are left out (WCAG exempts them).
 * Self-contained, since Playwright sends its source.
 *
 * @example
 * expect(await page.locator("body").evaluate(findButtonContrastProblems)).toEqual([]);
 */
export function findButtonContrastProblems(root: Element): string[] {
  const CONTROL = "button, [role='button'], a[href]";
  type Color = [number, number, number, number];
  // A computed color as red, green, blue (0–255) and alpha (0–1), in either form browsers give.
  const parse = (color: string): Color => {
    const [red = 0, green = 0, blue = 0, alpha = 1] = color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    return color.startsWith("color(") ? [red * 255, green * 255, blue * 255, alpha] : [red, green, blue, alpha];
  };
  const over = ([red, green, blue, alpha]: Color, [baseRed, baseGreen, baseBlue]: Color): Color => [
    red * alpha + baseRed * (1 - alpha),
    green * alpha + baseGreen * (1 - alpha),
    blue * alpha + baseBlue * (1 - alpha),
    1,
  ];
  const channel = (value: number) => {
    const share = value / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  };
  const luminance = ([red, green, blue]: Color) =>
    0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
  const ratio = (first: Color, second: Color) => {
    const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a) as [number, number];
    return (light + 0.05) / (dark + 0.05);
  };
  const shows = (element: Element) => {
    const box = element.getBoundingClientRect();
    return (
      box.width > 1 && box.height > 1 && element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    );
  };
  // The backgrounds under an element, from the element down to the first opaque one: each a list of colors (a
  // gradient's), or null when a picture is behind.
  const layers = (element: Element): Color[][] | null => {
    const found: Color[][] = [];
    for (let box: Element | null = element; box; box = box.parentElement) {
      const style = getComputedStyle(box);
      if (/url\(/.test(style.backgroundImage)) return null;
      const thin = style.backgroundSize.split(" ").some((size) => /^[\d.]+px$/.test(size) && parseFloat(size) <= 2);
      if (/gradient/.test(style.backgroundImage) && !thin) {
        const stops = style.backgroundImage.match(/(rgba?|color)\([^)]*\)/g)!.map(parse);
        found.push(stops);
        if (stops.every((stop) => stop[3] >= 1)) return found;
      }
      const color = parse(style.backgroundColor);
      if (color[3] > 0) found.push([color]);
      if (color[3] >= 1) return found;
    }
    const dark = getComputedStyle(document.documentElement).colorScheme.includes("dark");
    found.push([dark ? [0, 0, 0, 1] : [255, 255, 255, 1]]);
    return found;
  };
  const name = (element: Element) => element.textContent!.trim().replace(/\s+/g, " ").slice(0, 40);
  const drawnAsButton = (element: Element) => {
    if (element.tagName !== "A") return true;
    const style = getComputedStyle(element);
    const edged = style.borderTopStyle !== "none" && parseFloat(style.borderTopWidth) > 0;
    return parse(style.backgroundColor)[3] > 0 || edged || /gradient/.test(style.backgroundImage);
  };
  const problems: string[] = [];
  const controls = [...(root.matches(CONTROL) ? [root] : []), ...root.querySelectorAll(CONTROL)].filter(
    (control) =>
      !control.parentElement!.closest(CONTROL) &&
      !(control as HTMLButtonElement).disabled &&
      control.getAttribute("aria-disabled") !== "true" &&
      shows(control) &&
      drawnAsButton(control),
  );
  for (const control of controls) {
    let worst = Infinity;
    let needed = 4.5;
    for (const part of [control, ...control.querySelectorAll("*")]) {
      const own = [...part.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
      if (!own || !shows(part)) continue;
      const behind = layers(part);
      if (!behind) continue;
      // Every background a word may be on, blended from the bottom up.
      let under: Color[] = behind.pop()!;
      for (const layer of behind.reverse()) under = layer.flatMap((color) => under.map((base) => over(color, base)));
      const style = getComputedStyle(part);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      for (const base of under) {
        const value = ratio(over(parse(style.color), base), base);
        const need = large ? 3 : 4.5;
        if (value / need < worst / needed) [worst, needed] = [value, need];
      }
    }
    if (worst < needed) problems.push(`"${name(control)}" ${worst.toFixed(2)}:1 (needs ${needed}:1)`);
  }
  return problems;
}
