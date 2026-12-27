import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const site = 'https://orange.ban12.com';
const readBuild = (file: string) => readFileSync(`.next/${file}`, 'utf8');
const blocked = /\b(?:noindex|none)\b/i;
const options = (): RequestInit => ({
  redirect: 'error',
  signal: AbortSignal.timeout(15000),
});

// Compare the metadata Next renders in the HTML, without executing scripts.
function metadata(html: string, url: string) {
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  const description = html.match(
    /<meta name="description" content="([^"]+)"/,
  )?.[1];
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  assert.ok(title && description, `${url} 缺少标题或摘要`);
  assert.ok(
    canonical === url || (url === `${site}/` && canonical === site),
    `${url} 规范链接不符`,
  );
  for (const [tag] of html.matchAll(
    /<meta [^>]*name="(?:robots|bingbot)"[^>]*>/gi,
  ))
    assert.ok(!blocked.test(tag), `${url} 禁止收录`);
  return { title, description };
}

export async function indexNow(
  args: string[],
  read = readBuild,
  request = fetch,
  key = process.env.INDEXNOW_KEY,
) {
  const paths = [...new Set(args.filter((arg) => arg !== '--submit'))];
  assert.ok(
    paths.length,
    '请指定有改动的路径，例如 pnpm --filter orange indexnow / /shop',
  );
  const { config } = JSON.parse(read('required-server-files.json'));
  assert.ok(
    !config.experimental.exposeTestingApiInProductionBuild,
    '请先重新运行正式构建',
  );
  const sitemap = read('server/app/sitemap.xml.body');
  const published = Array.from(
    sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
    (m) => m[1],
  );
  assert.ok(
    published.includes(`${site}/`) &&
      published.every((url) => url.startsWith(`${site}/`)),
    '需要正式站点地图',
  );
  const pages = paths.map((path) => {
    const url = site + path;
    assert.ok(
      /^\/[a-z0-9-]*$/.test(path) && published.includes(url),
      '请输入站点地图内的规范路径',
    );
    const html = read(`server/app/${path.slice(1) || 'index'}.html`);
    return { url, expected: metadata(html, url) };
  });
  const urlList = pages.map(({ url }) => url);
  if (!args.includes('--submit'))
    return `离线演练，未联网提交\n${urlList.join('\n')}`;

  assert.ok(
    key && /^[a-zA-Z0-9-]{8,128}$/.test(key),
    '请设置有效的 INDEXNOW_KEY',
  );
  const keyLocation = `${site}/indexnow-${key}.txt`;
  // Don't include the file URL or its contents in errors.
  const deployed = await request(keyLocation, options())
    .then((res) => (res.status === 200 ? res.text() : ''))
    .catch(() => '');
  assert.ok(deployed.trim() === key, '请检查线上 IndexNow 验证文件和本地配置');
  for (const { url, expected } of pages) {
    const res = await request(url, options());
    assert.equal(res.status, 200, `${url} 返回 HTTP ${res.status}`);
    assert.ok(
      !blocked.test(res.headers.get('x-robots-tag') ?? ''),
      `${url} 禁止收录`,
    );
    assert.deepEqual(
      metadata(await res.text(), url),
      expected,
      `${url} 线上标题或摘要与构建不符`,
    );
  }
  const result = await request('https://api.indexnow.org/indexnow', {
    method: 'POST',
    ...options(),
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: new URL(site).host,
      key,
      keyLocation,
      urlList,
    }),
  });
  assert.ok(
    [200, 202].includes(result.status),
    `IndexNow 返回 HTTP ${result.status}`,
  );
  return `IndexNow 已收到 ${urlList.length} 个网址${result.status === 202 ? '，验证待处理' : ''}，不代表已收录。`;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  console.log(await indexNow(process.argv.slice(2)));
}
