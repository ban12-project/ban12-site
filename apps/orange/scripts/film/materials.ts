import { join } from 'node:path';
import type { Materials } from '../../app/film/pipeline.ts';
import { bakeRind, poreSize, responseSize } from './rind.ts';

// File, master dimensions, browser dimensions, WebP quality. All paths are
// relative to the source download directory except for our own carton art.
type Image = [string, number, number, number, number, number];
const images: Record<keyof Materials, Image> = {
  flesh: ['36346389.jpg', 6144, 4608, 3584, 2688, 87],
  peel: [
    '29586322.jpg',
    responseSize,
    responseSize,
    responseSize,
    responseSize,
    96,
  ],
  orchard: ['11502755.jpg', 192, 288, 192, 288, 83],
  leaf: ['5869661.jpg', 640, 1216, 480, 912, 91],
  pores: ['29586322.jpg', poreSize, poreSize, poreSize, poreSize, 94],
  kraft: ['paper.jpg', 1024, 1024, 512, 512, 76],
  wood: ['wood.jpg', 1024, 1024, 864, 864, 80],
  ink: ['carton.png', 2048, 512, 1536, 384, 97],
};

export function sources(dir: string) {
  const rind = bakeRind(join(dir, images.peel[0]));
  return (Object.keys(images) as (keyof Materials)[]).map((key) => {
    const [file, w, h, width, height, quality] = images[key];
    const path = join(key === 'ink' ? import.meta.dirname : dir, file);
    // One atlas in both renderers. The leaf and bark occupy 1088 and 128
    // rows respectively. Crop before scaling to retain the small veins.
    const data = key === 'pores' || key === 'peel' ? rind[key] : undefined;
    const input = data
      ? ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', '-']
      : ['-i', path];
    let filter = '';
    if (key === 'leaf') {
      input.push('-i', join(dir, '29586322.jpg'));
      filter =
        '[0:v]crop=640:1088:2112:1880[blade];[1:v]crop=640:128:3024:1824[bark];[blade][bark]vstack,';
    }
    const decode = (x: number, y: number) => [
      ...input,
      filter ? '-filter_complex' : '-vf',
      `${filter}scale=${x}:${y}:flags=lanczos`,
    ];
    return { key, w, h, width, height, quality, decode, data };
  });
}
