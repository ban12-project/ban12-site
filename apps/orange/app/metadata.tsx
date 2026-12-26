import type { Metadata } from 'next';
import {
  cards,
  fullListing,
  packs,
  priceSummary,
  site,
  startingPrice,
} from './catalog';

export const pages = {
  '/': {
    title: '重庆奉节脐橙｜橙野 · 从夔门到三峡橙园',
    description: `跟着李白、杜甫的诗走进三峡橙园，查奉节脐橙上市时间，比较纽荷尔和福本。${
      startingPrice !== null
        ? `含箱 10 斤 ${startingPrice} 元起，重庆奉节发货，全国包邮。价格和库存以闲鱼为准。`
        : '按人数挑选含箱 10 斤或 20 斤装，估算一箱能吃几天。'
    }`,
  },
  '/fengjie': {
    title: '白帝城与夔门｜十元纸币背面的重庆奉节 · 橙野',
    description:
      '十元纸币背面的峡口在哪里？从重庆奉节的白帝城向东望，赤甲山和白盐山隔江相对，这就是夔门。对照瞿塘峡实景，读李白、杜甫和刘禹锡的四首唐诗。',
  },
  '/shop': {
    title:
      startingPrice !== null
        ? `奉节脐橙多少钱一箱？含箱 10 斤 ${startingPrice} 元起｜橙野`
        : '奉节脐橙选购｜纽荷尔和福本的含箱规格 · 橙野',
    description: priceSummary
      ? `${priceSummary}前往闲鱼确认品种、规格、价格和库存。`
      : '对比重庆奉节脐橙纽荷尔和福本两种品种，了解含箱 10 斤和 20 斤的分量，查看各规格的选购状态。',
  },
  '/guide': {
    title: '奉节脐橙一箱有多少个？10 斤和 20 斤怎么选 · 橙野',
    description:
      '两人尝鲜选 10 斤，四人分享选 20 斤，均含包装。输入净果重，估算一箱有多少个、能吃几天和每斤多少钱，再看挑选与验收方法。',
  },
  '/season': {
    title: '奉节脐橙几月成熟上市？重庆奉节产季月历与品种 · 橙野',
    description:
      '奉节脐橙从 10 月到次年 5 月陆续成熟，产区鲜果供应可从 11 月延续到次年 6 月。对照月历，了解冬橙和春橙的品种与采摘时间。',
  },
};
type Path = keyof typeof pages;

function shareImage(path: Path) {
  const card = {
    '/': undefined,
    '/fengjie': cards[0],
    '/season': cards[1],
    '/shop': fullListing ? cards[2] : undefined,
    '/guide': fullListing ? cards[3] : undefined,
  }[path];
  return card
    ? { url: card.file, width: 1080, height: card.height, alt: card.alt }
    : {
        url: '/cover.jpg',
        width: 1200,
        height: 630,
        alt: '橙野 · 重庆奉节脐橙水墨画',
      };
}

export function pageMetadata(path: Path): Metadata {
  const info = pages[path];
  if (!site) return { ...info, robots: { index: false, follow: false } };
  const url = new URL(path, site).href;
  const images = [shareImage(path)];
  return {
    ...info,
    metadataBase: new URL(site),
    alternates: { canonical: url },
    openGraph: {
      ...info,
      url,
      type: 'website',
      locale: 'zh_CN',
      siteName: '橙野',
      images,
    },
    twitter: { card: 'summary_large_image', ...info, images },
  };
}

function productGroup(url: string) {
  const listings = packs.filter((p) => p.href);
  if (!listings.length) return;
  return {
    '@type': 'ProductGroup',
    productGroupID: 'fengjie-orange',
    name: '奉节脐橙',
    description: '纽荷尔和福本，10 斤装和 20 斤装均含纸箱和包装。',
    url,
    variesBy: ['https://schema.org/size', '品种'],
    hasVariant: listings.map((pack) => ({
      '@type': 'Product',
      sku: pack.key,
      name: `奉节脐橙 ${pack.name}（含箱毛重）`,
      size: `含箱 ${pack.jin} 斤`,
      additionalProperty: {
        '@type': 'PropertyValue',
        name: '品种',
        value: pack.variety,
      },
      url: new URL(`?pack=${pack.key}`, url).href,
      image: new URL('/fruit.webp', url).href,
      offers:
        pack.price !== null
          ? {
              '@type': 'Offer',
              priceCurrency: 'CNY',
              price: pack.price,
              url: pack.href,
            }
          : undefined,
    })),
  };
}

export function Schema({ path }: { path: Path }) {
  if (!site) return null;
  const info = pages[path];
  const url = new URL(path, site).href;
  const json = {
    '@context': 'https://schema.org',
    '@type':
      path === '/' ? 'WebSite' : path === '/shop' ? 'ItemPage' : 'WebPage',
    name: path === '/' ? '橙野' : info.title,
    alternateName: path === '/' ? 'CHENGYE' : undefined,
    description: info.description,
    inLanguage: 'zh-CN',
    url,
    image: new URL(shareImage(path).url, site).href,
    about:
      path === '/fengjie'
        ? { '@type': 'Place', name: '重庆市奉节县' }
        : { '@type': 'Thing', name: '奉节脐橙' },
    mainEntity: path === '/shop' ? productGroup(url) : undefined,
  };
  return (
    <script type="application/ld+json">
      {JSON.stringify(json).replace(/</g, '\\u003c')}
    </script>
  );
}
