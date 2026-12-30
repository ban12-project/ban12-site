import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cards, makePacks, siteOrigin, sourceOf } from '../app/catalog.ts';
import { autumn, dawn } from '../app/fengjie/paintings.ts';

// Inspect what will actually ship, including builds made with Next's .env.local.
const { config } = JSON.parse(
  readFileSync('.next/required-server-files.json', 'utf8'),
);
assert.ok(!config.trailingSlash, '子页面网址不应带尾斜杠');
assert.ok(
  !config.experimental.exposeTestingApiInProductionBuild,
  '这是导航测试构建，请先重新运行 pnpm --filter orange build',
);
const read = (file: string) => readFileSync(`.next/server/app/${file}`, 'utf8');
const robots = read('robots.txt.body');
const sitemap = read('sitemap.xml.body');
const published = Array.from(
  sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
  (m) => m[1],
);
const site = siteOrigin(published[0]);
const preparing = process.argv.includes('--campaign');
const titles = new Set<string>();
const descriptions = new Set<string>();
const searchTopics = {
  '/': '奉节脐橙产自哪里',
  '/shop': '整箱称重，含纸箱和包装',
  '/season': '奉节脐橙有哪些品种',
  '/guide': '10 斤装奉节脐橙大约有多少个',
  '/fengjie': '夔门，长江三峡的西入口',
  '/game': '穿过树根，回到橙花盛开的枝头',
  '/game/basket': '点按熟橙发射',
};
const routes = Object.keys(searchTopics);
const verificationTags = {
  'baidu-site-verification': process.env.NEXT_PUBLIC_BAIDU_SITE_VERIFICATION,
  'msvalidate.01': process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION,
};

for (const [path, topic] of Object.entries(searchTopics)) {
  const html = read(`${path.slice(1) || 'index'}.html`);
  const head = html.split('</head>')[0];
  const body = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .split('<body')[1];
  assert.ok(body?.includes(topic), `${path} 缺少静态正文`);
  if (path === '/') {
    for (const route of routes.slice(1)) {
      // Basket opens from the adventure's pause menu, covered by game.spec.ts.
      if (route === '/game/basket') continue;
      assert.ok(
        body.includes(`href="${route}"`),
        `首页缺少通向 ${route} 的普通链接`,
      );
    }
  }
  for (const [tag, value] of Object.entries(verificationTags)) {
    const matches = Array.from(
      head.matchAll(/<meta name="([^"]+)" content="([^"]*)"\s*\/?>/g),
    ).filter((m) => m[1] === tag);
    const home = site && path === '/';
    assert.ok(
      matches.length <= (home ? 1 : 0),
      `${path} 验证标签重复或出现在非正式首页`,
    );
    if (home && value?.trim()) {
      assert.ok(
        matches[0]?.[2] === value.trim(),
        `${tag} 验证标签与配置不一致`,
      );
    }
  }
  assert.equal(html.match(/<h1[ >]/g)?.length, 1, `${path} 缺少唯一的主标题`);
  const title = head.match(/<title>([^<]+)<\/title>/)?.[1];
  const description = head.match(/name="description" content="([^"]+)"/)?.[1];
  assert.ok(title && !titles.has(title), `${path} 标题为空或重复`);
  assert.ok(
    description && !descriptions.has(description),
    `${path} 描述为空或重复`,
  );
  titles.add(title);
  descriptions.add(description);
  if (site) {
    const url = new URL(path, site).href;
    // Next.js renders the root canonical and og:url as the bare origin.
    const canonical = path === '/' ? site : url;
    assert.ok(published.includes(url), `站点地图缺少 ${url}`);
    assert.ok(head.includes(`rel="canonical" href="${canonical}"`));
    assert.equal(head.match(/rel="canonical"/g)?.length, 1);
    assert.ok(html.includes(`property="og:url" content="${canonical}"`));
    const schema = html.match(
      /<script type="application\/ld\+json">([^<]+)<\/script>/,
    )?.[1];
    assert.ok(schema);
    const data = JSON.parse(schema);
    assert.equal(data.url, url);
    assert.ok(html.includes(`property="og:image" content="${data.image}"`));
    assert.ok(html.includes(`name="twitter:image" content="${data.image}"`));
    assert.equal(new URL(data.image).origin, site);
    assert.ok(existsSync(`public${new URL(data.image).pathname}`));
    if (path === '/') {
      assert.equal(data['@type'], 'WebSite');
      assert.equal(data.name, '橙野');
    } else {
      assert.equal(data.isPartOf.url, `${site}/`);
    }
    if (path === '/game')
      assert.ok(data.image.endsWith('/game/ascent/cover.jpg'));
    if (path === '/game/basket')
      assert.ok(data.image.endsWith('/game/cover.jpg'));
    if (path === '/shop') {
      // Read prices from the built labels so .env.local overrides are respected.
      const labels = [
        ...html.matchAll(
          /<label [^>]*data-umami-event-pack="([^"]+)"[^>]*>(.*?)<\/label>/g,
        ),
      ];
      assert.equal(labels.length, makePacks().length);
      const variants = data.mainEntity?.hasVariant ?? [];
      const enabled = labels.filter(
        ([, , label]) => !label.includes('暂不可购'),
      );
      assert.equal(variants.length, enabled.length);
      if (enabled.length)
        assert.equal(data.mainEntity['@type'], 'ProductGroup');
      else assert.equal(data.mainEntity, undefined);
      for (const [i, [, key, label]] of enabled.entries()) {
        const variant = variants[i];
        assert.equal(variant.url, `${url}?pack=${key}`);
        const price = label
          .replaceAll('<!-- -->', '')
          .match(/¥(\d+(?:\.\d+)?)/)?.[1];
        if (price) {
          assert.equal(variant.offers.priceCurrency, 'CNY');
          assert.equal(variant.offers.price, Number(price));
          assert.ok(html.includes(`href="${variant.offers.url}"`));
        } else assert.equal(variant.offers, undefined);
      }
      if (labels.every(([, , label]) => label.includes('¥'))) {
        assert.ok(body.includes('奉节脐橙多少钱一斤？'));
        assert.equal(body.match(/<th scope="row"/g)?.length, labels.length);
      } else {
        assert.ok(
          !body.includes('id="prices"') && !description.includes('每斤'),
        );
        assert.ok(!title.includes('元起') && !description.includes('全国包邮'));
        assert.ok(!data.image.endsWith('/cards/weight.jpg'));
      }
    }
    assert.ok(!html.includes('noindex'));
  } else {
    assert.ok(html.includes('noindex') && !html.includes('rel="canonical"'));
    assert.ok(
      !html.includes('application/ld+json') &&
        !html.includes('property="og:url"'),
    );
  }
}
for (const file of [
  '/cover.jpg',
  '/game/cover.jpg',
  '/game/basket.webp',
  '/game/ascent/cover.jpg',
  '/game/ascent/home.m4a',
  '/game/ascent/atlas.webp',
  ...['amber', 'marrow', 'cistern', 'chimney', 'terraces'].map(
    (name) => `/game/ascent/${name}.webp`,
  ),
  ...['orange', 'player', 'stone', 'slice', 'boat', 'scroll', 'aperture'].map(
    (name) => `/game/${name}.svg`,
  ),
  ...['gorge', 'dusk', 'night'].flatMap((name) =>
    ['', '-square', '-tall'].map((suffix) => `/game/${name}${suffix}.webp`),
  ),
  '/branch.webp',
  '/title-compact.webp',
  '/kuimen.webp',
  '/kuimen-mobile.webp',
  '/qutang.webp',
  '/ink-edge.svg',
  autumn.src,
  dawn.src,
  '/poetry-river.webp',
  ...cards.map((c) => c.file),
])
  assert.ok(existsSync(`public${file}`), `缺少 ${file}`);
const fengjie = read('fengjie.html');
assert.equal(
  fengjie.match(/<blockquote[ >]/g)?.length,
  4,
  '白帝城与夔门页面应收录四首诗',
);
for (const anchor of ['denggao', 'baidi', 'kuizhou', 'zhuzhi'])
  assert.ok(fengjie.includes(`id="${anchor}"`), `缺少诗篇锚点 #${anchor}`);
for (const painting of [autumn, dawn]) {
  assert.ok(
    fengjie.includes(`src="${painting.src}"`),
    `画卷缺少 ${painting.src}`,
  );
}
for (const content of [
  '七言律诗',
  '七言绝句',
  '遇赦说',
  '青年出蜀',
  '/poetry-river.webp',
]) {
  assert.ok(fengjie.includes(content), `诗画页缺少 ${content}`);
}
assert.ok(fengjie.includes('.pdf#page=7'), '缺少指向央行文告原图的链接');
assert.ok(
  !existsSync('public/ten-yuan.webp') &&
    !existsSync('public/fengjie/ten-yuan.webp'),
);
const imageRoute = '.next/server/app/fengjie/ten-yuan.webp';
const imageData = readFileSync(`${imageRoute}.body`);
if (fengjie.includes('src="/fengjie/ten-yuan.webp"')) {
  assert.ok(
    fengjie.includes('>图样</span>') &&
      imageData.equals(readFileSync('docs/ten-yuan.webp')),
  );
} else {
  assert.equal(
    JSON.parse(readFileSync(`${imageRoute}.meta`, 'utf8')).status,
    404,
  );
  assert.equal(imageData.length, 0);
}
const shop = read('shop.html');
const destinations = (page: string) =>
  Array.from(
    page.matchAll(/href="(https:\/\/www\.goofish\.com[^"]+)"/g),
    (m) => m[1],
  );
const targets = destinations(shop);
const home = read('index.html');
assert.deepEqual(destinations(home), targets, '首页和选购页的商品入口不匹配');
assert.ok(
  targets.every((target) =>
    /^https:\/\/www\.goofish\.com\/item\?id=[1-9]\d{4,23}$/.test(target),
  ),
);
assert.ok(
  targets.length
    ? shop.includes('去闲鱼购买')
    : shop.includes('该规格暂不可购'),
);
for (const html of [shop, home]) {
  assert.ok(html.includes('整箱称重，含纸箱和包装'));
  assert.ok(!html.includes('净果 5 斤'));
  for (const pack of makePacks()) {
    assert.ok(html.includes(pack.name), `缺少 ${pack.name}`);
  }
}
if (site) {
  assert.equal(published.length, routes.length);
  assert.ok(
    robots.includes('Allow: /') &&
      robots.includes(`Sitemap: ${site}/sitemap.xml`),
  );
} else {
  assert.equal(published.length, 0);
  assert.ok(robots.includes('Disallow: /'));
}
console.log(
  `${routes.length} 个静态页面检查通过。搜索收录${site ? '已开放' : '已关闭'}，有效格式的闲鱼目标共 ${new Set(targets).size} 个。`,
);
if (preparing) {
  if (!site)
    throw Error(
      '没有正式域名。请先设置 NEXT_PUBLIC_SITE_URL，重新构建后再生成推广链接。',
    );
  const rows = [
    ['微信公众号', 'wechat', '/season'],
    ['朋友圈', 'moments', '/'],
    ['微信选购', 'wechat', '/shop'],
    ['小红书图文', 'xiaohongshu', '/guide'],
    ['抖音短片', 'douyin', '/guide#estimate'],
    ['视频号', 'video', '/guide#estimate'],
    ['微博', 'weibo', '/season'],
    ['选购海报', 'poster', '/shop'],
  ].map(([channel, src, path]) => {
    const url = new URL(path, site);
    assert.ok(routes.includes(url.pathname));
    url.searchParams.set('utm_source', src);
    assert.equal(sourceOf(url.search), src);
    return [channel, url.href].join('\t');
  });
  mkdirSync('campaign-output', { recursive: true });
  writeFileSync('campaign-output/baidu.txt', `${published.join('\n')}\n`);
  writeFileSync(
    'campaign-output/channels.tsv',
    `${['渠道\t推广链接', ...rows].join('\n')}\n`,
  );
  console.log('已生成 campaign-output/baidu.txt 和 channels.tsv。未联网提交。');
}
