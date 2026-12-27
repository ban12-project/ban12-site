export function itemUrl(id?: string) {
  return id && /^[1-9]\d{4,23}$/.test(id)
    ? `https://www.goofish.com/item?id=${id}`
    : null;
}

export function siteOrigin(input?: string) {
  if (!input || !/^https:\/\/[^/?#@\s]+\/?$/.test(input)) return;
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return;
  }
  if (
    url.protocol === 'https:' &&
    url.hostname.includes('.') &&
    !url.username &&
    !url.password &&
    url.pathname === '/' &&
    !url.search &&
    !url.hash
  ) {
    return url.origin;
  }
}
export const site = siteOrigin(process.env.NEXT_PUBLIC_SITE_URL);

// Public Goofish listing. Both weights include the box and packing materials.
const listingId = '1112497288543';
const varieties = [
  { prefix: '', name: '纽荷尔', perJin: 4 },
  { prefix: 'fuben-', name: '福本', perJin: 5 },
];

export function makePacks(small = listingId, large = listingId) {
  const sizes = [
    { key: 'small', jin: 10, people: 2, id: small },
    { key: 'large', jin: 20, people: 4, id: large },
  ];
  return varieties.flatMap((variety) =>
    sizes.map(({ key, jin, people, id }) => ({
      // Keep existing ?pack=small and ?pack=large links working.
      key: variety.prefix + key,
      variety: variety.name,
      name: `${variety.name} ${jin} 斤装`,
      jin,
      people,
      href: itemUrl(id),
      // Never apply this listing's prices to a replacement item.
      price: id === listingId ? variety.perJin * jin : null,
    })),
  );
}

export const packs = makePacks(
  process.env.NEXT_PUBLIC_GOOFISH_SMALL,
  process.env.NEXT_PUBLIC_GOOFISH_LARGE,
);
export const firstPack = packs.find((p) => p.href) ?? packs[0];
export const fullListing = packs.every((pack) => pack.price !== null);
export const saleLink = fullListing ? firstPack.href : null;
export const startingPrice = fullListing
  ? Math.min(...packs.map((p) => Number(p.price)))
  : null;
export const priceSummary = fullListing
  ? `重庆奉节发货，全国包邮。整箱含包装，${packs.map((p) => `${p.name} ${p.price} 元`).join('，')}。`
  : '';
export const unitPrices = fullListing
  ? varieties.map((v) => `${v.name}每斤 ${v.perJin} 元`).join('，')
  : '';
export const cards = [
  {
    file: '/cards/kuimen.jpg',
    name: '夔门诗画',
    alt: '奉节脐橙与白帝城，李白诗中的长江三峡',
    height: 1440,
  },
  {
    file: '/cards/season.jpg',
    name: '产季月历',
    alt: '奉节脐橙成熟期和产区供应期月历',
    height: 1440,
  },
  ...(fullListing
    ? [
        {
          file: '/cards/weight.jpg',
          name: '价格表',
          alt: priceSummary,
          direct: true,
          height: 1080,
        },
        {
          file: '/cards/sharing.jpg',
          name: '几人分',
          alt: '10 斤装建议两人分，20 斤装建议四人分，均含包装重量。',
          direct: true,
          height: 1080,
        },
      ]
    : []),
] as const;

export function countRange(netJin: number) {
  const grams = netJin * 500;
  return [Math.round(grams / 250), Math.round(grams / 180)];
}
export function enquiry(pack: (typeof packs)[number]) {
  return `你好，我想买奉节脐橙${pack.name}（含箱）。请问还有货吗？去掉包装大约有多少斤果子？这批口感怎么样，方便看看整果和切面实拍吗？什么时候能发货？`;
}

// Only forward known channel names to analytics. Never put campaign fields on a marketplace link.
const channels = [
  'wechat',
  'moments',
  'xiaohongshu',
  'douyin',
  'weibo',
  'baidu',
  'bing',
  'poster',
  'share',
  'video',
];
export function sourceOf(search: string) {
  const source = new URLSearchParams(search).get('utm_source');
  return source && channels.includes(source) ? source : undefined;
}

// Some browsers send only the origin. A referral is not proof of an organic click.
export function searchReferrer(referrer: string) {
  if (!referrer) return;
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return;
  }
  if (!['http:', 'https:'].includes(url.protocol)) return;
  if (['baidu.com', 'www.baidu.com', 'm.baidu.com'].includes(url.hostname))
    return 'baidu_referral';
  if (['bing.com', 'cn.bing.com', 'www.bing.com'].includes(url.hostname))
    return 'bing_referral';
}
