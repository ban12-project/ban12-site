import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHop } from '../app/game/ascent/controls.ts';
import {
  advance,
  chapterStarts,
  chase,
  createWorld,
  flowers,
  goal,
  lanterns,
  type Point,
  platforms,
  targetDrop,
  type WorldEvent,
} from '../app/game/ascent/world.ts';

// Only taps control the player. Wait for visible takeoff / burst events
// before tapping again, without inspecting the physics tick or velocity to aim.
function fingers(hz: number, w = createWorld()) {
  const hop = createHop();
  const step = () => advance(w, hop.read(w), 1 / hz);
  const point = (p: Point) => hop.point(w, p);

  function tap(p: Point, repeatAfter?: number) {
    const log: WorldEvent[] = [];
    let again = -1;
    point(p);
    for (let frame = 0; frame < 5 * hz; frame++) {
      if (frame === again) point(p);
      const events = step();
      log.push(...events);
      if (
        repeatAfter &&
        events.some(
          (e) => e.kind === 'jump' || (e.kind === 'burst' && targetDrop(w)),
        )
      ) {
        again = frame + Math.round(repeatAfter * hz);
      }
      if (w.won || w.fall || (frame > 2 && w.ground >= 0 && !w.vx)) break;
    }
    return log.map((e) => e.kind);
  }

  function cross(direction: 1 | -1, delay = 0.28) {
    const root = platforms[w.ground];
    const next = platforms[root.id + direction];
    // Turn around on the current root first. In portrait the previous
    // ledge can be entirely behind the camera, especially near the tree.
    const room = direction === 1 ? root.x + root.w - w.x : w.x - root.x;
    if (w.face !== direction && room > 46) {
      tap({ x: w.x + direction * Math.min(110, room - 26), y: w.y });
    }
    // The near end of a ledge will appear before its centre on narrow screens.
    const p = {
      x: next.x + (direction === 1 ? 24 : next.w - 24),
      y: next.y + 12,
    };
    const events = tap(p, root.y - next.y > 120 ? delay : undefined);
    assert.equal(w.ground, next.id, `${hz} Hz, ${root.id} to ${next.id}`);
    assert.equal(w.vx, 0);
    return events;
  }

  return { w, hop, step, point, tap, cross };
}

test('One finger lights a lamp, crosses the opening platforms and can backtrack', () => {
  for (const hz of [15, 30, 60, 144]) {
    const { w, tap, cross } = fingers(hz);
    assert.deepEqual(tap(lanterns[0]), ['heal']);
    for (let i = 1; i <= 4; i++) cross(1);
    for (let i = 4; i > 0; i--) cross(-1);
    assert.equal(w.ground, 0);
  }
});

test('Arriving at the trunk by tapping ends a run even without flowers', () => {
  const { tap, w } = fingers(
    30,
    createWorld({ checkpoint: platforms.length - 1 }),
  );
  assert.deepEqual(tap(goal), ['win']);
  assert.ok(w.won);
  assert.equal(w.collected.length, 0);
});

test('Changing destination mid-run cancels the planned jump, even when turning back', () => {
  for (const destination of [lanterns[0], { x: -35, y: 0 }]) {
    const { w, point, step, tap } = fingers(60);
    point(platforms[1]);
    for (let i = 0; i < 15; i++) step();
    assert.ok(w.vx > 0);
    const events = tap(destination);
    assert.ok(!events.includes('jump'));
    assert.ok(Math.abs(w.x - destination.x) < 15);
    assert.equal(w.ground, 0);
  }
});

test('A new tap past the usual takeoff point jumps immediately, without backtracking', () => {
  for (const hz of [15, 60]) {
    const { w, point, step, cross } = fingers(hz);
    const edge = platforms[0].x + platforms[0].w;
    point({ x: edge - 1, y: 0 });
    for (let i = 0; i < hz * 2 && w.x < edge - 23; i++) step();
    assert.ok(w.x >= edge - 23 && w.vx > 0 && w.ground === 0);
    assert.equal(cross(1)[0], 'jump');
  }
});

test('A sub-tick takeoff on a fast display never consumes an unrequested second jump', () => {
  const { point, step, w } = fingers(
    144,
    createWorld({ checkpoint: 16, cleared: [3] }),
  );
  point(platforms[17]);
  const events: WorldEvent[] = [];
  for (let i = 0; i < 72; i++) events.push(...step());
  assert.deepEqual(
    events.map((e) => e.kind),
    ['jump'],
  );
  assert.ok(w.airJump && w.ground === -1);
});

test('A missed water jump stops at the checkpoint and a fresh tap can retry', () => {
  const { w, tap, step, cross } = fingers(
    15,
    createWorld({ checkpoint: 16, cleared: [3] }),
  );
  assert.ok(tap(platforms[17]).includes('fall'));
  for (let i = 0; i < 30; i++) step();
  assert.equal(w.ground, 16);
  assert.equal(w.vx, 0);
  assert.ok(cross(1).includes('burst'));
  assert.equal(w.falls, 1);
});

test('Tapping while airborne near the first stream can activate its spring', () => {
  for (const hz of [15, 30, 60, 144]) {
    const { w, cross } = fingers(hz, createWorld({ checkpoint: 3 }));
    const log = cross(1, 0.32);
    assert.ok(log.includes('dash') && log.includes('burst'));
    assert.equal(w.ground, 4);
  }
});

test('One midair tap per jump beats the rising tide even with pauses on the ledges', () => {
  const exit = chapterStarts[4];
  for (const hz of [15, 30, 60, 120]) {
    for (const repeat of [0.1, 0.2, 0.3]) {
      for (const pause of [0.1, 0.2, 0.35, 0.5]) {
        const { w, point, step } = fingers(
          hz,
          createWorld({ checkpoint: chase.checkpoint }),
        );
        // React to takeoff and landing only, even when two springs line up.
        let tapAt = 0;
        let started = false;
        for (
          let frame = 0;
          frame < 15 * hz && w.ground !== exit && !w.fall;
          frame++
        ) {
          if (frame === tapAt)
            point(w.ground < 0 ? w : platforms[w.ground + 1]);
          for (const e of step()) {
            if (e.kind === 'escape') started = true;
            if (e.kind === 'jump') tapAt = frame + Math.round(repeat * hz);
            if (e.kind === 'land') tapAt = frame + Math.round(pause * hz);
          }
        }
        const timing = `${hz} Hz, ${repeat}s after takeoff, ${pause}s after landing`;
        assert.equal(w.ground, exit, timing);
        assert.ok(started && w.broken && w.tide === null && !w.falls, timing);
      }
    }
  }
});

test('A tap on a high flower guides the glide all the way to the bloom', () => {
  for (const hz of [15, 30, 60, 144]) {
    for (const [checkpoint, id, after] of [
      [2, 0, 0.38],
      [9, 1, 0.28],
    ]) {
      const { w, tap } = fingers(hz, createWorld({ checkpoint }));
      const log = tap(flowers[id], after);
      assert.ok(
        log.includes('collect'),
        `${checkpoint} at ${hz}Hz landed on ${w.ground}, x=${w.x}: ${log.join()}`,
      );
      assert.deepEqual(w.collected, [id]);
    }
  }
});

test('Tapping across a patch of thorns starts the jump before contact', () => {
  for (const hz of [15, 60, 144]) {
    for (const id of [6, 11, 28, 30]) {
      const { w, tap } = fingers(
        hz,
        createWorld({ checkpoint: id, cleared: [0, 1, 2, 3, 4, 5] }),
      );
      const log = tap(platforms[id + 1], 0.33);
      assert.ok(!log.includes('hit'), `${id} at ${hz}Hz`);
      assert.equal(w.ground, id + 1, `from ${id} at ${hz}Hz: ${log.join()}`);
    }
  }
});
