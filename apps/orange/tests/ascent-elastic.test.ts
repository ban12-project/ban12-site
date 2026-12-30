import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCamera } from '../app/game/ascent/camera.ts';
import { createHero } from '../app/game/ascent/hero.ts';
import {
  advance,
  createWorld,
  onScreen,
  respawn,
  type WorldEvent,
} from '../app/game/ascent/world.ts';
import type { Sprite } from '../app/game/renderer';

const neutral = { height: 1, shear: 0, flatten: 0, bend: 0 };
const idle = { move: 0, jump: false };

function atRest(s: typeof neutral, tolerance = 1e-6) {
  assert.ok(Math.hypot(s.height - 1, s.bend, s.shear, s.flatten) < tolerance);
}

function scene(n: number, calm = false) {
  const w = createWorld({
    version: 3,
    collected: Array.from({ length: n }, (_, i) => i),
  });
  const camera = createCamera(w);
  const paint = createHero();
  let time = 0;
  function draw(dt: number, events: WorldEvent[] = []) {
    time += dt;
    const pose = onScreen(w);
    const view = camera(pose, dt, 1.6, 0);
    const frame = { view, dt, time: calm ? 0 : time, calm, breach: 1, home: 0 };
    const items: Sprite[] = [];
    paint(items, pose, frame, events);
    const body = items.find((item) => item.image === 'player');
    assert.ok(body?.fruit);
    assert.equal(body.fruit.vesicle, true);
    const strain = body.fruit.strain ?? neutral;
    assert.ok(Object.values(strain).every(Number.isFinite));
    assert.ok(strain.height > 0 && strain.flatten >= 0);
    const shadow = items.find((item) => item.image === 'shadow')?.w ?? 0;
    return { strain: { ...strain }, lift: pose.y - body.y, shadow };
  }
  return { w, draw };
}

// Jump straight up on the starting root so only the impact speed changes.
function jump(
  n: number,
  kind: 'tap' | 'hold' | 'double',
  hz = 120,
  calm = false,
) {
  const { w, draw } = scene(n, calm);
  const frames = [];
  let land = -1;
  for (let i = 0; i < Math.floor(2.5 * hz); i++) {
    const input = {
      move: 0,
      jump: kind !== 'tap' && i / hz < 1 / 3,
      pressed: i === 0 || (kind === 'double' && i === hz / 3),
    };
    const events = advance(w, input, 1 / hz);
    if (events.some((e) => e.kind === 'land')) land = i;
    frames.push({ ...draw(1 / hz, events), y: w.y, vy: w.vy });
  }
  assert.ok(land > 0);
  const contact = frames.slice(land);
  const height = Math.min(...contact.map((f) => f.strain.height));
  return { frames, contact, height, speed: frames[land - 1].vy };
}

test('faster impacts compress the same pulp more deeply', () => {
  const tap = jump(1, 'tap');
  const hold = jump(1, 'hold');
  const high = jump(1, 'double');
  assert.ok(tap.speed < hold.speed && hold.speed < high.speed);
  assert.ok(tap.height > hold.height && hold.height > high.height);
  assert.ok(hold.height > 0.45 && hold.height < 0.86);
});

test('every flower count preserves the same sac, mechanical strain and spring response', () => {
  for (const n of [0, 2, 5]) {
    const { frames, contact, height } = jump(n, 'hold');
    assert.ok(frames.some((f) => f.vy < 0 && f.strain.height > 1.02));
    const peak = contact.findIndex((f) => f.strain.height === height);
    assert.ok(peak > 0 && peak < 0.16 * 120);
    assert.ok(height < 0.95 && contact[peak].strain.flatten > 0);
    // The centre moves closer to the root as the contact patch spreads.
    assert.ok(contact[peak].lift > 0 && contact[peak].lift < contact[120].lift);
    assert.ok(contact[peak].shadow > contact[120].shadow);
    assert.ok(contact.slice(peak + 1, 60).some((f) => f.strain.height > 1.01));
    for (const f of contact.slice(120)) atRest(f.strain, 0.01);
  }
});

test('changing the direction of acceleration reverses the sideways flex', () => {
  function start(move: number) {
    const { w, draw } = scene(1);
    const dt = 1 / 15;
    return draw(dt, advance(w, { move, jump: false }, dt)).strain;
  }
  const left = start(-1);
  const right = start(1);
  assert.ok(left.shear * right.shear < 0 && left.bend * right.bend < 0);
});

test('matching physical instants give the same response at 15, 60, 120 and 144 Hz', () => {
  const reference = jump(1, 'hold').frames;
  for (const hz of [15, 60, 144]) {
    const { frames } = jump(1, 'hold', hz);
    for (const [i, frame] of frames.entries()) {
      const tick = ((i + 1) * 120) / hz;
      if (!Number.isInteger(tick)) continue;
      const expected = reference[tick - 1];
      assert.equal(frame.y, expected.y);
      assert.equal(frame.vy, expected.vy);
      assert.ok(
        Math.abs(frame.strain.height - expected.strain.height) < 0.05,
        `${hz} Hz at tick ${tick}: ${frame.strain.height} vs ${expected.strain.height}`,
      );
    }
  }
});

test('pausing preserves a compressed body and respawning releases it', () => {
  const { w, draw } = scene(1);
  for (let i = 0; i < 120; i++) {
    const events = advance(w, { move: 0, jump: i < 48 }, 1 / 120);
    const { strain } = draw(1 / 120, events);
    if (w.ground < 0 || strain.height >= 0.9) continue;
    assert.deepEqual(draw(0).strain, strain);
    atRest(draw(0, respawn(w)).strain);
    atRest(draw(1 / 60, advance(w, idle, 1 / 60)).strain);
    return;
  }
  assert.fail('No landing compression');
});

test('reduced motion keeps the fruit neutral throughout a double jump', () => {
  const { frames } = jump(5, 'double', 60, true);
  for (const { strain } of frames) atRest(strain);
});
