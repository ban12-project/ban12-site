// Build material textures and one fallback still per chapter. This path
// never encodes a web movie and doesn't require a video master.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { shots } from '../../app/film-shots.ts';
import { sources } from './materials.ts';

const [source, dest] = process.argv.slice(2);
if (!source || !dest)
  throw new Error('Expected: <source directory> <web asset directory>');
const render = join(import.meta.dirname, 'render.ts');
function convert(
  input: string[],
  name: string,
  quality: number,
  data?: Buffer,
) {
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      ...input,
      '-frames:v',
      '1',
      '-pix_fmt',
      'bgra',
      '-vcodec',
      'libwebp',
      '-quality',
      String(quality),
      join(dest, `${name}.webp`),
    ],
    { input: data },
  );
}
mkdirSync(join(dest, 'textures'), { recursive: true });
for (const image of sources(source)) {
  const { decode, key, width, height, quality } = image;
  convert(decode(width, height), `textures/${key}`, quality, image.data);
}
const tmp = mkdtempSync(join(tmpdir(), 'orange-stills-'));
try {
  for (const layout of ['tall', 'wide']) {
    const times = shots.map((shot) => String(shot.still));
    execFileSync(
      process.execPath,
      ['--experimental-strip-types', render, source, layout, tmp, ...times],
      { stdio: 'inherit' },
    );
    const [w, h] = layout === 'tall' ? [720, 1280] : [1280, 800];
    for (const [index, t] of times.entries()) {
      convert(
        [
          '-i',
          join(tmp, `${layout}-${t}.png`),
          '-vf',
          `scale=${w}:${h}:flags=lanczos`,
        ],
        `${layout}-${index}`,
        84,
      );
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
