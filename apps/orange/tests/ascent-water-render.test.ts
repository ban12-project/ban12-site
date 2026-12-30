import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  packWater,
  type Water,
  waterSpan,
  waterStride,
} from '../app/game/ascent/water.ts';
import type { Sprite, View } from '../app/game/renderer';

const still: Water = { phase: 1.25, rippleX: 2250, rippleAge: 2, surge: false };
const pool: Sprite = {
  image: 'aqua',
  x: 2600,
  y: -400,
  w: 1800,
  h: 800,
  water: still,
};
const view: View = { x: -2000, y: 960, width: 840, height: 690 };

test('a long river clips to the screen while the wave and impact stay in world coordinates', () => {
  const data = new Float32Array(waterStride);
  for (const shift of [0, 97, 456]) {
    const camera = { ...view, x: view.x - shift, y: view.y + shift };
    assert.equal(packWater(data, [pool], camera), 1);
    assert.deepEqual(Array.from(data), [
      0,
      160 + shift,
      840,
      800,
      2000 + shift,
      1.25,
      2250,
      2,
      0,
      -1,
      0,
      0,
      2600,
      900,
      1,
      0,
    ]);
  }
  const bank = waterSpan(pool, { ...view, x: -3020 });
  assert.ok(bank);
  assert.equal(bank.left, 3020);
  assert.equal(bank.right, 3500);
  assert.equal(bank.top, -800);
});

test('the hot surge covers clear water regardless of scene insertion order', () => {
  const data = new Float32Array(waterStride * 2);
  const tide: Sprite = {
    ...pool,
    y: -210,
    alpha: 0.75,
    water: { ...still, surge: true },
  };
  assert.equal(packWater(data, [tide, pool], view), 2);
  assert.equal(data[waterStride - 1], 0);
  assert.equal(data[waterStride * 2 - 1], 1);
  assert.equal(data[waterStride * 2 - 2], 0.75);
  assert.equal(data[waterStride + 1], 350);
  assert.equal(packWater(data, [pool, tide, pool], view), -1);
});

test('offscreen pools are culled but a crest can reach over the lower edge', () => {
  const data = new Float32Array(waterStride);
  const lower = view.height - view.y + pool.h / 2;
  const below = { ...pool, y: lower + 98 };
  const above = { ...pool, y: -view.y - pool.h / 2 - 1 };
  const left = { ...pool, x: -view.x - pool.w / 2 };
  assert.equal(
    packWater(data, [above, left, below, { ...pool, alpha: 0 }], view),
    0,
  );
  assert.equal(packWater(data, [below, { ...pool, y: lower + 8 }], view), 1);
  assert.equal(data[1], view.height + 8);
});

test('the swimmer and bow wave are anchored to the river even during a dive', () => {
  const data = new Float32Array(waterStride);
  const active = {
    ...pool,
    water: { ...still, swimmer: { x: 2211, y: -601, vx: 211, vy: -118 } },
  };
  for (const shift of [0, 40, 80]) {
    assert.equal(
      packWater(data, [active], {
        ...view,
        x: view.x - shift,
        y: view.y - shift,
      }),
      1,
    );
    assert.deepEqual(Array.from(data.slice(8, 12)), [2211, 199, 211, -118]);
  }
});
