import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCamera } from '../app/game/ascent/camera.ts';
import {
  createBody,
  stepBody,
  strainAt,
  sweepSpeed,
} from '../app/game/ascent/elastic.ts';
import { createHero } from '../app/game/ascent/hero.ts';
import { fibre, stalk } from '../app/game/ascent/sling.ts';
import {
  advance,
  createWorld,
  grounds,
  type Input,
  onScreen,
  regions,
} from '../app/game/ascent/world.ts';
import type { Sprite } from '../app/game/renderer';
import {
  restCurl,
  sacColumns,
  sacPoint,
  sacRows,
  vesicle,
} from '../app/game/vesicle.ts';
import { route } from './ascent-route.ts';

const idle = { move: 0, jump: false };

function scene(calm = false) {
  const w = createWorld();
  const camera = createCamera(w);
  const paint = createHero();
  let time = 0;
  function frame(input: Input, seconds: number, home = 0) {
    const events = seconds ? advance(w, input, seconds) : [];
    const dt = w.focus ? 0 : seconds;
    time += dt;
    const pose = onScreen(w);
    const view = camera(pose, dt, 390 / 844, home);
    const player = paint(
      [],
      pose,
      { view, dt, time: calm ? 0 : time, home, breach: 1, calm },
      events,
    );
    assert.ok(player?.fruit?.vesicle && player.fruit.strain);
    const tip = stalk(player);
    assert.ok(
      Number.isFinite(tip.x) && Number.isFinite(tip.y) && tip.y < player.y,
      `inverted stalk at ${time}s on platform ${w.checkpoint}`,
    );
    return {
      player,
      tip,
      dx: (tip.x - player.x) / player.w,
      strain: player.fruit.strain,
      events,
    };
  }
  return { frame, w };
}

test('The tip trails a steady run, swings past rest on braking and settles at every frame rate', () => {
  for (const move of [-1, 1]) {
    let reference: number[] | undefined;
    for (const hz of [120, 15, 30, 60, 144]) {
      const runner = scene();
      const still = scene();
      let rebound = 0;
      const samples: number[] = [];
      for (let n = 1; n <= 2 * hz; n++) {
        const running = n <= (2 * hz) / 3;
        const { dx, strain } = runner.frame(
          running ? { move, jump: false } : idle,
          1 / hz,
        );
        // Compare with the same idle breeze rather than a vertical line.
        const sway = move * (dx - still.frame(idle, 1 / hz).dx);
        if (running && n >= hz / 3) assert.ok(move * dx < -0.04);
        if (!running && !runner.w.vx) rebound = Math.max(rebound, sway);
        if (n > (5 * hz) / 3) assert.ok(Math.abs(sway) < 0.005);
        if ((3 * n) % hz === 0) samples.push(strain.bend, strain.curl);
      }
      assert.ok(rebound > 0.02, `no rebound at ${hz} Hz moving ${move}`);
      reference ??= samples;
      for (const [i, value] of samples.entries())
        assert.ok(
          Math.abs(value - reference[i]) < 1e-6,
          `sample ${i} at ${hz} Hz`,
        );
    }
  }
});

test('A pause holds the swept tip in place and reduced motion keeps its natural curl', () => {
  const normal = scene();
  const calm = scene(true);
  for (let i = 0; i < 90; i++) {
    const input = { move: i < 30 ? 1 : i < 60 ? -1 : 0, jump: false };
    const pose = normal.frame(input, 1 / 60);
    if (i === 29) {
      assert.ok(Math.abs(pose.strain.bend) > 0.1);
      for (let j = 0; j < 12; j++)
        assert.deepEqual(normal.frame(idle, 0).tip, pose.tip);
    }
    const { strain, player } = calm.frame(input, 1 / 60);
    assert.equal(Math.abs(strain.bend), 0);
    assert.equal(Math.abs(strain.sway), 0);
    assert.equal(player.rotation, 0);
    assert.equal(strain.curl, restCurl);
    assert.equal(calm.w.x, normal.w.x);
  }
});

test('A brush alone pulls the sac after the tip, with a more heavily damped return underwater', () => {
  for (const sign of [1, -1]) {
    for (const water of [false, true]) {
      const b = createBody();
      let firstTip = 0,
        firstRoll = 0,
        rebound = 0;
      for (let tick = 1; tick <= 270; tick++) {
        const flow = tick <= 72 ? -sign * sweepSpeed : 0;
        // No jump impulse, translation or acceleration to drive the pose.
        stepBody(b, 1 / 120, 0, 0, true, 17, 0, flow, water);
        const pose = strainAt(b, 1);
        assert.equal(pose.shear, 0);
        if (!firstTip && sign * b.tip.value > 0.52) firstTip = tick;
        if (!firstRoll && sign * pose.sway > 0.165) firstRoll = tick;
        if (tick === 72) {
          assert.ok(sign * pose.sway > 0.28);
          // Turning the specimen around reverses the local stalk angles,
          // while the body is still pulled towards the same finger.
          const back = strainAt(b, 1, 1, 0, -1);
          assert.equal(back.bend, -pose.bend);
          assert.equal(back.sway, pose.sway);
        }
        if (tick > 72) rebound = Math.max(rebound, -sign * pose.sway);
      }
      assert.ok(
        firstTip && firstRoll - firstTip >= 3 && firstRoll - firstTip < 18,
      );
      assert.ok(water ? rebound < 0.04 : rebound > 0.1);
      assert.ok(Math.abs(b.sway.value) < 0.001);
    }
  }
});

test('The visible belly rocks on its base, swings past upright after a stop and settles without moving the player', () => {
  for (const move of [-1, 1]) {
    for (const hz of [15, 60, 144]) {
      const runner = scene();
      const rest = scene();
      let trail = 0,
        recoil = 0,
        stillX: number | undefined;
      for (let i = 1; i <= 2 * hz; i++) {
        const running = i <= (2 * hz) / 3;
        const { player } = runner.frame(
          running ? { ...idle, move } : idle,
          1 / hz,
        );
        const standing = rest.frame(idle, 1 / hz).player;
        const tilt = move * (player.rotation! - standing.rotation!);
        const offset =
          move * (player.x - onScreen(runner.w).x - standing.x + rest.w.x);
        if (running && offset < -3) trail = Math.max(trail, -tilt);
        if (running || runner.w.vx) continue;
        stillX ??= runner.w.x;
        assert.equal(runner.w.x, stillX);
        if (offset > 1.8) recoil = Math.max(recoil, tilt);
        if (i > 1.8 * hz) assert.ok(Math.abs(tilt) < 0.005);
      }
      assert.ok(
        trail > 0.25 && recoil > 0.115,
        `trail ${trail}, recoil ${recoil}, ${hz} Hz`,
      );
    }
  }
});

test('Catching a lantern during takeoff freezes the tip between physics ticks at 144 Hz', () => {
  const { frame, w } = scene();
  const dt = 1 / 144;
  const aim = { ...idle, action: true };
  for (let i = 0; i < 90; i++) frame({ ...idle, fire: true }, dt);
  frame(idle, dt);
  frame({ move: 1, jump: true }, dt);
  const frozen = frame(aim, dt);
  assert.equal(w.focus?.kind, 'orb');
  // The display still draws while aiming. A moving interpolation fraction
  // must not cycle between the pre-jump and stretched membrane.
  for (let i = 0; i < 36; i++) assert.deepEqual(frame(aim, dt).tip, frozen.tip);
  assert.equal(w.focus?.kind, 'orb');
});

// Project the whole membrane, including the flexible half omitted from the
// contact cache. This independently checks which end touches the ledge.
const mesh = Array.from({ length: sacRows + 1 }, (_, row) =>
  Array.from({ length: sacColumns }, (_, col) =>
    vesicle(col / sacColumns, row / sacRows),
  ),
);

function checkLanding(player: Sprite, floor: number) {
  const { pitch, yaw, strain } = player.fruit!;
  const { height, flatten, bend, curl } = strain!;
  const roll = player.rotation ?? 0;
  const tip = stalk(player);
  let bottom = -Infinity;
  let band = -1;
  for (const [row, ring] of mesh.entries()) {
    for (const vertex of ring) {
      const [x, y, z] = sacPoint(vertex, bend, curl);
      const side = x * Math.cos(yaw) + z * Math.sin(yaw);
      const back = z * Math.cos(yaw) - x * Math.sin(yaw);
      const high = y * Math.cos(pitch) - back * Math.sin(pitch);
      const up = high * Math.cos(roll) - side * Math.sin(roll);
      const depth =
        (y * Math.sin(pitch) + back * Math.cos(pitch)) /
        Math.sqrt(height + flatten * up);
      const projected =
        ((height * up + 0.5 * flatten * (up * up - 1)) * Math.sqrt(35)) /
        (6 - depth);
      const screenY = player.y - (projected * player.w) / 2.56;
      if (row === 0) assert.ok(Math.abs(tip.y - screenY) < 0.001);
      if (screenY > bottom) {
        bottom = screenY;
        band = row;
      }
    }
  }
  assert.ok(band > sacRows / 2, `landed on row ${band}`);
  assert.ok(
    Math.abs(bottom - floor) < 0.001,
    `membrane at ${bottom}, ledge at ${floor}`,
  );
}

test('The tip stays above the centre from the first sling to the blossom, with the plump end landing first', () => {
  const { frame, w } = scene();
  const landed = new Set<number>();
  let sinceLanding = -1;
  for (const { input, frames } of route(true)) {
    for (let i = 0; i < frames; i++) {
      const { player, events } = frame(input, 1 / 60);
      if (events.some((e) => e.kind === 'land')) sinceLanding = 0;
      if (w.ground < 0) sinceLanding = -1;
      if (sinceLanding < 0) continue;
      // Wait out one frame of pose interpolation, then sample the squash.
      if (sinceLanding === 1 || sinceLanding === 5) {
        checkLanding(player, grounds[w.ground].y);
        landed.add(w.chapter);
      }
      sinceLanding++;
    }
  }
  assert.ok(w.won);
  assert.equal(landed.size, regions.length);
  for (let i = 0; i <= 120; i++) frame(idle, 1 / 60, i / 120);
});

test('The held fibre follows the crown without flipping sides as the tip sways', () => {
  for (const aim of [-1, -0.15, -0.06, 0, 0.05, 0.15, 1]) {
    const { frame, w } = scene();
    let previous: Sprite[] = [];
    for (let tick = 0; tick < 260; tick++) {
      const { player, tip } = frame(
        { ...idle, pull: { aim, power: 0 } },
        1 / 60,
      );
      if (!w.grip || w.grip.power < 1) continue;
      const sprites: Sprite[] = [];
      fibre(sprites, player, { x: w.grip.origin, y: w.y }, 1);
      const links = sprites.filter((s) => s.image === 'thread');
      const first = links[0];
      const start = (first.w - 1.15) / 2;
      assert.ok(
        Math.abs(first.x - start * Math.cos(first.rotation!) - tip.x) < 1e-6,
      );
      assert.ok(
        Math.abs(first.y - start * Math.sin(first.rotation!) - tip.y) < 1e-6,
      );
      for (const [i, p] of previous.entries()) {
        const q = links[i];
        assert.ok(
          Math.hypot(p.x - q.x, p.y - q.y) < 2,
          `sudden movement at aim ${aim}, tick ${tick}`,
        );
      }
      previous = links;
    }
    assert.ok(previous.length);
  }
});
