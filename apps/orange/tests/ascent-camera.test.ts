import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCamera } from '../app/game/ascent/camera.ts';
import { createHop } from '../app/game/ascent/controls.ts';
import {
  advance,
  createWorld,
  type Input,
  lose,
  onScreen,
  type Point,
  platforms,
  targetDrop,
} from '../app/game/ascent/world.ts';
import { route } from './ascent-route.ts';

const aspects = [390 / 844, 844 / 390, 1280 / 800];
const rates = [15, 60, 144];

test('A sustained sweep opens forward space and the view settles without echoing the recoil', () => {
  for (const aspect of aspects) {
    for (const hz of rates) {
      const w = createWorld();
      const follow = createCamera(w);
      const calm = createCamera(w);
      const still = createWorld();
      const withoutSway = createCamera(still);
      const start = follow(w, 0, aspect, 0);
      let last = start.x,
        stop: number | undefined;
      for (let i = 1; i <= 2 * hz; i++) {
        const moving = i <= (2 * hz) / 3;
        advance(w, { jump: false, move: moving ? 1 : 0 }, 1 / hz);
        const pose = onScreen(w);
        const view = follow(pose, 1 / hz, aspect, 0);
        const quiet = calm(pose, 1 / hz, aspect, 0, true);
        const rigid = withoutSway(
          { ...pose, body: still.body },
          1 / hz,
          aspect,
          0,
        );
        assert.ok(view.x <= last + 1e-6);
        if (i === (2 * hz) / 3) {
          const lead = (quiet.x - view.x) / view.width;
          assert.ok(lead > 0.02 && lead < 0.06);
          assert.ok(rigid.x - view.x > 8);
        }
        if (!moving && !w.vx) stop ??= view.x;
        if (i > 1.8 * hz) assert.ok(Math.abs(view.x - last) < 0.01);
        last = view.x;
      }
      assert.ok(stop !== undefined && stop - last > 5 && stop - last < 40);
    }
  }
});

test('A wall kick never pans down to the floor first, and leaving the water avoids a camera snap', () => {
  const course = route(true);
  for (const hz of rates) {
    const w = createWorld();
    const views = aspects.map((aspect) => {
      const follow = createCamera(w);
      return { follow, aspect, last: follow(w, 0, aspect, 0), gripY: 0 };
    });
    let kicked = false,
      emerged = false;
    for (const { input, frames } of course) {
      let remaining = frames / 60;
      while (remaining > 1e-9) {
        const dt = Math.min(remaining, 1 / hz);
        remaining -= dt;
        const wet = w.swim;
        const events = advance(w, input, dt);
        const pose = onScreen(w);
        if (events.some((e) => e.kind === 'kick')) kicked = true;
        if (wet && !w.swim) emerged = true;
        for (const state of views) {
          const { follow, last, aspect } = state;
          const view = follow(pose, w.focus ? 0 : dt, aspect, 0);
          if (w.wall >= 0) state.gripY = view.y;
          if (w.kick && w.vy < 0) assert.ok(view.y >= state.gripY - 3);
          if (w.focus) assert.deepEqual(view, last);
          const speed = Math.hypot(view.x - last.x, view.y - last.y) / dt;
          assert.ok(
            speed < 900,
            `camera speed ${speed} at ${w.checkpoint}, ${hz} Hz`,
          );
          state.last = view;
        }
      }
    }
    assert.ok(kicked && emerged && w.won);
  }
});

test('A jump and short turns keep the frame still, and pausing a pan preserves its velocity', () => {
  for (const aspect of aspects) {
    for (const hz of rates) {
      const w = createWorld();
      const camera = createCamera(w);
      const uninterrupted = createCamera(w);
      const start = camera(onScreen(w), 0, aspect, 0);
      let previousX = w.x;
      for (let i = 0; i < 2.8 * hz; i++) {
        const t = i / hz;
        // Jump in place, tap left and right, then run to start a pan.
        let move = 0;
        if (t >= 1 && t < 1.06) move = -1;
        if ((t >= 1.32 && t < 1.38) || t >= 2) move = 1;
        advance(w, { move, jump: t < 0.6 }, 1 / hz);
        const pose = onScreen(w);
        // At full speed the player should advance even on 144 Hz frames
        // shorter than a single step of the 120 Hz simulation.
        if (t > 2.35)
          assert.ok(Math.abs((pose.x - previousX) * hz - w.vx) < 1e-6);
        previousX = pose.x;
        const view = camera(pose, 1 / hz, aspect, 0);
        const reference = uninterrupted(pose, 1 / hz, aspect, 0);
        if (t < 2) assert.deepEqual(view, start);
        if (i === Math.round(2.65 * hz)) {
          // The first animation frame after a pause has no elapsed time.
          assert.ok(view.x < start.x);
          assert.deepEqual(camera(pose, 0, aspect, 0), view);
        }
        assert.ok(
          Math.hypot(view.x - reference.x, view.y - reference.y) < 1e-6,
        );
      }
    }
  }
});

function roundTrip(hz: number, aspect: number) {
  const w = createWorld();
  const camera = createCamera(w);
  const hop = createHop();
  const start = camera(onScreen(w), 0, aspect, 0);
  let view = start;
  let walkingOff = false;

  function frame(input: Input = hop.read(w)) {
    const events = advance(w, input, 1 / hz);
    const pose = onScreen(w);
    const next = camera(pose, 1 / hz, aspect, 0);
    assert.equal(next.width, start.width);
    assert.equal(next.height, start.height);
    // Bound camera travel per second even when the player teleports back.
    assert.ok(Math.hypot(next.x - view.x, next.y - view.y) * hz < 1200);
    view = next;
    if (events.some((e) => e.kind === 'respawn')) {
      walkingOff = false;
      // No interpolation between the abyss and the safe landing.
      assert.equal(pose.x, w.x);
      assert.equal(pose.y, w.y);
    }
    if (!walkingOff) {
      const x = (pose.x + view.x) / view.width;
      const y = (pose.y - pose.r + view.y) / view.height;
      assert.ok(
        x > 0.08 && x < 0.92 && y > 0.1 && y < 0.86,
        `Player at ${x}, ${y}`,
      );
    }
    return events;
  }

  function tap(p: Point, climb = false) {
    const x = (p.x + view.x) / view.width;
    const y = (p.y + view.y) / view.height;
    // Leave space for a fingertip, the top indicators and bottom controls.
    assert.ok(
      x > 0.04 && x < 0.96 && y > 0.12 && y < 0.84,
      `Tap from ledge ${w.ground} at ${x}, ${y}`,
    );
    hop.point(w, p);
    let again = -1;
    for (let i = 0; i < 5 * hz; i++) {
      if (i === again) hop.point(w, p);
      const events = frame();
      if (
        climb &&
        events.some(
          (e) => e.kind === 'jump' || (e.kind === 'burst' && targetDrop(w)),
        )
      ) {
        again = i + Math.round(0.28 * hz);
      }
      if (i > 2 && w.ground >= 0 && !w.vx) break;
    }
    for (let i = 0; i < 0.38 * hz; i++) frame();
  }

  for (const direction of [1, -1]) {
    for (let i = 1; i <= 4; i++) {
      const root = platforms[w.ground];
      const next = platforms[root.id + direction];
      const room = direction === 1 ? root.x + root.w - w.x : w.x - root.x;
      if (w.face !== direction && room > 46) {
        tap({ x: w.x + direction * Math.min(110, room - 26), y: w.y });
      }
      const x = next.x + (direction === 1 ? 24 : next.w - 24);
      tap({ x, y: next.y + 12 }, root.y - next.y > 120);
      assert.equal(w.ground, next.id);
    }
  }

  walkingOff = true;
  for (let i = 0; i < 5 * hz; i++) {
    frame({ move: walkingOff ? 1 : 0, jump: false });
  }
  assert.equal(walkingOff, false);
  assert.ok(Math.hypot(view.x - start.x, view.y - start.y) < 1);
}

for (const hz of rates) {
  test(`Taps, the player and the respawn stay framed in both directions at ${hz} Hz`, () => {
    for (const aspect of aspects) roundTrip(hz, aspect);
  });
}

test('a failed long chase resets behind a closed aperture and reveals the bank in place', () => {
  for (const aspect of aspects) {
    for (const hz of rates) {
      const w = createWorld({ checkpoint: 20 });
      const end = platforms[24];
      const idle = { jump: false, move: 0 };
      Object.assign(w, { x: end.x + 100, y: end.y, ground: end.id });
      const follow = createCamera(w);
      let view = follow(w, 0, aspect, 0);
      lose(w, []);
      let hidden = false;
      for (let i = 0; i < hz; i++) {
        advance(w, idle, 1 / hz);
        const next = follow(w, 1 / hz, aspect, 0);
        if (next.shutter === 1) hidden = true;
        if (Math.hypot(next.x - view.x, next.y - view.y) > 100)
          assert.equal(next.shutter, 1);
        if (!w.fall)
          assert.ok(
            w.x + next.x > 0 &&
              w.x + next.x < next.width &&
              w.y + next.y > 0 &&
              w.y + next.y < next.height,
          );
        view = next;
      }
      assert.ok(hidden);
      assert.equal(view.shutter, 0);
      assert.equal(w.ground, 20);
    }
  }
});
