import type { Strain } from './ascent/elastic';
import type { Water } from './ascent/water';
import type { Mode, tiles } from './atlas';
import type { Shower } from './spray';
import { submissions } from './submissions';

export type SpriteName = keyof typeof tiles;

// All drawing coordinates stay in board units. The camera can see beyond
// the walls without moving the DOM hit target or changing the simulation.
export type View = {
  x: number;
  y: number;
  width: number;
  height: number;
  shutter?: number;
  showers?: Shower[];
  aura?: {
    time: number;
    chapter: number;
    heroX: number;
    heroY: number;
    velocityX: number;
    home: number;
    power: number;
  };
};

export type Sprite = {
  image: SpriteName;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  alpha?: number;
  fruit?: {
    yaw: number;
    pitch: number;
    blink: number;
    depth: number;
    vesicle?: boolean;
    strain?: Strain;
  };
  water?: Water;
  front?: boolean;
};

export type Renderer = {
  draw(sprites: readonly Sprite[], view: View): void;
  dispose(): void;
};

export type Startup = {
  percent: number;
  step: 'boot' | 'download' | 'decode' | 'graphics' | 'ready';
};

export type Progress = (state: Startup) => void;

// A returning React Activity can mount on the same canvas while an earlier
// atlas or pipeline is still loading. Only the latest mount owns its surface.
const owners = new WeakMap<HTMLCanvasElement, AbortController>();

export async function createRenderer(
  gpuCanvas: HTMLCanvasElement,
  mode: Mode,
  onLost: () => void,
  lifetime: AbortSignal,
  progress: Progress,
): Promise<Renderer> {
  lifetime.throwIfAborted();
  owners.get(gpuCanvas)?.abort();
  progress({ step: 'boot', percent: 0 });
  if (!globalThis.navigator?.gpu) throw new Error('当前浏览器无法使用 WebGPU');
  const controller = new AbortController();
  const { signal } = controller;
  lifetime.addEventListener('abort', () => controller.abort(), {
    once: true,
    signal,
  });
  owners.set(gpuCanvas, controller);
  signal.addEventListener(
    'abort',
    () => {
      owners.delete(gpuCanvas);
      delete gpuCanvas.dataset.renderer;
    },
    { once: true },
  );

  let ready = false;
  function lost() {
    if (signal.aborted) return;
    controller.abort();
    if (ready) onLost();
  }

  try {
    const { openGpu } = await import('./gpu');
    const render = await openGpu(gpuCanvas, mode, signal, lost, progress);
    signal.throwIfAborted();
    gpuCanvas.dataset.renderer = 'vgpu';
    ready = true;
    progress({ step: 'ready', percent: 100 });
    return {
      draw: submissions(signal, render, lost),
      dispose() {
        controller.abort();
      },
    };
  } catch (error) {
    controller.abort();
    throw error;
  }
}
