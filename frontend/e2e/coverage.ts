import { dirname } from 'node:path';
import { test as base } from '@playwright/test';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import MCR from 'monocart-coverage-reports';
import type { CoverageReportOptions } from 'monocart-coverage-reports';

export * from '@playwright/test';

// E2E_COVERAGE names the suite (demo, api) so each run keeps its own report.
const suite = process.env.E2E_COVERAGE;

// V8 coverage of the app modules served by Vite, mapped back to `src/` through their source maps.
const options: CoverageReportOptions = {
  name: 'TutoriaUNAS E2E',
  outputDir: `./coverage-e2e/${suite}`,
  reports: ['lcovonly', 'console-summary'],
  entryFilter: (entry) => /\/src\/(?!assets\/)[^?]*\.tsx?(\?|$)/.test(entry.url),
  sourceFilter: (sourcePath) => !/\.test\.tsx?$/.test(sourcePath),
  // Vite source maps name only the file; its folder comes from the module URL (`127.0.0.1-5188/src/...`).
  sourcePath: (filePath, info) => {
    const full =
      filePath.includes('/') || !info.distFile ? filePath : `${dirname(info.distFile)}/${filePath}`;
    return full.slice(full.indexOf('src/'));
  },
};

const track = (page: Page) => page.coverage.startJSCoverage({ resetOnNavigation: false });

async function collect(report: ReturnType<typeof MCR>, pages: Page[]) {
  for (const page of pages)
    if (!page.isClosed()) await report.add(await page.coverage.stopJSCoverage());
}

export const test = base.extend<{ coverage: void }>({
  coverage: [
    async ({ page, browser }, run) => {
      if (!suite) return run();
      const report = MCR(options);
      const newContext = browser.newContext;
      // Multi-role tests open their own contexts: measure those pages too and collect them before they close.
      browser.newContext = async (...args: Parameters<Browser['newContext']>) => {
        const context: BrowserContext = await newContext.apply(browser, args);
        const newPage = context.newPage;
        context.newPage = async () => {
          const created = await newPage.call(context);
          await track(created);
          return created;
        };
        const close = context.close;
        context.close = async (...closeArgs: Parameters<BrowserContext['close']>) => {
          await collect(report, context.pages());
          return close.apply(context, closeArgs);
        };
        return context;
      };
      await track(page);
      try {
        await run();
      } finally {
        browser.newContext = newContext;
      }
      await collect(report, [page]);
    },
    { auto: true },
  ],
});

/** Playwright global setup: clears the previous run and returns the teardown that writes lcov. */
export default async function globalSetup() {
  const report = MCR(options);
  report.cleanCache();
  return async () => {
    await report.generate();
  };
}
