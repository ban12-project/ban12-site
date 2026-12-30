import { draw, type Gpu, storage } from 'vgpu';
import { grounds, pool, thorns } from './ascent/path';
import shader from './aura.wgsl';
import type { View } from './renderer';

// One draw, with no per-particle CPU simulation, atlas lookups or uploads.
// The instance index seeds a stable cloud. Only these 48 bytes of camera,
// player and weather data change while crossing the orchard.
export function createAura(gpu: Gpu) {
  // Four tufts of four leaves on each safe ledge. Upload the immutable
  // terrain once. The vertex shader parts the leaves around the vesicle.
  const beds = grounds.filter((p) => !thorns.some((t) => t.y === p.y));
  const segments = beds.map((p) => [p.x, p.y, p.w, p.chapter]);
  // The riverbed is lower than any walkable ledge. Give the underwater
  // reeds a separate tag and distribute the tufts across the full basin.
  const width = (pool.right - pool.x) / 6;
  for (let i = 0; i < 6; i++)
    segments.push([pool.x + width * i, pool.bottom, width, -1]);
  const roots = new Float32Array(segments.flat());
  const banks = storage(gpu, roots.byteLength, 'read');
  banks.write(roots);
  const weather = {
    windowSize: [1, 1, 0, 0],
    light: [0, 0, 0, 0],
    actor: [0, 0, 0, 0],
  };
  const batch = draw(gpu, {
    shader,
    vertices: 6,
    depth: false,
    blend: 'premultiplied',
    set: { weather, banks },
  });
  function publish(view: View) {
    const a = view.aura;
    if (!a) return 0;
    const { windowSize, light, actor } = weather;
    windowSize[0] = view.width;
    windowSize[1] = view.height;
    windowSize[2] = view.x;
    windowSize[3] = view.y;
    light[0] = a.time;
    light[1] = a.chapter;
    light[2] = a.power;
    light[3] = view.shutter ?? 0;
    actor[0] = a.heroX + view.x;
    actor[1] = a.heroY + view.y;
    actor[2] = a.velocityX;
    actor[3] = a.home;
    batch.set({ weather });
    return (
      8 +
      segments.length * 16 +
      Math.min(480, Math.floor(110 + (view.width * view.height) / 3700))
    );
  }
  return { batch, publish };
}
