// Offline vgpu renderer. See docs/film.md for sources and reproduction steps.
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { prepareShader } from '@vgpu/wgsl/prepare';
import { type Gpu, init, target } from 'vgpu/node';
import {
  type Materials,
  makeRenderer,
  materialTexture,
} from '../../app/film/pipeline.ts';
import { duration as seconds } from '../../app/film-shots.ts';
import { sources } from './materials.ts';

const [assets, orientation, out, ...times] = process.argv.slice(2);
if (!assets || !['wide', 'tall'].includes(orientation) || !out)
  throw new Error(
    'Expected: <source directory> wide|tall <output directory> [still times in seconds...]',
  );
const tall = orientation === 'tall';
const size: [number, number] = tall ? [1080, 1920] : [1920, 1200];
const [width, height] = size;
const fps = 30;
const rec709 = [
  '-colorspace',
  'bt709',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
];
if (
  times.some((time) => !Number.isFinite(+time) || +time < 0 || +time > seconds)
)
  throw new Error(`Still times must be between 0 and ${seconds} seconds`);
const ffmpeg = ['-hide_banner', '-loglevel', 'error', '-y'];
const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', size.join('x')];
const shader = (name: string) =>
  prepareShader(
    readFileSync(new URL(`../../app/film/${name}`, import.meta.url), 'utf8'),
  );

function upload(gpu: Gpu, source: ReturnType<typeof sources>[number]) {
  const { key, w, h, decode } = source;
  const data = execFileSync(
    'ffmpeg',
    [...ffmpeg, ...decode(w, h), '-pix_fmt', 'rgba', '-f', 'rawvideo', '-'],
    { input: source.data, maxBuffer: w * h * 4 + 1024 },
  );
  const image = materialTexture(gpu, key, [w, h]);
  gpu.gpu.queue.writeTexture(
    { texture: image.gpu },
    data,
    { bytesPerRow: w * 4 },
    [w, h],
  );
  return image;
}

async function render(gpu: Gpu) {
  const print = target(gpu, { size });
  const textures = Object.fromEntries(
    sources(assets).map((source) => [source.key, upload(gpu, source)]),
  ) as Materials;
  const draw = await makeRenderer(
    gpu,
    print,
    shader('citrus.wgsl'),
    shader('lens.wgsl'),
    shader('pores.wgsl'),
    textures,
  );
  async function expose(time: number) {
    draw(time);
    return print.color.read({ mipLevel: 0, region: 'all' });
  }
  mkdirSync(out, { recursive: true });
  if (times.length) {
    for (const time of times) {
      const frame = await expose(Number(time));
      const png = execFileSync(
        'ffmpeg',
        [
          ...ffmpeg,
          ...raw,
          '-i',
          '-',
          '-frames:v',
          '1',
          '-f',
          'image2pipe',
          '-vcodec',
          'png',
          '-',
        ],
        { input: frame, maxBuffer: width * height * 5 },
      );
      writeFileSync(join(out, `${orientation}-${Number(time)}.png`), png);
    }
    return;
  }

  const temp = join(out, `${orientation}.tmp.mp4`);
  const encoder = spawn(
    'ffmpeg',
    [
      ...ffmpeg,
      ...raw,
      '-r',
      String(fps),
      '-i',
      '-',
      '-an',
      '-vf',
      'scale=out_color_matrix=bt709:out_range=tv',
      ...rec709,
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '18',
      '-g',
      String(fps),
      '-movflags',
      '+faststart',
      temp,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  );
  // A short shutter integrates actual intermediate poses, including
  // disocclusions around the cut. The browser and stills use one exact pose.
  const exposure = new Uint32Array(width * height * 4);
  async function shutter(time: number) {
    if (time < 4.08 || time > 8.83) return expose(time);
    const samples = 5;
    const interval = 0.26 / fps;
    exposure.fill(0);
    for (let i = 0; i < samples; i++) {
      const pixels = await expose(
        time + interval * ((i + 0.5) / samples - 0.5),
      );
      // Approximate linear light so small highlights survive the exposure.
      for (let j = 0; j < pixels.length; j++)
        exposure[j] += pixels[j] * pixels[j];
    }
    const frame = new Uint8Array(exposure.length);
    for (let j = 0; j < frame.length; j++)
      frame[j] = Math.round(Math.sqrt(exposure[j] / samples));
    return frame;
  }
  async function* frames() {
    for (let i = 0; i < seconds * fps; i++) {
      yield await shutter(i / fps);
      if (i % fps === 0)
        console.log(`${orientation}  ${i / fps}s / ${seconds}s`);
    }
  }
  const [[code]] = await Promise.all([
    once(encoder, 'close'),
    pipeline(frames(), encoder.stdin),
  ]);
  if (code !== 0) throw new Error('Encoding failed');
  renameSync(temp, join(out, `${orientation}.mp4`));
}

const gpu = await init({ powerPreference: 'high-performance' });
try {
  await render(gpu);
} finally {
  gpu.dispose();
}
