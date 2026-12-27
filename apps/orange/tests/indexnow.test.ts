import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indexNow } from '../scripts/indexnow.ts';

const site = 'https://orange.ban12.com';
const key = 'test-only';
const keyLocation = `${site}/indexnow-${key}.txt`;
const paths = ['/', '/shop', '/shop', '--submit'];
const html = (url: string) =>
  `<title>橙野</title><meta name="description" content="奉节脐橙"/><link rel="canonical" href="${url}"/>`;
const build: Record<string, string> = {
  'required-server-files.json': '{"config":{"experimental":{}}}',
  'server/app/sitemap.xml.body': `<loc>${site}/</loc><loc>${site}/shop</loc>`,
  'server/app/index.html': html(site),
  'server/app/shop.html': html(`${site}/shop`),
};
const read = (file: string) => build[file];

test('IndexNow defaults to offline and rejects noncanonical or preview URLs', async () => {
  const offline = async () => assert.fail('unexpected network request');
  assert.equal(
    await indexNow(['/shop', '/shop'], read, offline),
    `离线演练，未联网提交\n${site}/shop`,
  );
  for (const arg of [
    '--submit',
    '/shop/',
    '/shop?pack=small',
    '/#shop',
    '/xxx',
    '//other.org',
    '--send',
  ])
    await assert.rejects(
      indexNow([arg, '--submit'], read, offline, key),
      /路径/,
    );
  await assert.rejects(
    indexNow(
      paths,
      (file) => read(file).replaceAll(site, 'https://preview.example'),
      offline,
      key,
    ),
    /正式站点/,
  );
  await assert.rejects(indexNow(paths, read, offline, ''), /INDEXNOW_KEY/);
});

test('IndexNow stops before posting on stale, blocked or unverified deployments', async () => {
  for (const page of [
    new Response('', { status: 404 }),
    new Response(html(site)),
    new Response(html(`${site}/shop`).replace('橙野', '旧标题')),
    new Response(
      `${html(`${site}/shop`)}<meta name="robots" content="noindex"/>`,
    ),
    new Response(html(`${site}/shop`), {
      headers: { 'X-Robots-Tag': 'noindex' },
    }),
  ]) {
    const get: typeof fetch = async (url, init) => {
      assert.equal(init?.method, undefined);
      if (url === keyLocation) return new Response(key);
      return url === `${site}/` ? new Response(html(site)) : page;
    };
    await assert.rejects(
      indexNow(paths, read, get, key),
      /404|规范链接|线上标题|禁止收录/,
    );
  }
  await assert.rejects(
    indexNow(
      paths,
      read,
      async (url) => {
        throw Error(String(url));
      },
      key,
    ),
    (error: Error) =>
      error.message.includes('验证文件') && !error.message.includes(key),
  );
});

test('IndexNow sends one verified batch and never retries throttled submissions', async () => {
  for (const status of [200, 202, 429]) {
    let posts = 0;
    const request: typeof fetch = async (url, init) => {
      assert.equal(init?.redirect, 'error');
      if (url === keyLocation) return new Response(key);
      if (init?.method !== 'POST') return new Response(html(String(url)));
      posts++;
      assert.equal(url, 'https://api.indexnow.org/indexnow');
      assert.deepEqual(JSON.parse(String(init.body)), {
        host: 'orange.ban12.com',
        key,
        keyLocation,
        urlList: [`${site}/`, `${site}/shop`],
      });
      return new Response(null, { status });
    };
    const result = indexNow(paths, read, request, key);
    if (status === 429) await assert.rejects(result, /HTTP 429/);
    else
      assert.match(
        await result,
        status === 202 ? /验证待处理/ : /不代表已收录/,
      );
    assert.equal(posts, 1);
  }
});
