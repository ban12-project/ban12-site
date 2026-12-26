import {
  compute,
  effect,
  frame,
  type Gpu,
  type ShaderSource,
  sampler,
  storage,
  type Target,
  type Texture,
  target,
  texture,
} from 'vgpu';
import { droplets, pose, writeDrops } from './motion.ts';

export const materials = [
  'flesh',
  'peel',
  'orchard',
  'leaf',
  'pores',
  'kraft',
  'wood',
  'ink',
] as const;
export type Materials = Record<(typeof materials)[number], Texture>;

// Only the relief contains subpixel detail with a strong specular response.
const levels = 6;
export function materialTexture(
  gpu: Gpu,
  key: keyof Materials,
  size: [number, number],
) {
  const relief = key === 'pores';
  return texture(gpu, {
    kind: '2d',
    size,
    format: 'rgba8unorm',
    usage: relief
      ? ['texture_binding', 'copy_dst', 'render_attachment', 'storage_binding']
      : ['texture_binding', 'copy_dst', 'render_attachment'],
    mipLevelCount: relief ? levels : 1,
    label: key,
  });
}

async function filterRelief(gpu: Gpu, shader: ShaderSource, map: Texture) {
  const filter = compute(gpu, shader);
  try {
    await filter.compile();
    const view = (baseMipLevel: number) =>
      map.createView({ baseMipLevel, mipLevelCount: 1 });
    const [width, height = 1] = map.size;
    frame(gpu, (commands) => {
      for (let i = 1; i < levels; i++) {
        filter.set({ source: view(i - 1), outputMap: view(i) });
        commands.computePass((pass) =>
          pass.dispatch(
            filter,
            Math.ceil((width >> i) / 8),
            Math.ceil((height >> i) / 8),
          ),
        );
      }
    });
  } finally {
    filter.dispose();
  }
}

// Identical geometry, lighting, and time evaluation on the canvas and in the
// offline master. Only pixel budget, lens samples and texture resolution vary.
export async function makeRenderer(
  gpu: Gpu,
  output: Target,
  citrus: ShaderSource,
  lens: ShaderSource,
  pores: ShaderSource,
  textures: Materials,
) {
  const linear = sampler(gpu, { minFilter: 'linear', magFilter: 'linear' });
  const repeatLinear = sampler(gpu, {
    addressModeU: 'repeat',
    addressModeV: 'repeat',
    minFilter: 'linear',
    magFilter: 'linear',
    mipmapFilter: 'linear',
  });
  const scene = target(gpu, { size: output.size, format: 'rgba16float' });
  const data = new Float32Array(8 * droplets.length);
  const drops = storage(gpu, data.byteLength, 'read');
  const trace = effect(gpu, citrus, {
    set: {
      lens: { size: output.size, time: 0, count: 0, ...pose(0) },
      linear,
      repeatLinear,
      drops,
      ...textures,
    },
  });
  const finish = effect(gpu, lens, {
    set: { linear, source: scene, aperture: { samples: 48 } },
  });
  await Promise.all([
    trace.compile(scene),
    finish.compile(output),
    filterRelief(gpu, pores, textures.pores),
  ]);
  return (time: number, samples = 48) => {
    const size = output.size;
    if (size[0] !== scene.size[0] || size[1] !== scene.size[1])
      scene.resize(size);
    const count = writeDrops(data, time);
    if (count) drops.write(data);
    trace.set({ lens: { size, time, count, ...pose(time) } });
    finish.set({ aperture: { samples } });
    frame(gpu, (commands) => {
      commands.pass(scene, trace);
      commands.pass(output, finish);
    });
  };
}
