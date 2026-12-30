import { draw, type Gpu, geometry } from 'vgpu';
import type { View } from './renderer';
import shader from './spray.wgsl';

export type Shower = {
  x: number;
  y: number;
  t: number;
  kind: 'dust' | 'mist' | 'nectar' | 'petals' | 'embers' | 'breach';
  seed: number;
};

const types = { dust: 0, mist: 1, nectar: 2, petals: 3, embers: 4, breach: 5 };

// Each instance is a cluster of sixteen independent particles. All of
// their ballistic paths, rotation, depth and focus live on the GPU. A
// normal impulse costs 24 bytes, a soil eruption four groups (96 bytes).
export function createSpray(gpu: Gpu) {
  const stride = 6;
  const data = new Float32Array(64 * stride);
  const mesh = geometry(gpu, {
    topology: 'triangle-list',
    vertexCount: 16 * 6,
    buffers: [
      {
        stepMode: 'instance',
        data,
        attributes: { origin: 'float32x4', groupInfo: 'float32x2' },
      },
    ],
  });
  const batch = draw(gpu, {
    geometry: mesh,
    shader,
    depth: { write: false, compare: 'less-equal' },
    blend: 'premultiplied',
    set: { viewSize: [1, 1] },
  });
  function publish(view: View) {
    const events = view.showers;
    if (!events?.length) return 0;
    let i = 0;
    // Newest events win if a chain reaction hits the cosmetic budget.
    for (let j = events.length - 1; j >= 0 && i < data.length; j--) {
      const { x, y, t, kind, seed } = events[j];
      const groups = kind === 'breach' ? 4 : 1;
      for (let g = 0; g < groups && i < data.length; g++) {
        data[i++] = x + view.x;
        data[i++] = y + view.y;
        data[i++] = t;
        data[i++] = types[kind];
        data[i++] = seed;
        data[i++] = g;
      }
    }
    mesh.write(data.subarray(0, i));
    return i / stride;
  }
  return { batch, publish };
}
