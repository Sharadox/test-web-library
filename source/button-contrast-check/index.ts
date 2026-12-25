/**
 * Runs in the page, on a part of it (`document.body` for the whole page): every button (buttons, `role="button"`, and
 * links drawn as buttons, with a background or an edge) whose words don't stand out from what is behind them by WCAG
 * AA's ratio (4.5:1, 3:1 for large words: 24px, or 18.66px bold), in words with the ratio. What is behind is every
 * background under the words, blended down to the first opaque one (of a linear gradient, the colors where the words
 * lie on it; of any other, every color; a thin underline drawn as a gradient is no background; words painted with a
 * gradient, `background-clip: text`, take its colors; a picture can't be measured, so its words are left out), or the canvas, white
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
  // A gradient's colors where an area lies on it: the colors at the area's ends along the gradient's line, and every
  // stop between (a linear gradient, placed by the box's background size and position); every stop otherwise.
  const gradientColors = (image: string, style: CSSStyleDeclaration, box: DOMRect, area: DOMRect): Color[] => {
    const stops = [...image.matchAll(/((?:rgba?|color)\([^)]*\))(?:\s+([\d.]+)%)?/g)].map(
      ([, color, at], index, all) => ({
        color: parse(color!),
        at: at === undefined ? index / Math.max(all.length - 1, 1) : Number(at) / 100,
      }),
    );
    const linear = /^linear-gradient\(\s*(?:(-?[\d.]+)deg|to (top|right|bottom|left))?/.exec(image);
    if (!linear) return stops.map(({ color }) => color);
    const sides: Record<string, number> = { top: 0, right: 90, bottom: 180, left: 270 };
    const angle = ((linear[1] === undefined ? sides[linear[2] ?? "bottom"]! : Number(linear[1])) * Math.PI) / 180;
    // The image's box: its size and place in the element's box, from background-size and background-position.
    const share = (value: string | undefined, whole: number, fallback: number) =>
      value?.endsWith("%") ? (parseFloat(value) / 100) * whole : value?.endsWith("px") ? parseFloat(value) : fallback;
    const [sizeX, sizeY] = style.backgroundSize.split(" ");
    const width = share(sizeX, box.width, box.width);
    const height = share(sizeY ?? sizeX, box.height, box.height);
    const [positionX, positionY] = style.backgroundPosition.split(" ");
    const left =
      box.left +
      (positionX?.endsWith("%") ? ((box.width - width) * parseFloat(positionX)) / 100 : share(positionX, 0, 0));
    const top =
      box.top +
      (positionY?.endsWith("%") ? ((box.height - height) * parseFloat(positionY)) / 100 : share(positionY, 0, 0));
    const length = Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle));
    const along = (x: number, y: number) =>
      ((x - left - width / 2) * Math.sin(angle) - (y - top - height / 2) * Math.cos(angle)) / length + 0.5;
    const corners = [
      along(area.left, area.top),
      along(area.right, area.top),
      along(area.left, area.bottom),
      along(area.right, area.bottom),
    ];
    const [from, to] = [Math.max(0, Math.min(...corners)), Math.min(1, Math.max(...corners))];
    const at = (point: number): Color => {
      const after = stops.findIndex((stop) => stop.at >= point);
      if (after <= 0) return stops[after === 0 ? 0 : stops.length - 1]!.color;
      const [start, end] = [stops[after - 1]!, stops[after]!];
      const mix = (point - start.at) / (end.at - start.at);
      return start.color.map((value, index) => value + (end.color[index]! - value) * mix) as Color;
    };
    return [at(from), at(to), ...stops.filter((stop) => stop.at > from && stop.at < to).map(({ color }) => color)];
  };
  // The backgrounds under an area of an element, from the element down to the first opaque one: each a list of colors
  // (a gradient's, where the area lies on it), or null when a picture is behind. Words painted with a gradient
  // (background-clip: text) take it as their color, not as a background.
  const layers = (element: Element, area: DOMRect): Color[][] | null => {
    const found: Color[][] = [];
    for (let box: Element | null = element; box; box = box.parentElement) {
      const style = getComputedStyle(box);
      if (/url\(/.test(style.backgroundImage)) return null;
      const thin = style.backgroundSize.split(" ").some((size) => /^[\d.]+px$/.test(size) && parseFloat(size) <= 2);
      if (/gradient/.test(style.backgroundImage) && !thin && !clipped(style)) {
        const stops = gradientColors(style.backgroundImage, style, box.getBoundingClientRect(), area);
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
  const clipped = (style: CSSStyleDeclaration) =>
    [style.backgroundClip, style.getPropertyValue("-webkit-background-clip")].includes("text");
  const name = (element: Element) => element.textContent!.trim().replace(/\s+/g, " ").slice(0, 40);
  const drawnAsButton = (element: Element) => {
    if (element.tagName !== "A") return true;
    const style = getComputedStyle(element);
    const edged = style.borderTopStyle !== "none" && parseFloat(style.borderTopWidth) > 0;
    return parse(style.backgroundColor)[3] > 0 || edged || /gradient/.test(style.backgroundImage);
  };
  // An element's ancestors up to and including `last`.
  const ancestors = (element: Element, last: Element) => {
    const found: Element[] = [];
    for (let box = element; box !== last; box = box.parentElement!) found.push(box.parentElement!);
    return found;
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
      const area = part.getBoundingClientRect();
      const behind = layers(part, area);
      if (!behind) continue;
      // Every background a word may be on, blended from the bottom up.
      let under: Color[] = behind.pop()!;
      for (const layer of behind.reverse()) under = layer.flatMap((color) => under.map((base) => over(color, base)));
      const style = getComputedStyle(part);
      // Words painted with a gradient: every color of it where they lie, else their color.
      const painter = [part, ...ancestors(part, control)].find((box) => clipped(getComputedStyle(box)));
      const inks = painter
        ? gradientColors(
            getComputedStyle(painter).backgroundImage,
            getComputedStyle(painter),
            painter.getBoundingClientRect(),
            area,
          )
        : [parse(style.color)];
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      for (const base of under)
        for (const ink of inks) {
          const value = ratio(over(ink, base), base);
          const need = large ? 3 : 4.5;
          if (value / need < worst / needed) [worst, needed] = [value, need];
        }
    }
    if (worst < needed) problems.push(`"${name(control)}" ${worst.toFixed(2)}:1 (needs ${needed}:1)`);
  }
  return problems;
}
