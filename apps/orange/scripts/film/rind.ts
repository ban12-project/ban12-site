import { execFileSync } from 'node:child_process';

// Source coordinates in Olga Lazurenko's 5184 × 3456 photograph. Treat the
// foreground orange as a light probe. Never project the still on the mesh.
const side = 2240;
const left = 986;
const top = 654;
export const responseSize = 160;
export const poreSize = 384;
const byte = (v: number) => Math.round(Math.min(255, Math.max(0, v)));
const pixel = (x: number, y: number) => 3 * (y * side + x);

// Three separable box passes give a soft low pass without a native dependency.
function smooth(input: Float32Array, size: number, radius: number) {
  let src = input.slice();
  let dest = new Float32Array(src.length);
  for (let pass = 0; pass < 6; pass++) {
    for (let y = 0; y < size; y++) {
      const row = y * size;
      let sum = src[row] * radius;
      for (let k = 0; k <= radius; k++) sum += src[row + k];
      for (let x = 0; x < size; x++) {
        dest[x * size + y] = sum / (2 * radius + 1);
        sum += src[row + Math.min(size - 1, x + radius + 1)];
        sum -= src[row + Math.max(0, x - radius)];
      }
    }
    [src, dest] = [dest, src];
  }
  return src;
}

function lightResponse(rgb: Buffer) {
  const size = responseSize;
  const step = side / size;
  const out = Buffer.alloc(size * size * 3);
  for (let c = 0; c < 3; c++) {
    const plane = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let u = ((x + 0.5) * 2) / size - 1;
        let v = ((y + 0.5) * 2) / size - 1;
        // Continue the measured falloff past the twig and the two leaves
        // on the lower right. Keep every sample inside the photograph's rim.
        const radial = Math.max(1, Math.hypot(u, v) / 0.94);
        u /= radial;
        v /= radial;
        const occluded = v > 0.475 - 0.64 * u || (u > 0.54 && v > -0.31);
        if (occluded) {
          v = Math.min(v, 0.83);
          u = Math.min(0.53, 0.49 - v * 1.17);
        }
        const sx = Math.round(((1 + u) * side) / 2 - step / 2);
        const sy = Math.round(((1 + v) * side) / 2 - step / 2);
        let sum = 0;
        for (let j = 0; j < step; j++) {
          let i = pixel(sx, sy) + c;
          for (let k = 0; k < step; k++, i += 3) sum += rgb[i];
        }
        plane[y * size + x] = sum / (step * step);
      }
    }
    const low = smooth(plane, size, 3);
    for (let i = 0; i < low.length; i++) out[i * 3 + c] = byte(low[i]);
  }
  return out;
}

// Remove grain and broad illumination from the same patch before computing
// slopes. Overlap opposite edges so rotating past a UV boundary is seamless.
function relief(rgb: Buffer) {
  const size = poreSize;
  const pad = 128;
  const span = size + pad;
  const surface = new Float32Array(span * span);
  for (let y = 0; y < span; y++) {
    for (let x = 0; x < span; x++) {
      const i = pixel(1824 - left + x, 1742 - top + y);
      surface[y * span + x] = rgb[i + 1] + 0.3 * rgb[i];
    }
  }
  const fine = smooth(surface, span, 2);
  const wide = smooth(surface, span, 22);
  const detail = smooth(surface, span, 1);
  const height = new Float32Array(size * size);
  const fade = (x: number) =>
    0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, x / pad));
  for (let y = 0; y < span; y++) {
    for (let x = 0; x < span; x++) {
      const i = y * span + x;
      const wx = fade(Math.min(x, span - x));
      const wy = fade(Math.min(y, span - y));
      const v = (fine[i] - wide[i] + (detail[i] - fine[i]) * 0.31) / 6.45;
      height[(y % size) * size + (x % size)] += wx * wy * v;
    }
  }
  const get = (x: number, y: number) =>
    height[((y + size) % size) * size + ((x + size) % size)];
  const out = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = 3 * (y * size + x);
      out[i] = byte(128 + 53 * (get(x - 3, y) - get(x + 3, y)));
      out[i + 1] = byte(128 + 53 * (get(x, y - 3) - get(x, y + 3)));
      out[i + 2] = byte(128 + 49 * get(x, y));
    }
  }
  return out;
}

export function bakeRind(path: string) {
  const rgb = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      path,
      '-vf',
      `crop=${side}:${side}:${left}:${top}`,
      '-frames:v',
      '1',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      '-',
    ],
    { maxBuffer: side * side * 3 + 1024 },
  );
  return { peel: lightResponse(rgb), pores: relief(rgb) };
}
