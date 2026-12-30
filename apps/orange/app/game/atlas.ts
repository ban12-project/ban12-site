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

// The stream is already decoded by fetch. If a proxy compresses the response
// or omits Content-Length, WebP's RIFF header gives the original file size.
export async function readAtlas(
  response: Response,
  received: (fraction: number) => void,
) {
  if (!response.ok || !response.body) throw new Error('读取游戏图集失败');
  let total = response.headers.has('content-encoding')
    ? 0
    : Number(response.headers.get('content-length'));
  const header = new Uint8Array(12);
  let bytes = 0;
  const measured = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, output) {
        if (!total && bytes < header.length) {
          header.set(chunk.subarray(0, header.length - bytes), bytes);
          if (bytes + chunk.length >= header.length) {
            const view = new DataView(header.buffer);
            if (
              view.getUint32(0) === 0x52494646 &&
              view.getUint32(8) === 0x57454250
            )
              total = view.getUint32(4, true) + 8;
          }
        }
        bytes += chunk.byteLength;
        if (total > 0 && bytes < total) received(bytes / total);
        output.enqueue(chunk);
      },
    }),
  );
  const data = await new Response(measured, {
    headers: { 'Content-Type': 'image/webp' },
  }).blob();
  received(1);
  return data;
}

export async function loadAtlas(
  mode: Mode,
  signal: AbortSignal,
  received: (fraction: number) => void,
): Promise<Atlas> {
  const layout = sheets[mode];
  const response = await fetch(layout.url, { signal });
  const data = await readAtlas(response, received);
  signal.throwIfAborted();
  const source = await createImageBitmap(data, {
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
