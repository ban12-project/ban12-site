import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trajectory } from '../app/game/ascent/sling.ts';
import {
  advance,
  createWorld,
  drops,
  type Pull,
  platforms,
  predictSling,
  respawn,
  saveWorld,
  startChapter,
  targetDrop,
  type World,
} from '../app/game/ascent/world.ts';

const idle = { move: 0, jump: false };
const right = { move: 1, jump: false };
const vertical = { aim: 0, power: 0 };
const tick = 1 / 120;

function hold(w: World, pull: Pull, duration = 0.55) {
  const events = advance(w, { ...idle, pull }, duration);
  assert.ok(w.grip && w.ground >= 0);
  assert.ok(!events.some((e) => e.kind === 'sling'));
}

function release(pull: Pull) {
  return { ...idle, pull: { ...pull, release: true } };
}

test('half a second of stationary charge reaches a high branch without a second jump', () => {
  const w = createWorld({ checkpoint: 1 });
  advance(w, right, 0.27);
  hold(w, vertical, 0.5);
  const x = w.x;
  const events = advance(w, release(vertical), tick);
  events.push(...advance(w, idle, 1.25));
  assert.equal(events.filter((e) => e.kind === 'sling').length, 1);
  assert.equal(w.x, x);
  assert.equal(w.ground, 1);
  assert.equal(w.grip, null);
});

test('a running grab at the lip stays anchored, even under a full reverse drag', () => {
  const w = createWorld();
  const edge = platforms[0].x + platforms[0].w;
  for (let i = 0; i < 120 && w.x < edge - 3; i++) advance(w, right, tick);
  const origin = w.x;
  assert.ok(origin >= edge - 3 && w.vx > 0);
  hold(w, { aim: -1, power: 1 }, 0.2);
  assert.equal(w.grip?.origin, origin);
  assert.ok(w.grip && w.grip.power > 0.9 && w.x <= edge);
  hold(w, { aim: 1, power: 1 });
  assert.ok(w.x < origin && w.grip.aim > 0);
  assert.equal(w.ground, 0);

  const wall = createWorld();
  advance(wall, { move: -1, jump: false }, 1.2);
  hold(wall, { aim: 1, power: 1 });
  assert.ok(wall.x >= platforms[0].x + wall.r);
});

test('cancelling, retrying and reopening a save discard the grip and any stray release', () => {
  const w = createWorld();
  hold(w, vertical);
  assert.ok(w.grip && w.grip.power > 0.99);
  const reopened = createWorld(saveWorld(w));
  w.visited.push(1);
  const chapter = startChapter(w, 1);
  const retry = structuredClone(w);
  respawn(retry);
  assert.deepEqual(advance(w, idle, tick), []);
  for (const state of [w, retry, reopened, chapter]) {
    assert.equal(state.grip, null);
    assert.deepEqual(predictSling(state), []);
    const events = advance(state, release(vertical), 0.2);
    assert.ok(!events.some((e) => e.kind === 'sling'));
    assert.ok(state.ground >= 0);
  }
});

test('previewing a landing or fall is pure and agrees with play at different refresh rates', () => {
  for (const [checkpoint, aim, landing] of [
    [0, -1, 0],
    [0, 1, 1],
    [18, 1, -1],
  ] as const) {
    const stop = landing < 0 ? 'fall' : 'land';
    const charged = createWorld({ checkpoint });
    const pull = { aim, power: 0 };
    hold(charged, pull);
    const snapshot = structuredClone(charged);
    const path = predictSling(charged);
    assert.deepEqual(charged, snapshot);
    assert.deepEqual(path[0], { x: charged.x, y: charged.y });
    assert.ok(path[1].y < charged.y && (path[1].x - charged.x) * aim > 0);
    const last = path.length - 1;
    for (const hz of [15, 60, 120, 144]) {
      const w = structuredClone(charged);
      let launches = 0;
      let elapsedTicks = 0;
      // At 144 Hz the release frame is shorter than one physics tick.
      // End exactly on the predicted contact, before any subsequent motion.
      for (let frame = 1; elapsedTicks < last; frame++) {
        const next = Math.min((frame * 120) / hz, last);
        const input = frame === 1 ? release(pull) : idle;
        const events = advance(w, input, (next - elapsedTicks) * tick);
        elapsedTicks = next;
        launches += events.filter((e) => e.kind === 'sling').length;
        const i = Math.floor(elapsedTicks);
        assert.deepEqual({ x: w.x, y: w.y }, path[i], `${hz} Hz, tick ${i}`);
        assert.equal(
          events.some((e) => e.kind === stop),
          i === last,
        );
      }
      assert.equal(launches, 1);
      assert.equal(w.grip, null);
      assert.equal(w.ground, landing);
      if (stop === 'fall') {
        advance(w, { ...idle, pull }, 0.08);
        assert.ok(w.fall > 0 && !w.grip);
        assert.ok(advance(w, idle, 0.35).some((e) => e.kind === 'respawn'));
        assert.equal(w.grip, null);
      }
    }
  }
});

test('keeping the aim key down after a full launch preserves the previewed landing', () => {
  const w = createWorld();
  const pull = { aim: 1, power: 0 };
  hold(w, pull);
  const path = predictSling(w);
  advance(w, release(pull), tick);
  const brake = structuredClone(w);
  advance(brake, { move: -1, jump: false }, 0.25);
  assert.ok(brake.vx < 0);
  const events = advance(w, right, (path.length - 2) * tick);
  assert.equal(w.ground, 1);
  assert.ok(events.some((e) => e.kind === 'land'));
  assert.deepEqual({ x: w.x, y: w.y }, path.at(-1));
});

test('airborne grabs fail but double jumps and water boosts still work after release', () => {
  const w = createWorld();
  hold(w, vertical);
  advance(w, release(vertical), tick);
  advance(w, { ...idle, pull: vertical }, 0.4);
  assert.equal(w.grip, null);
  assert.ok(w.ground < 0 && w.airJump);
  assert.ok(
    advance(w, { ...idle, jump: true }, tick).some((e) => e.kind === 'double'),
  );

  const root = platforms.findLast((p) => p.x + p.w < drops[0].x);
  assert.ok(root);
  const river = createWorld({ checkpoint: root.id });
  const pull = { aim: 1, power: 1 };
  hold(river, pull);
  advance(river, release(pull), tick);
  for (let i = 0; i < 120 && !targetDrop(river); i++)
    advance(river, right, tick);
  assert.equal(targetDrop(river)?.id, drops[0].id);
  const events = advance(river, { ...right, jump: true }, 0.3);
  assert.ok(events.some((e) => e.kind === 'dash'));
  assert.ok(events.some((e) => e.kind === 'burst'));
});

test('Only an unchanged stationary grab can reuse the full trajectory', () => {
  const w = createWorld();
  const forward = { aim: 1, power: 0 };
  hold(w, forward, 0.2);
  const partial = trajectory(w);
  hold(w, forward);
  const full = trajectory(w);
  assert.notDeepEqual(partial, full);
  assert.deepEqual(full, predictSling(w));
  hold(w, forward);
  assert.equal(trajectory(w), full);
  hold(w, vertical);
  const next = trajectory(w);
  assert.notDeepEqual(next, full);
  assert.deepEqual(next, predictSling(w));
  w.bell = true;
  assert.notEqual(trajectory(w), next);

  const surge = createWorld({ checkpoint: 20 });
  hold(surge, forward);
  surge.tide = surge.y + 148;
  const early = trajectory(surge);
  surge.tide -= 140;
  const late = trajectory(surge);
  assert.deepEqual(late, predictSling(surge));
  assert.notDeepEqual(early, late);
});
