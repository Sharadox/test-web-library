export interface ShareCardSuiteOptions {
  /** The site's address as its pages name it, for example "https://sharadox.com" (the local run's production one). */
  origin: string;
  /**
   * The alt text each page's card should have, by the page's address after its locale ("" for the home page, then
   * "/privacy"…): the same in every language, as Next.js takes one per file. Without it, any alt text will do.
   */
  alt?(path: string): string;
  /**
   * The pages to check, of the sitemap's addresses (every one by default): a site that draws many cards on request (a
   * documentation's module pages) keeps a sample of those.
   */
  pages?(paths: string[]): string[];
}
