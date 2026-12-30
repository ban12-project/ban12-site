import type { Metadata } from 'next';
import { cards, fullListing, packs, site, unitPrices } from './catalog';

export const pages = {
  '/': {
    title: '奉节脐橙的产地、品种和选购指南 - 橙野',
    description:
      '沿长江走进重庆奉节的三峡橙园，了解奉节脐橙的口感、产地和上市时间，比较纽荷尔与福本，按人数挑一箱。',
  },
  '/fengjie': {
    title: '十元纸币背面是哪里？重庆奉节白帝城与夔门 - 橙野',
    description:
      '十元纸币背面的峡口在哪里？从重庆奉节的白帝城向东望，赤甲山和白盐山隔江相对，这就是夔门。对照瞿塘峡实景，读李白、杜甫和刘禹锡的四首唐诗。',
  },
  '/game': {
    title: '一粒橙光｜奉节脐橙横版冒险 · 橙野',
    description:
      '带一粒发光的汁胞沿树根攀爬，潜入暗河，借水珠跃出蒸泉，回到奉节橙园的枝头。五章各藏一朵橙花，通关后也能回头找。需要支持 WebGPU 的浏览器。',
  },
  '/game/basket': {
    title: '一篓好橙｜奉节脐橙弹球小游戏 · 橙野',
    description:
      '在夔门山水间弹出小橙子，借青石和橙片的弹力连摘熟橙。江上的竹篓接住小橙子就能多投一次。试试十二关能攒几颗星。需要支持 WebGPU 的浏览器。',
  },
  '/shop': {
    title: fullListing
      ? '奉节脐橙多少钱一斤？10 斤和 20 斤装价格 - 橙野'
      : '奉节脐橙选购与含箱规格 - 橙野',
    description: fullListing
      ? `按含箱毛重算，${unitPrices}。重庆奉节发货，比较两种箱价后到闲鱼核对价格和库存。`
      : '对比重庆奉节脐橙纽荷尔和福本两种品种，了解含箱 10 斤和 20 斤的分量，查看各规格的选购状态。',
  },
  '/guide': {
    title: '奉节脐橙一箱有多少个？10 斤和 20 斤怎么选 - 橙野',
    description:
      '两人尝鲜选 10 斤，四人分享选 20 斤，均含包装。输入净果重，估算一箱有多少个、能吃几天和每斤多少钱，再看挑选与验收方法。',
  },
  '/season': {
    title: '奉节脐橙几月成熟上市？早中晚熟品种月历 - 橙野',
    description:
      '奉节脐橙从 10 月到次年 5 月陆续成熟，产区鲜果供应可从 11 月延续到次年 6 月。对照月历，了解冬橙和春橙的品种与采摘时间。',
  },
};
type Path = keyof typeof pages;

function shareImage(path: Path) {
  if (path === '/game') {
    return {
      url: '/game/ascent/cover.jpg',
      width: 1200,
      height: 630,
      alt: '一粒橙光的开场画面，发着金光的汁胞停在起点，前方的平台逐级升高',
    };
  }
  if (path === '/game/basket') {
    return {
      url: '/game/cover.jpg',
      width: 1200,
      height: 630,
      alt: '一篓好橙第一关，江上的竹篓船正等着接住小橙子',
    };
  }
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
  const baidu = process.env.NEXT_PUBLIC_BAIDU_SITE_VERIFICATION?.trim();
  const bing = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();
  return {
    ...info,
    metadataBase: new URL(site),
    alternates: { canonical: url },
    verification:
      path === '/'
        ? {
            other: {
              ...(baidu && { 'baidu-site-verification': baidu }),
              ...(bing && { 'msvalidate.01': bing }),
            },
          }
        : undefined,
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
    isPartOf:
      path === '/'
        ? undefined
        : {
            '@type': 'WebSite',
            name: '橙野',
            url: new URL('/', site).href,
          },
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
