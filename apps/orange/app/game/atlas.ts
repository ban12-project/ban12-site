// Coordinates stay aligned at every level of the five-level atlas.
// These panes are only available on the adventure sheet.
export const wildTiles = {
  moth: [208, 720, 224, 224],
  wing: [1792, 1552, 224, 224],
  thorn: [1040, 1552, 576, 192],
  seed: [880, 16, 128, 128],
  lantern: [464, 784, 160, 160],
  bark: [1824, 544, 144, 432],
  gust: [1648, 1552, 112, 224],
  bud: [656, 16, 192, 192],
  rose: [16, 848, 96, 96],
} as const;

// Pixel rectangles, with a 16px gutter so even the smallest mip has
// transparent pixels between neighbours. The basket and adventure share the particle positions.
export const tiles = {
  orange: [16, 16, 224, 224],
  player: [272, 16, 224, 224],
  stone: [528, 16, 224, 224],
  slice: [784, 16, 224, 224],
  boat: [16, 272, 600, 280],
  shadow: [656, 272, 96, 96],
  glow: [784, 272, 96, 96],
  dot: [912, 272, 96, 96],
  ivory: [656, 400, 96, 96],
  spark: [784, 400, 96, 96],
  leaf: [912, 400, 96, 96],
  juice: [656, 528, 96, 96],
  ring: [784, 528, 96, 96],
  aim: [912, 528, 96, 96],
  aperture: [16, 656, 480, 288],
  rind: [528, 656, 96, 96],
  pith: [656, 656, 96, 96],
  scrap: [784, 656, 96, 96],
  drop: [912, 656, 96, 96],
  // The adventure uses its own sheet. The upper left replaces the basket
  // sprites. Small shared particles stay at the same coordinates in both.
  fern: [16, 16, 608, 416],
  aqua: [16, 464, 96, 96],
  spring: [144, 464, 160, 160],
  beam: [336, 464, 96, 96],
  firefly: [464, 464, 96, 96],
  guide: [16, 656, 160, 160],
  thread: [208, 656, 96, 32],
  rootisle: [1040, 16, 992, 496],
  mushroom: [1040, 544, 752, 448],
  bough: [1040, 1024, 992, 496],
  tree: [16, 976, 800, 800],
  blossom: [848, 976, 144, 144],
  thicket: [848, 1152, 144, 624],
  husk: [16, 1808, 720, 352],
  shale: [768, 1808, 624, 352],
  ladder: [1424, 1808, 608, 352],
  ...wildTiles,
} as const;

export const sheets = {
  ascent: { url: '/game/ascent/atlas.webp', width: 2048, height: 2176 },
  basket: { url: '/game/basket.webp', width: 1024, height: 960 },
} as const;

export type Mode = keyof typeof sheets;
export type Atlas = { source: ImageBitmap; layout: (typeof sheets)[Mode] };

// In the baked image the base level is on the left. The entire chain of
// smaller levels fits in a column half that width, with no per-tile seams.
export function levels({ width, height }: Atlas['layout']) {
  const regions: { x: number; y: number; w: number; h: number }[] = [
    { x: 0, y: 0, w: width, h: height },
  ];
  let y = 0;
  for (let level = 1; level < 5; level++) {
    const h = height >> level;
    regions.push({ x: width, y, w: width >> level, h });
    y += h;
  }
  return regions;
}

export async function loadAtlas(
  mode: Mode,
  signal: AbortSignal,
): Promise<Atlas> {
  const layout = sheets[mode];
  const response = await fetch(layout.url, { signal });
  if (!response.ok) throw new Error('读取游戏图集失败');
  const source = await createImageBitmap(await response.blob(), {
    premultiplyAlpha: 'premultiply',
  });
  if (
    signal.aborted ||
    source.width !== layout.width * 1.5 ||
    source.height !== layout.height
  ) {
    source.close();
    signal.throwIfAborted();
    throw new Error('游戏图集尺寸异常');
  }
  return { source, layout };
}
