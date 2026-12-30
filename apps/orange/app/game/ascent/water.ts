import type { Sprite, View } from '../renderer';

export type Water = {
  phase: number;
  rippleX: number;
  rippleAge: number;
  surge: boolean;
  swimmer?: { x: number; y: number; vx: number; vy: number };
};

// Crop long rivers in world coordinates. Keeping the original centre and
// half width lets the shader feather the banks but never the camera edges.
export function waterSpan(sprite: Sprite, view: View) {
  const { water, x, y, w, h, alpha = 1 } = sprite;
  if (!water || alpha <= 0 || w <= 0 || h <= 0) return;
  const top = y - h / 2;
  if (top + h + view.y <= 0 || top + view.y >= view.height + 96) return;
  const left = Math.max(x - w / 2, -view.x);
  const right = Math.min(x + w / 2, view.width - view.x);
  if (right <= left) return;
  return { left, right, top, water };
}

function waterOrder(a: Sprite, b: Sprite) {
  return (a.water?.surge ? 1 : 0) - (b.water?.surge ? 1 : 0);
}

export const waterStride = 16;
export function packWater(buffer: Float32Array, sprites: Sprite[], view: View) {
  let i = 0;
  for (const sprite of sprites.sort(waterOrder)) {
    const span = waterSpan(sprite, view);
    if (!span) continue;
    if (i + waterStride > buffer.length) return -1;
    const { left, right, top, water } = span;
    buffer[i++] = left + view.x;
    buffer[i++] = top + view.y;
    buffer[i++] = right - left;
    buffer[i++] = sprite.h;
    buffer[i++] = left;
    buffer[i++] = water.phase;
    buffer[i++] = water.rippleX;
    buffer[i++] = water.rippleAge;
    buffer[i++] = water.swimmer?.x ?? 0;
    buffer[i++] = water.swimmer ? water.swimmer.y - top : -1;
    buffer[i++] = water.swimmer?.vx ?? 0;
    buffer[i++] = water.swimmer?.vy ?? 0;
    buffer[i++] = sprite.x;
    buffer[i++] = sprite.w / 2;
    buffer[i++] = Math.min(1, sprite.alpha ?? 1);
    buffer[i++] = water.surge ? 1 : 0;
  }
  return i / waterStride;
}
