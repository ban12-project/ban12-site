import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  delivery,
  type Leap,
  leapTime,
  portrait,
  projectLeap,
  type Stage,
} from '../app/game/depth.ts';
import { LAUNCH } from '../app/game/engine.ts';
import type { Sprite } from '../app/game/renderer';

test('the pinball returns to the launcher or the boat after moving towards the viewer', () => {
  for (const kind of ['enter', 'win', 'chain', 'catch'] as const) {
    const leap: Leap = { x: 206, y: 181, kind, age: 0 };
    const start = projectLeap(leap, 421);
    assert.equal(start.x, leap.x);
    assert.equal(start.y, leap.y);
    leap.age = leapTime[kind] / 2;
    const mid = projectLeap(leap, 421);
    const items: Sprite[] = [];
    portrait(items, leap, 421);
    assert.equal(items.filter((s) => s.fruit).length, 1);
    assert.equal(items.at(-1)?.fruit?.vesicle, undefined);
    assert.ok(mid.depth > start.depth && mid.depth < 1);
    assert.ok(mid.radius > start.radius);
    if (kind !== 'catch') {
      assert.ok(items.some((s) => s.image === 'rind' && s.front));
      assert.ok(items.some((s) => s.image === 'pith' && !s.front));
    }
    leap.age = leapTime[kind];
    const end = projectLeap(leap, 421);
    const dest = kind === 'win' ? { x: 421, y: 686 } : LAUNCH;
    assert.ok(Math.hypot(end.x - dest.x, end.y - dest.y) < 0.01);
    assert.equal(end.depth, start.depth);
  }
});

test('a chain passes beside the board and lands on the same counter as a single pickup', () => {
  const stage: Stage = {
    x: 410,
    y: 63,
    width: 1420,
    height: 872,
    harvest: { x: 381, y: -32 },
  };
  for (const side of [-1, 1]) {
    const from = { x: 300 + side * 124, y: 402 };
    const a = delivery(from, stage, 0.5, true, side);
    const b = delivery(from, stage, 0.5, false, side);
    assert.ok(a.z > b.z && a.radius > b.radius);
    assert.ok(side === -1 ? a.x < 0 : a.x > 600);
    assert.ok(
      a.x - a.radius + stage.x > 0 && a.x + a.radius + stage.x < stage.width,
    );
    for (const chain of [true, false]) {
      const end = delivery(from, stage, 1, chain, side);
      assert.deepEqual(
        [end.x, end.y, end.z],
        [stage.harvest.x, stage.harvest.y, 0],
      );
    }
  }
});
