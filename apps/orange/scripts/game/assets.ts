import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { chromium } from '@playwright/test';
import { type Mode, sheets } from '../../app/game/atlas.ts';

// This runs only after an illustration changes. Playwright supplies the same
// vector rasteriser everywhere. No web server, network or GPU is required.
const root = 'http://atlas.localhost';
const modules = new Set([
  '/scripts/game/paint.ts',
  '/scripts/game/wild-art.ts',
  '/scripts/game/leaf-art.ts',
  '/app/game/atlas.ts',
]);
const browser = await chromium.launch({ args: ['--disable-gpu'] });
try {
  const page = await browser.newPage();
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== root) return route.abort();
    const path = url.pathname;
    if (path === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>橙野图集</title>',
      });
    if (modules.has(path))
      return route.fulfill({
        contentType: 'text/javascript',
        body: stripTypeScriptTypes(readFileSync(`.${path}`, 'utf8')),
      });
    if (
      /^\/(?:scripts\/game\/art\/[a-z]+\.webp|public\/game\/[a-z]+\.svg)$/.test(
        path,
      )
    )
      return route.fulfill({ path: `.${path}` });
    return route.abort();
  });
  await page.goto(root);
  for (const mode of Object.keys(sheets) as Mode[]) {
    const data = await page.evaluate(
      async ({ module, mode }) => {
        const { bake } = (await import(module)) as typeof import('./paint.ts');
        return bake(mode);
      },
      { module: '/scripts/game/paint.ts', mode },
    );
    const url = `public${sheets[mode].url}`;
    const prefix = 'data:image/webp;base64,';
    if (!data.startsWith(prefix)) throw new Error('WebP encoding failed');
    const bitmap = Buffer.from(data.slice(prefix.length), 'base64');
    writeFileSync(url, bitmap);
    console.log(url, bitmap.byteLength, 'bytes');
  }
} finally {
  await browser.close();
}
