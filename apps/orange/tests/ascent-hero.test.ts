import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCamera, type Frame } from '../app/game/ascent/camera.ts';
import { groundOffset } from '../app/game/ascent/contact.ts';
import { createHero, hanging } from '../app/game/ascent/hero.ts';
import { landscape, skies, vista } from '../app/game/ascent/landscape.ts';
import { signals } from '../app/game/ascent/wild.ts';
import {
  advance,
  createWorld,
  flowers,
  goal,
  onScreen,
  platforms,
  type WorldEvent,
} from '../app/game/ascent/world.ts';
import type { Sprite } from '../app/game/renderer';

function scene(collected: number[], checkpoint = 0, won = false) {
  const w = createWorld({ checkpoint, won, collected });
  const camera = createCamera(w),
    hero = createHero();
  let time = 0;
  function draw(
    events: WorldEvent[] = [],
    home = 0,
    aspect = 1.6,
    calm = false,
  ) {
    const pose = onScreen(w);
    const dt = 1 / 60;
    time += dt;
    const f: Frame = {
      view: camera(pose, dt, aspect, home),
      dt,
      time,
      home,
      breach: 1,
      calm,
    };
    const items: Sprite[] = [];
    landscape(items, pose, f);
    const player = hero(items, pose, f, events);
    const bodies = items.filter((s) => s.fruit);
    assert.equal(bodies.length, 1);
    assert.ok(player?.fruit?.vesicle);
    assert.ok(
      items.every((s) =>
        [s.x, s.y, s.w, s.h, s.alpha ?? 1, s.rotation ?? 0].every(
          Number.isFinite,
        ),
      ),
    );
    assert.equal(player, bodies[0]);
    return { player, items, f };
  }
  return { w, draw };
}

test('Each route and every blossom count display one vesicle, including during the jump and landing', () => {
  for (let n = 0; n <= flowers.length; n++) {
    const { w, draw } = scene(flowers.slice(0, n).map((f) => f.id));
    const d = draw().player.w;
    for (let i = 0; i < 110; i++) {
      const events = advance(w, { move: 0, jump: i < 34 }, 1 / 60);
      const { player } = draw(events);
      assert.equal(player.w, d);
      assert.equal(w.r, 17);
    }
    for (const p of platforms) {
      const view = scene(w.collected, p.id);
      assert.equal(view.draw().player.w, d);
    }
  }
});

test('The base of the actual membrane stays on the lit lip during squash, turn and recoil', () => {
  for (const aspect of [390 / 844, 1.6, 2.22]) {
    const { w, draw } = scene([]);
    for (let i = 0; i < 180; i++) {
      const events = advance(
        w,
        { move: i < 15 ? 1 : i < 25 ? -1 : 0, jump: i >= 70 && i < 112 },
        1 / 60,
      );
      const { player } = draw(events, 0, aspect);
      if (w.ground < 0 || w.previousY !== w.y) continue;
      const { pitch, yaw, strain } = player.fruit!;
      const contact = groundOffset(pitch, yaw, player.rotation!, strain!);
      assert.ok(Math.abs(player.y + (player.w * contact) / 2.56 - w.y) < 1e-4);
    }
  }
});

test('Each collectible is a flower or lantern, and the five sky paintings cover every transition', () => {
  const { w, draw } = scene([]);
  const { items } = draw();
  assert.ok(items.some((s) => s.image === 'lantern'));
  assert.ok(items.some((s) => s.image === 'blossom'));
  assert.equal(skies.length, 5);
  for (const aspect of [0.46, 1.6, 2.2]) {
    for (const calm of [true, false]) {
      for (let x = 0; x <= goal.x; x += 26) {
        w.x = x;
        w.chapter = platforms.findLast((p) => p.x <= x)!.chapter;
        w.broken = w.chapter === 4;
        const frame: Frame = {
          view: { width: 720 * aspect, height: 720, x: 360 * aspect - x, y: 0 },
          time: 0,
          dt: 1 / 60,
          home: 0,
          breach: 0.21,
          calm,
        };
        const layers = skies.map((_, i) => vista(i, w, frame));
        assert.ok(layers.some((l) => l.alpha === 1));
        assert.ok(
          layers.every(
            (l) =>
              l.alpha >= 0 &&
              l.alpha <= 1 &&
              Math.abs(l.x) < 8 &&
              Math.abs(l.y) < 6,
          ),
        );
      }
    }
  }
});

test('The final camera follows the same vesicle all the way to one navel orange flower', () => {
  for (const ids of [[], flowers.map((f) => f.id)]) {
    const { w, draw } = scene(ids, platforms.length - 1, true);
    assert.ok(w.won);
    for (let i = 0; i <= 150; i++) {
      const { player, items } = draw([], i / 150);
      if (i < 150) continue;
      assert.equal(player.x, hanging.x);
      assert.equal(player.y, hanging.y);
      assert.ok(
        items.some(
          (s) =>
            s.image === 'blossom' && s.x === hanging.x && s.y === hanging.y,
        ),
      );
      assert.ok(items.some((s) => s.image === 'tree'));
      assert.equal(w.r, 17);
    }
  }
});

test('An aimed leaf stays on screen and keeps the launch angle near a camera edge', () => {
  for (const [x, y, dx, dy] of [
    [320, 86, 0, -1],
    [73, 430, -0.8, -0.6],
    [593, 600, 0.6, 0.8],
  ]) {
    const w = createWorld();
    w.focus = {
      kind: 'orb',
      x: w.x + 50,
      y: w.y - 39,
      id: -1,
      dx,
      dy,
      age: 0.2,
    };
    const f: Frame = {
      view: { x: x - w.x, y: y - w.y + w.r, width: 654, height: 694 },
      dt: 0,
      time: 0,
      home: 0,
      breach: 1,
      calm: false,
    };
    const items: Sprite[] = [];
    signals(items, w, f);
    const leaf = items.at(-1)!;
    assert.equal(leaf.image, 'guide');
    const cx = leaf.x + f.view.x;
    const cy = leaf.y + f.view.y;
    assert.ok(cx >= leaf.w / 2 && cx + leaf.w / 2 <= f.view.width);
    assert.ok(cy >= leaf.h / 2 && cy + leaf.h / 2 <= f.view.height);
    assert.ok(Math.abs((cx - x) * dy - (cy - y) * dx) < 0.0001);
    assert.ok((cx - x) * dx + (cy - y) * dy > 0);
  }
});
