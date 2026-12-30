import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCamera } from '../app/game/ascent/camera.ts';
import {
  advance,
  createWorld,
  onScreen,
  platforms,
  saveWorld,
  type WorldEvent,
} from '../app/game/ascent/world.ts';
import { route } from './ascent-route.ts';

for (const explore of [false, true]) {
  test(
    explore
      ? 'Every blossom is reachable in one continuous run'
      : 'A first visit can stay above the pool and reach home with no blossoms',
    () => {
      const actions = route(explore);
      if (!explore)
        assert.ok(actions.every((action) => action.keys.length <= 2));
      let reference: ReturnType<typeof saveWorld> | undefined;
      for (const hz of [60, 15, 30, 90, 144]) {
        const w = createWorld();
        const events = new Set<WorldEvent['kind']>();
        const cameras = [390 / 844, 844 / 390, 1280 / 800, 1].map((aspect) => ({
          aspect,
          follow: createCamera(w),
        }));
        for (const { input, frames } of actions) {
          let remaining = frames / 60;
          while (remaining > 1e-9) {
            const dt = Math.min(remaining, 1 / hz);
            remaining -= dt;
            for (const e of advance(w, input, dt)) events.add(e.kind);
            assert.equal(w.r, 17);
            assert.equal(w.falls, 0);
            const pose = onScreen(w);
            for (const { aspect, follow } of cameras) {
              const view = follow(pose, w.focus ? 0 : dt, aspect, 0);
              const x = (pose.x + view.x) / view.width;
              const y = (pose.y - pose.r + view.y) / view.height;
              if (!(x > 0.06 && x < 0.94 && y > 0.1 && y < 0.87))
                assert.fail(
                  `offscreen at ${w.checkpoint} (${x}, ${y}) at ${hz}Hz, aspect ${aspect}`,
                );
            }
          }
        }
        assert.equal(w.won, true);
        assert.equal(w.collected.length, explore ? 5 : 0);
        assert.ok(w.bell && w.broken && w.vent);
        assert.equal(events.has('splash'), explore);
        assert.equal(events.has('kick'), explore);
        for (const kind of [
          'sling',
          'double',
          'wall',
          'focus',
          'reflect',
          'slam',
          'vent',
          'escape',
          'break',
          'win',
        ] as const)
          assert.ok(events.has(kind), kind);
        reference ??= saveWorld(w);
        assert.deepEqual(saveWorld(w), reference);
      }
    },
  );
}

test('No checkpoint starts on thorns, under water or inside a running surge', () => {
  for (const { id } of platforms) {
    const w = createWorld({ checkpoint: id });
    const log = advance(w, { move: 0, jump: false }, 0.2);
    assert.ok(
      !log.some((e) => e.kind === 'hit' || e.kind === 'fall'),
      `checkpoint ${id}`,
    );
    assert.ok(!w.swim && w.tide === null && w.ground >= 0, `checkpoint ${id}`);
  }
});
