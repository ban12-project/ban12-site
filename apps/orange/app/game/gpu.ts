import {
  draw,
  frame,
  type Gpu,
  geometry,
  init,
  sampler,
  surface,
  texture,
} from 'vgpu';
import { packWater, waterStride } from './ascent/water';
import { type Atlas, levels, loadAtlas, type Mode, tiles } from './atlas';
import { createAura } from './aura';
import { createFruitGeometry } from './fruit';
import fruitShader from './fruit.wgsl';
import type { Progress, Sprite, View } from './renderer';
import { createSpray } from './spray';
import shader from './sprites.wgsl';
import waterShader from './water.wgsl';

function upload(gpu: Gpu, { source, layout }: Atlas) {
  const regions = levels(layout);
  const sheet = texture(gpu, {
    kind: '2d',
    size: [layout.width, layout.height],
    format: 'rgba8unorm',
    usage: ['texture_binding', 'copy_dst', 'render_attachment'],
    mipLevelCount: regions.length,
  });
  for (const [mipLevel, { x, y, w, h }] of regions.entries()) {
    gpu.gpu.queue.copyExternalImageToTexture(
      { source, origin: [x, y] },
      { texture: sheet.gpu, mipLevel, premultipliedAlpha: true },
      [w, h],
    );
  }
  return sheet;
}

function waterLayer(gpu: Gpu) {
  const data = new Float32Array(4 * waterStride);
  const regions = geometry(gpu, {
    topology: 'triangle-strip',
    vertexCount: 4,
    buffers: [
      {
        stepMode: 'instance',
        data,
        attributes: {
          rect: 'float32x4',
          flow: 'float32x4',
          swimmer: 'float32x4',
          banks: 'float32x4',
        },
      },
    ],
  });
  const batch = draw(gpu, {
    shader: waterShader,
    geometry: regions,
    blend: 'premultiplied',
    depth: false,
    set: { viewSize: [1, 1] },
  });
  function publish(sprites: Sprite[], view: View) {
    const count = packWater(data, sprites, view);
    if (count < 0) throw new RangeError('Too many visible water regions');
    if (count > 0) regions.write(data.subarray(0, count * waterStride));
    return count;
  }
  return { batch, publish };
}

async function connect(signal: AbortSignal, lost: () => void) {
  const gpu = await init();
  if (signal.aborted) gpu.dispose();
  signal.throwIfAborted();
  signal.addEventListener('abort', () => gpu.dispose(), { once: true });
  void gpu.lost.then(lost);
  gpu.onError(lost);
  gpu.gpu.addEventListener('uncapturederror', lost, { signal });
  return gpu;
}

export async function openGpu(
  canvas: HTMLCanvasElement,
  mode: Mode,
  signal: AbortSignal,
  lost: () => void,
  progress: Progress,
) {
  signal.throwIfAborted();
  const withWater = mode === 'ascent';
  // Weight the startup milestones, not elapsed time. Most of the work on
  // a cold connection is the atlas, which we can measure byte for byte.
  let last = 6;
  progress({ step: 'download', percent: last });
  function received(fraction: number) {
    const percent = 6 + Math.floor(fraction * 72);
    if (percent <= last || signal.aborted) return;
    last = percent;
    progress({ step: fraction === 1 ? 'decode' : 'download', percent });
  }
  // Adapter negotiation and image decoding have no mutual dependency.
  // Do not retain the decoded image once its five subregions are enqueued.
  const [sheet, gpu] = await Promise.all([
    loadAtlas(mode, signal, received).then((atlas) => {
      const close = () => atlas.source.close();
      if (signal.aborted) close();
      signal.throwIfAborted();
      signal.addEventListener('abort', close, { once: true });
      progress({ step: 'graphics', percent: 84 });
      return { atlas, close };
    }),
    connect(signal, lost),
  ]);
  signal.throwIfAborted();
  const atlas = upload(gpu, sheet.atlas);
  sheet.close();
  signal.removeEventListener('abort', sheet.close);

  // Both color and depth have four samples per pixel. Keep 2x at 1280x800
  // and below without allocating a display-sized MSAA pair on a 4K monitor.
  const maxEdge = Math.min(4096, gpu.gpu.limits.maxTextureDimension2D);
  let cssWidth = canvas.clientWidth;
  let cssHeight = canvas.clientHeight;
  let dpr = window.devicePixelRatio;
  let quality = 1;
  let resizedAt = -Infinity;
  // Reading clientWidth after a HUD change forces synchronous style/layout.
  let width = cssWidth;
  let height = cssHeight;
  const observer = new ResizeObserver(([entry]) => {
    width = Math.round(entry.contentRect.width);
    height = Math.round(entry.contentRect.height);
  });
  observer.observe(canvas);
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  function bufferSize(): [number, number] {
    const width = Math.max(1, cssWidth);
    const height = Math.max(1, cssHeight);
    const ceiling = Math.min(
      Math.max(1, dpr),
      2,
      maxEdge / Math.max(width, height),
      Math.sqrt((2560 * 1600) / (width * height)),
    );
    // Preserve at least one sample per CSS pixel on HiDPI displays when
    // possible. The HUD and the input transform use CSS coordinates.
    const floor = Math.min(1, ceiling * 0.8);
    const scale = Math.max(floor, quality * ceiling);
    return [
      Math.max(1, Math.floor(width * scale)),
      Math.max(1, Math.floor(height * scale)),
    ];
  }
  const screen = surface(gpu, canvas, {
    size: bufferSize(),
    alphaMode: 'premultiplied',
    clearColor: [0, 0, 0, 0],
    depth: true,
    msaa: true,
  });
  const capacity = 4096;
  const data = new Float32Array(10 * capacity);
  const quads = geometry(gpu, {
    topology: 'triangle-strip',
    vertexCount: 4,
    buffers: [
      {
        stepMode: 'instance',
        data,
        attributes: {
          bounds: 'float32x4',
          tile: 'float32x4',
          pose: 'float32x2',
        },
      },
    ],
  });
  const batch = draw(gpu, {
    shader,
    geometry: quads,
    blend: 'premultiplied',
    depth: false,
    set: {
      sheet: atlas,
      filtering: sampler(gpu, {
        minFilter: 'linear',
        magFilter: 'linear',
        mipmapFilter: 'linear',
      }),
      viewSize: [1, 1],
    },
  });
  const fruit = createFruitGeometry(gpu, withWater ? 1 : capacity, withWater);
  const fruitBatch = draw(gpu, {
    shader: fruitShader,
    geometry: fruit.geometry,
    cull: 'back',
    blend: 'premultiplied',
    set: { viewSize: [1, 1] },
  });
  const water = withWater ? waterLayer(gpu) : undefined;
  const spray = withWater ? createSpray(gpu) : undefined;
  const aura = withWater ? createAura(gpu) : undefined;
  const pipelines = [
    batch.compile(screen),
    fruitBatch.compile(screen),
    water?.batch.compile(screen),
    aura?.batch.compile(screen),
    spray?.batch.compile(screen),
  ].filter((job) => job !== undefined);
  let compiled = 0;
  progress({ step: 'graphics', percent: 90 });
  await Promise.all(
    pipelines.map(async (job) => {
      await job;
      signal.throwIfAborted();
      progress({
        step: 'graphics',
        percent: 90 + Math.floor((++compiled * 8) / pipelines.length),
      });
    }),
  );
  await gpu.settled();
  signal.throwIfAborted();

  const models: Sprite[] = [];
  const pools: Sprite[] = [];
  const front: Sprite[] = [];
  const viewSize = [1, 1];
  let i = 0;
  function pack(sprite: Sprite, view: View) {
    if (i >= data.length) throw new RangeError('Too many visible sprites');
    data[i++] = sprite.x + view.x;
    data[i++] = sprite.y + view.y;
    data[i++] = sprite.w;
    data[i++] = sprite.h;
    data.set(tiles[sprite.image], i);
    i += 4;
    data[i++] = sprite.rotation ?? 0;
    data[i++] = sprite.alpha ?? 1;
  }

  return (sprites: readonly Sprite[], view: View, scale: number) => {
    if (!width || !height) return;
    const resize = width !== cssWidth || height !== cssHeight;
    // During a live window drag, stretch the existing MSAA attachments
    // briefly instead of allocating a fresh color/depth pair on every RAF.
    if (
      dpr !== window.devicePixelRatio ||
      scale !== quality ||
      (resize && performance.now() - resizedAt >= 96)
    ) {
      cssWidth = width;
      cssHeight = height;
      dpr = window.devicePixelRatio;
      quality = scale;
      resizedAt = performance.now();
      screen.resize(bufferSize());
    }
    if (
      view.width <= 0 ||
      view.height <= 0 ||
      !Number.isFinite(view.x + view.y + view.width + view.height)
    )
      throw new RangeError('Invalid game camera');
    if (viewSize[0] !== view.width || viewSize[1] !== view.height) {
      viewSize[0] = view.width;
      viewSize[1] = view.height;
      batch.set({ viewSize });
      fruitBatch.set({ viewSize });
      water?.batch.set({ viewSize });
      spray?.batch.set({ viewSize });
    }

    // Pack the two atlas layers consecutively, in painter's order, for one
    // upload. The middle draw uses a separate depth-tested instance stream.
    models.length = 0;
    pools.length = 0;
    front.length = 0;
    i = 0;
    const left = -view.x;
    const top = -view.y;
    const right = left + view.width;
    const bottom = top + view.height;
    for (const sprite of sprites) {
      if ((sprite.alpha ?? 1) <= 0) continue;
      if (sprite.water) {
        pools.push(sprite);
        continue;
      }
      // A conservative bound keeps rotated quads, leaves and the deforming
      // hero visible until the entire sprite has passed the viewport.
      const radius = (Math.abs(sprite.w) + Math.abs(sprite.h)) * 0.5;
      if (
        sprite.x + radius < left ||
        sprite.x - radius > right ||
        sprite.y + radius < top ||
        sprite.y - radius > bottom
      )
        continue;
      if (sprite.fruit) models.push(sprite);
      else if (sprite.front) front.push(sprite);
      else pack(sprite, view);
    }
    const backCount = i / 10;
    for (const sprite of front) pack(sprite, view);
    if (i) quads.write(data.subarray(0, i));
    if (models.length > 1)
      models.sort((a, b) => a.fruit!.depth - b.fruit!.depth);
    const count = models.length ? fruit.publish(models, view) : 0;
    const waterCount = pools.length && water ? water.publish(pools, view) : 0;
    const droplets = spray?.publish(view) ?? 0;
    const motes = aura?.publish(view) ?? 0;
    return frame(gpu, (commands) => {
      commands.pass(screen, (pass) => {
        if (aura && motes)
          pass.draw(aura.batch, { firstInstance: 1, instances: motes });
        if (backCount) pass.draw(batch, { instances: backCount });
        if (count) pass.draw(fruitBatch, { instances: count });
        if (spray && droplets) pass.draw(spray.batch, { instances: droplets });
        if (water && waterCount)
          pass.draw(water.batch, { instances: waterCount });
        if (front.length)
          pass.draw(batch, {
            firstInstance: backCount,
            instances: front.length,
          });
        if (aura && motes && view.shutter)
          pass.draw(aura.batch, { instances: 1 });
      });
    }).done;
  };
}
