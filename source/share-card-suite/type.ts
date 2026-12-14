export interface ShareCardSuiteOptions {
  /** The site's address as its pages name it, for example "https://sharadox.com" (the local run's production one). */
  origin: string;
  /** The site's languages: each had one card at `/<locale>/opengraph-image` and `twitter-image` before. */
  locales: readonly string[];
}
