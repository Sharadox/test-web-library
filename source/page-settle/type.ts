/** What a page must have done before a test reads or uses it (`settlePage`, `settledNavigation`, `pageSettle`). */
export type PageSettleOptions = {
  /**
   * CSS selectors whose every element must be hydrated by React before the page counts as ready (a click before then
   * does nothing: the button has no handler yet). Default `["header", "main"]`.
   */
  hydrated?: readonly string[];
  /**
   * A selector for a bar drawn only once the page runs, coming in with an animation that moves what is below it (an
   * announcement bar): its entrance is awaited. `null`, the default, waits for none.
   */
  announcement?: string | null;
};
