import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Locale, Messages } from '../lib/i18n';
import {
  getLegacyRideCouponContent,
  legacyRideCouponId,
} from '../lib/shortcut-content';

Object.assign(globalThis, { React });
const locales: Locale[] = ['en', 'zh-CN', 'ja', 'sv', 'ar'];
const localized = Object.fromEntries(
  locales.map((lang) => [lang, 'OLD UNVERIFIED GUARANTEE']),
);
const names = Object.fromEntries(locales.map((lang) => [lang, 'NAME']));
const shortcut = {
  uuid: legacyRideCouponId,
  description: localized,
  name: names,
  icloud: 'https://www.icloud.com/shortcuts/836e7de39cd44fe18e5e88225e2d6bef',
};
const empty = { ...shortcut, uuid: 'empty', description: { en: '  ' } };
const repeated = {
  ...shortcut,
  uuid: 'repeated',
  description: { en: 'OCR', 'zh-CN': 'OCR' },
};
const loadDictionary = async (lang: Locale): Promise<Messages> =>
  (await import(`../dictionaries/${lang}.json`, { with: { type: 'json' } }))
    .default;
mock.module('../lib/db/queries.ts', {
  namedExports: {
    getShortcutByUuid: async (id: string) =>
      [shortcut, empty, repeated].find((item) => item.uuid === id),
    getAlbums: async () => [],
    getCollections: async () => [],
    getAlbumByIdWithShortcuts: async () => ({
      title: names,
      description: localized,
      shortcuts: [{ name: { en: 'Scan' } }, { name: { en: 'Translate' } }],
    }),
    getShortcuts: async () => [shortcut],
  },
});
mock.module('../lib/i18n.ts', {
  namedExports: {
    getDictionary: loadDictionary,
    i18n: {
      defaultLocale: 'en',
      locales: Object.fromEntries(locales.map((lang) => [lang, {}])),
    },
  },
});
mock.module('../components/shortcut-card.tsx', { defaultExport: () => null });
const { default: ShortcutAdd } = await import('../components/shortcut-add');
const { default: ShortcutList } = await import('../components/shortcut-list');
const { generateMetadata } = await import(
  '../app/[lang]/(public)/(with-search)/get/[id]/page'
);
process.env.NEXT_PUBLIC_HOST_URL = 'https://shortcuts.ban12.com';
for (const lang of locales) {
  test(`renders corrected detail, list and metadata for ${lang}`, async () => {
    const content = getLegacyRideCouponContent(legacyRideCouponId, lang)!;
    const element = await ShortcutAdd({
      params: { id: legacyRideCouponId, lang },
      messages: { 'set-up-shortcut': 'INSTALL' } as never,
      fromNormalRoute: true,
    });
    const html = renderToStaticMarkup(element);
    assert.ok(!html.includes('OLD UNVERIFIED GUARANTEE'));
    // Both mobile and desktop layouts retain the install link and dated notice.
    assert.equal(html.split(`href="${shortcut.icloud}"`).length - 1, 2);
    assert.equal(html.split('2026-11-09').length - 1, 2);
    assert.equal(
      html.split('href="https://www.kejicut.com/854.html"').length - 1,
      2,
    );
    if (lang === 'ar') assert.equal(html.split('dir="rtl"').length - 1, 2);
    const list = renderToStaticMarkup(
      React.createElement(ShortcutList, {
        shortcuts: [shortcut] as never,
        lang,
      }),
    );
    assert.ok(!list.includes('OLD UNVERIFIED GUARANTEE'));
    const metadata = await generateMetadata({
      params: Promise.resolve({ id: legacyRideCouponId, lang }),
    });
    assert.equal(metadata.description, content.description);
    const canonical = `${lang === 'en' ? '' : `/${lang}`}/get/${legacyRideCouponId}`;
    assert.equal(metadata.alternates?.canonical, canonical);
    assert.equal(metadata.alternates?.languages?.[lang], canonical);
  });
}

test('empty translations provide a localized review in the page and metadata', async () => {
  const descriptions = new Set<string>();
  for (const lang of locales) {
    const params = { id: empty.uuid, lang };
    const messages = await loadDictionary(lang);
    const metadata = await generateMetadata({
      params: Promise.resolve(params),
    });
    const html = renderToStaticMarkup(
      await ShortcutAdd({ params, messages, fromNormalRoute: true }),
    );
    assert.ok(metadata.description);
    assert.ok(metadata.description.includes('NAME'));
    assert.ok(html.includes(metadata.description));
    descriptions.add(metadata.description);
    assert.ok(`${messages['title-default']} - ${messages.title}`.length < 65);
  }
  assert.equal(descriptions.size, locales.length);
});

test('shared source text keeps its meaning and gets distinct localized descriptions', async () => {
  const [english, chinese] = await Promise.all(
    (['en', 'zh-CN'] as const).map((lang) =>
      generateMetadata({
        params: Promise.resolve({ id: repeated.uuid, lang }),
      }),
    ),
  );
  assert.match(english.description!, /OCR/);
  assert.match(chinese.description!, /OCR/);
  assert.notEqual(english.description, chinese.description);
});

test('album metadata uses real item names and the localized canonical', async () => {
  const album = await import('../app/[lang]/(public)/album/[id]/page');
  const metadata = await album.generateMetadata({
    params: Promise.resolve({ lang: 'en', id: '4' }),
    searchParams: Promise.resolve({}),
  });
  assert.match(metadata.description!, /Scan and Translate/);
  assert.equal(metadata.alternates?.canonical, '/album/4');
  assert.equal(metadata.alternates?.languages?.['zh-CN'], '/zh-CN/album/4');
});

test('sitemap language alternates agree with page canonical URLs', async () => {
  const { default: sitemap } = await import('../app/sitemap');
  const [home, detail] = await sitemap();
  assert.equal(home.url, 'https://shortcuts.ban12.com/');
  assert.equal(home.alternates?.languages?.en, home.url);
  assert.equal(detail.alternates?.languages?.en, detail.url);
  assert.equal(
    detail.alternates?.languages?.['zh-CN'],
    `https://shortcuts.ban12.com/zh-CN/get/${legacyRideCouponId}`,
  );
});
