import { type Gpu, init, surface } from 'vgpu';
import citrus from './citrus.wgsl';
import lens from './lens.wgsl';
import {
  type Materials,
  makeRenderer,
  materials,
  materialTexture,
} from './pipeline';
import pores from './pores.wgsl';

async function load(gpu: Gpu, key: keyof Materials, signal: AbortSignal) {
  const response = await fetch(`/film/textures/${key}.webp`, { signal });
  if (!response.ok) throw new Error(`Missing orange material ${key}`);
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
  });
  try {
    signal.throwIfAborted();
    const size: [number, number] = [bitmap.width, bitmap.height];
    const resource = materialTexture(gpu, key, size);
    gpu.gpu.queue.copyExternalImageToTexture(
      { source: bitmap },
      { texture: resource.gpu },
      size,
    );
    return [key, resource] as const;
  } finally {
    bitmap.close();
  }
}

// Only called while approaching the exhibition. No clock or continuous
// rendering loop. Back pressure keeps the most recent scroll sample.
export async function openScene(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  ready: () => void,
  lost: () => void,
) {
  signal.throwIfAborted();
  const gpu = await init();
  const dispose = () => gpu.dispose();
  try {
    signal.throwIfAborted();
    signal.addEventListener('abort', dispose, { once: true });
    const fail = () => {
      if (!signal.aborted) lost();
    };
    void gpu.lost.then(fail);
    gpu.gpu.addEventListener(
      'uncapturederror',
      (event) => {
        console.warn('Citrus WebGPU', event.error?.message);
        fail();
      },
      { signal },
    );
    const soft = gpu.gpu.adapterInfo?.isFallbackAdapter;
    const scrollingPixels = soft ? 120_000 : 850_000;
    const stillPixels = soft ? 480_000 : 2_100_000;
    const output = surface(gpu, canvas, {
      size: [1, 1],
      autoResize: false,
      alphaMode: 'opaque',
    });
    const textures = await Promise.all(
      materials.map((key) => load(gpu, key, signal)),
    );
    signal.throwIfAborted();
    const draw = await makeRenderer(
      gpu,
      output,
      citrus,
      lens,
      pores,
      Object.fromEntries(textures) as Materials,
    );
    let queued: { time: number; moving: boolean } | undefined;
    let pending = 0;
    let first = true;
    function request(time: number, moving: boolean) {
      if (signal.aborted || document.hidden) return;
      if (pending >= 2) {
        queued = { time, moving };
        return;
      }
      queued = undefined;
      try {
        const w = canvas.clientWidth,
          h = canvas.clientHeight;
        if (!w || !h) return;
        const budget = moving ? scrollingPixels : stillPixels;
        const dpr = Math.min(
          devicePixelRatio,
          Math.sqrt(budget / (w * h)),
          gpu.gpu.limits.maxTextureDimension2D / Math.max(w, h),
        );
        const width = Math.max(1, Math.round(w * dpr)),
          height = Math.max(1, Math.round(h * dpr));
        if (output.size[0] !== width || output.size[1] !== height)
          output.resize([width, height]);
        draw(time, moving ? 12 : 36);
        ++pending;
        void gpu.gpu.queue.onSubmittedWorkDone().then(() => {
          --pending;
          if (signal.aborted) return;
          // Publish the last settled pose only after its GPU work completes.
          // Scroll progress on its own can be ahead of the displayed frame.
          if (first || !moving) canvas.dataset.rendered = time.toFixed(4);
          if (first) {
            first = false;
            ready();
          }
          if (queued) request(queued.time, queued.moving);
        }, fail);
      } catch (error) {
        console.warn('Citrus WebGPU', error);
        fail();
      }
    }
    return request;
  } catch (err) {
    if (!signal.aborted) console.warn('Citrus setup', err);
    signal.removeEventListener('abort', dispose);
    if (!gpu.disposed) dispose();
    throw err;
  }
}
