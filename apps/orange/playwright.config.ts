import { readFileSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3118';
const { config } = JSON.parse(
  readFileSync('.next/required-server-files.json', 'utf8'),
);
if (
  !config.cacheComponents ||
  !config.partialPrefetching ||
  !config.experimental.exposeTestingApiInProductionBuild
) {
  throw new Error(
    'Run pnpm --filter orange test:nav to build with the Next.js testing API.',
  );
}

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: { baseURL },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 860 } } },
    {
      name: 'mobile',
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: 'next start --hostname 127.0.0.1 --port 3118',
    env: { ORANGE_NAV_TEST: '1' },
    url: baseURL,
    reuseExistingServer: false,
  },
});
