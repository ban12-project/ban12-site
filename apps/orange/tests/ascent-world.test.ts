import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cast, DRAW_TIME, FOCUS_TIME } from '../app/game/ascent/abilities.ts';
import {
  advance,
  BREATH,
  catchTarget,
  chapterStarts,
  chase,
  createWorld,
  drops,
  flowers,
  gateOpen,
  gates,
  goal,
  grounds,
  lanterns,
  platforms,
  pool,
  respawn,
  saveWorld,
  startChapter,
  surface,
  targetDrop,
  vent,
  type World,
  walls,
} from '../app/game/ascent/world.ts';

const idle = { move: 0, jump: false },
  right = { move: 1, jump: false },
  up = { move: 0, jump: true };
const tick = 1 / 120;

test('Only flowers persist, lights heal without changing the vesicle or its abilities', () => {
  const w = createWorld();
  w.health = 2;
  const events = advance(w, right, 0.38);
  assert.equal(w.health, 3);
  assert.equal(events[0].kind, 'heal');
  assert.deepEqual(w.lit, [lanterns[0].id]);
  assert.deepEqual(w.collected, []);
  assert.equal(w.r, 17);
  for (const f of flowers) {
    const state = createWorld({
      checkpoint: chapterStarts[f.chapter],
      bell: true,
    });
    Object.assign(state, { x: f.x, y: f.y + state.r, ground: -1 });
    const events = advance(state, idle, tick);
    assert.equal(events.filter((e) => e.kind === 'collect').length, 1);
    assert.equal(state.r, w.r);
    assert.equal(state.airJump, w.airJump);
    assert.equal(state.airDash, w.airDash);
    assert.deepEqual(state.collected, [f.id]);
    assert.ok(!advance(state, idle, tick).some((e) => e.kind === 'collect'));
  }
});

test('A run can finish under the tree without any pickups, and a finished save stays on its branch', () => {
  const w = createWorld({ checkpoint: platforms.length - 1 });
  assert.ok(!w.won);
  assert.deepEqual(
    advance(w, right, 0.6).map((e) => e.kind),
    ['win'],
  );
  assert.equal(w.x, goal.x);
  assert.ok(w.won);
  assert.deepEqual(w.collected, []);
  const again = createWorld(saveWorld(w));
  assert.ok(again.won);
  assert.equal(again.x, goal.x);
  assert.deepEqual(advance(again, up, 1), []);
});

test('A held jump goes higher, a sub-frame tap survives, and neither repeats', () => {
  function height(hold: boolean) {
    const w = createWorld();
    const first = advance(w, { move: 0, jump: hold, pressed: true }, 1 / 240);
    assert.deepEqual(first, []);
    const events = advance(w, hold ? up : idle, 1 / 240);
    let highest = 0;
    for (let i = 0; i < 120; i++) {
      events.push(...advance(w, hold ? up : idle, 1 / 60));
      highest = Math.max(highest, -w.y);
    }
    assert.deepEqual(
      events.map((e) => e.kind),
      ['jump', 'land'],
    );
    return highest;
  }
  const tap = height(false);
  assert.ok(tap > 60);
  assert.ok(height(true) > tap + 30);
});

test('Late jumps keep the second jump and an early third press waits for the ground', () => {
  const w = createWorld();
  advance(w, right, 1);
  assert.equal(w.ground, -1);
  assert.ok(w.y > 0);
  const jump = advance(w, { ...right, jump: true }, 0.24);
  assert.ok(jump.some((e) => e.kind === 'jump'));
  assert.ok(w.airJump);
  advance(w, idle, 1 / 60);
  assert.equal(advance(w, up, 0.3)[0].kind, 'double');
  assert.ok(!w.airJump);
  for (let i = 0; i < 90 && w.y < -90; i++) advance(w, idle, 1 / 60);
  assert.ok(w.vy > 0 && w.ground === -1);
  const early = advance(w, { ...idle, pressed: true }, 0.16);
  assert.deepEqual(
    early.filter((e) => e.kind !== 'heal').map((e) => e.kind),
    ['land', 'checkpoint', 'jump'],
  );
  assert.equal(w.checkpoint, 1);
  assert.ok(w.vy < 0 && w.airJump);
});

test('A fall restores the safe landing and persistent discoveries without replaying combat', () => {
  const w = createWorld({ collected: [0, 2], cleared: [0, 1] });
  const log = advance(w, right, 2.05);
  assert.deepEqual(
    log.map((e) => e.kind),
    ['heal', 'fall', 'respawn'],
  );
  assert.equal(w.falls, 1);
  assert.equal(w.ground, 0);
  assert.equal(w.health, 3);
  assert.deepEqual(w.collected, [0, 2]);
  assert.deepEqual(w.combat.cleared, [0, 1]);
  respawn(w);
  assert.equal(w.falls, 1);
  assert.equal(w.x, 0);
  assert.equal(w.focus, null);
});

test('Malformed saves do not unlock extra areas, award duplicates or resume inside water', () => {
  const w = createWorld({
    checkpoint: 13,
    visited: [100, 2, 2, 1, 0, -1],
    collected: [1, 0, 0, 1, -1, 5, 1.8],
    cleared: [0, 0, 100],
    falls: -2,
    won: true,
  });
  assert.equal(w.checkpoint, 12);
  assert.equal(w.won, false);
  assert.deepEqual(w.visited.sort(), [0, 1, 2]);
  assert.deepEqual(w.collected, [1, 0]);
  assert.deepEqual(w.combat.cleared, [0, 1]);
  assert.equal(w.falls, 0);
  const snapshot = saveWorld(w);
  snapshot.collected.push(4);
  snapshot.cleared.length = 0;
  snapshot.visited.push(4);
  assert.deepEqual(w.collected, [1, 0]);
  assert.equal(w.combat.cleared.length, 2);
  assert.ok(!w.visited.includes(4));
  assert.equal(createWorld({ checkpoint: 24 }).checkpoint, chase.checkpoint);
  assert.deepEqual(createWorld({ checkpoint: 9999 }), createWorld());
});

test('Map travel preserves discoveries and can only target visited chapters', () => {
  const fresh = createWorld();
  assert.equal(startChapter(fresh, 3), fresh);
  assert.equal(startChapter(fresh, Infinity), fresh);
  const late = createWorld({
    checkpoint: 28,
    collected: [0, 1, 3],
    cleared: [0, 3],
  });
  const back = startChapter(late, 1);
  assert.equal(back.checkpoint, chapterStarts[1]);
  assert.ok(back.bell && back.vent && back.broken);
  assert.deepEqual(back.collected, late.collected);
  assert.deepEqual(back.combat.cleared, late.combat.cleared);
  assert.deepEqual(startChapter(back, 4).visited, [0, 1, 2, 3, 4]);
  assert.equal(late.checkpoint, 28);
});

test('Falling turns into a sustained leaf glide and a second press launches away from the root wall', () => {
  const glide = createWorld();
  advance(glide, up, 0.57);
  for (let i = 0; i < 25; i++) {
    advance(glide, up, tick);
    assert.ok(glide.glide);
    assert.equal(glide.vy, 174);
  }
  const w = createWorld({ checkpoint: 7 });
  advance(w, { ...right, jump: true }, 0.65);
  assert.equal(w.wall, 0);
  assert.equal(w.x, walls[0].x - w.r);
  const before = w.y;
  advance(w, { ...right, jump: true }, 0.3);
  assert.ok(w.y < before - 60);
  advance(w, right, 0.04);
  const log = advance(w, { ...right, jump: true }, 0.09);
  assert.ok(log.some((e) => e.kind === 'kick'));
  assert.ok(w.vx < 0 && w.vy < 0 && w.airJump && w.airDash);
});

test('A closed root seal stops dashes. The flower bell opens it and survives a fall', () => {
  const w = createWorld({ checkpoint: 8 });
  advance(w, { ...right, action: true }, 0.5);
  assert.equal(w.x, gates[0].x - w.r);
  assert.ok(!gateOpen(w, gates[0]));
  const ledge = grounds.find((p) => p.x === 2294)!;
  Object.assign(w, { ground: ledge.id, x: 2410, y: ledge.y });
  const log = advance(w, idle, tick);
  assert.ok(log.some((e) => e.kind === 'bell'));
  assert.ok(gateOpen(w, gates[0]));
  respawn(w);
  assert.ok(gateOpen(w, gates[0]));
});

test('A tap deflects the nearest threat and only the returned seed opens a shield', () => {
  const w = createWorld({ checkpoint: 10 });
  assert.ok(!gateOpen(w, gates[1]));
  advance(w, { ...idle, fire: true }, 0.55);
  assert.equal(w.combat.foes[1].hp, 1);
  w.charge = 0;
  for (let i = 0; i < 180 && catchTarget(w)?.kind !== 'seed'; i++)
    advance(w, idle, tick);
  assert.equal(catchTarget(w)?.kind, 'seed');
  assert.deepEqual(advance(w, { ...idle, actionPressed: true }, tick / 3), []);
  const log = advance(w, idle, 0.49);
  assert.ok(log.some((e) => e.kind === 'reflect'));
  assert.ok(log.some((e) => e.kind === 'kill'));
  assert.ok(gateOpen(w, gates[1]));
  assert.equal(w.health, 3);
  assert.ok(gateOpen(createWorld(saveWorld(w)), gates[1]));
});

test('Holding a seed freezes flight, the enemy and the chase until an aimed release', () => {
  const w = createWorld({ checkpoint: 10 });
  for (let i = 0; i < 220 && catchTarget(w)?.kind !== 'seed'; i++)
    advance(w, idle, tick);
  const input = { ...idle, action: true, aim: { x: 0, y: -1 } };
  advance(w, input, 0.2);
  assert.equal(w.focus?.kind, 'seed');
  const frozen = structuredClone(w.combat);
  const time = w.time;
  advance(w, input, 0.8);
  assert.deepEqual(w.combat, frozen);
  assert.equal(time, w.time);
  const log = advance(w, idle, tick);
  assert.ok(!w.focus && w.vy < 0);
  assert.ok(log.some((e) => e.kind === 'reflect'));
  assert.ok(w.combat.shots.some((s) => s.kind === 'return' && s.vy > 0));
  assert.equal(w.combat.foes[1].hp, 1);
});

test('A thrown flower lantern follows its predicted arc and has one catch before landing', () => {
  const w = createWorld();
  const lamp = cast(w, 0.35);
  advance(w, { ...idle, fire: true }, DRAW_TIME + 0.03);
  const log = advance(w, idle, 0.35);
  assert.ok(
    log.some((e) => e.kind === 'throw') && log.some((e) => e.kind === 'pulse'),
  );
  assert.ok(w.orb && Math.hypot(w.orb.x - lamp.x, w.orb.y - lamp.y) < 1e-5);
  assert.equal(catchTarget(w)?.kind, 'orb');
  advance(w, { ...idle, action: true, aim: { x: 0, y: -1 } }, 0.2);
  assert.ok(w.focus);
  const out = advance(w, { ...idle, action: true }, FOCUS_TIME - 0.15);
  assert.ok(out.some((e) => e.kind === 'burst'));
  assert.ok(!w.orb && w.vy < 0 && w.airJump && w.airDash);
  assert.ok(w.thrown);
  advance(w, idle, 1.8);
  assert.equal(w.ground, 0);
  assert.ok(!w.thrown);
});

test('The same stream cannot rearm before landing, and a dash is refreshed upon contact', () => {
  const w = createWorld({ checkpoint: 3, cleared: [0] });
  advance(w, right, 0.35);
  advance(w, { ...right, jump: true }, 0.31);
  assert.equal(targetDrop(w)?.id, drops[0].id);
  const events = advance(w, { ...right, jump: true, pressed: true }, 0.21);
  assert.deepEqual(
    events.filter((e) => e.kind === 'burst').map((e) => e.id),
    [0],
  );
  assert.deepEqual(w.spent, [0]);
  assert.equal(targetDrop(w), null);
  assert.equal(advance(w, { ...idle, action: true }, tick)[0].kind, 'rush');
  advance(w, idle, 0.23);
  assert.equal(w.airDash, false);
  assert.ok(
    !advance(w, { ...idle, action: true }, tick).some((e) => e.kind === 'rush'),
  );
  advance(w, idle, 1);
  assert.ok(w.ground >= 0 && w.airDash);
  assert.deepEqual(w.spent, []);
});

test('Swimming spends breath at depth, floating restores it and drowning respawns on a dry bank', () => {
  const w = createWorld({ checkpoint: 12, cleared: [2] });
  advance(w, right, 0.97);
  assert.ok(w.swim);
  advance(w, { ...idle, down: true }, 2);
  assert.ok(w.breath < BREATH);
  advance(w, idle, 4);
  assert.ok(w.swim && w.y === pool.top + w.r);
  assert.equal(w.breath, BREATH);
  const events = advance(w, { ...idle, down: true }, BREATH + 1.4);
  assert.ok(events.some((e) => e.kind === 'respawn'));
  assert.equal(w.ground, 12);
  assert.ok(!w.swim);
});

test('An ordinary landing leaves the vent closed. A plunge releases the lift', () => {
  const w = createWorld({ checkpoint: 18 });
  advance(w, up, 1.5);
  advance(w, idle, 0.1);
  assert.ok(!w.vent);
  assert.ok(Math.abs(vent.x - w.x) < 105);
  advance(w, up, 0.19);
  const log = advance(w, { ...idle, down: true }, 0.3);
  assert.ok(log.some((e) => e.kind === 'slam'));
  assert.ok(log.some((e) => e.kind === 'vent'));
  assert.ok(w.vent);
  advance(w, { ...right, jump: true }, 0.94);
  assert.ok(w.y < vent.y - 221 && w.glide && w.airJump);
});

test('The surge punishes waiting and restarts at a safe bank without an immediate loop', () => {
  const w = createWorld({ checkpoint: 20 });
  advance(w, right, 0.36);
  assert.ok(w.tide !== null && w.x > chase.start);
  const log = advance(w, idle, 5);
  assert.ok(
    log.some((e) => e.kind === 'fall') && log.some((e) => e.kind === 'respawn'),
  );
  assert.equal(w.ground, 20);
  assert.equal(w.falls, 1);
  assert.equal(w.tide, null);
});

test('A short chapter of input gives identical saves at different display rates', () => {
  function run(hz: number) {
    const w: World = createWorld();
    const events = [];
    for (let i = 0; i < hz * 2; i++)
      events.push(
        ...advance(
          w,
          {
            move: i < (hz * 4) / 3 ? 1 : 0,
            jump: i >= (hz * 2) / 3 && i < (hz * 4) / 3,
          },
          1 / hz,
        ),
      );
    return { save: saveWorld(w), x: w.x, y: w.y, events };
  }
  const normal = run(60);
  assert.equal(normal.save.checkpoint, 1);
  for (const hz of [15, 30, 120, 144]) assert.deepEqual(run(hz), normal);
});

test('A missed high jump cannot turn the chase off by sliding under the exit', () => {
  const w = createWorld({ checkpoint: 20 });
  Object.assign(w, {
    x: surface.x + 5,
    y: surface.y + 120,
    ground: -1,
    tide: surface.y + 130,
    vy: 100,
  });
  const log = advance(w, idle, 0.3);
  assert.ok(log.some((e) => e.kind === 'fall'));
  assert.ok(!w.broken);
});
test('A return visit can repeat the escape and burst through once without a second surge at the tree', () => {
  const w = createWorld({ checkpoint: 20, broken: true });
  Object.assign(w, {
    x: surface.x + 5,
    y: surface.y - 80,
    ground: -1,
    tide: surface.y + 130,
    vy: -100,
  });
  const log = advance(w, right, 0.35);
  assert.equal(log.filter((e) => e.kind === 'break').length, 1);
  assert.equal(w.tide, null);
  assert.equal(w.ground, 25);
});
test('A spent air lantern does not lock the ability on a safe ledge', () => {
  const w = createWorld();
  advance(w, { ...idle, fire: true }, 0.6);
  assert.ok(advance(w, idle, 1.8).some((e) => e.kind === 'throw'));
  assert.ok(!w.orb && !w.thrown);
  advance(w, { ...idle, fire: true }, 0.65);
  assert.ok(advance(w, idle, 0.2).some((e) => e.kind === 'throw'));
});

test('Root tension survives a direction change long enough for a diagonal leap straight to the bell', () => {
  const w = createWorld({ checkpoint: 7 });
  advance(w, { ...right, jump: true }, 1.52);
  const log = advance(w, right, 0.6);
  assert.equal(w.wallPower, 1);
  assert.equal(log.filter((e) => e.kind === 'charged').length, 1);
  advance(w, idle, 0.065);
  const leap = advance(w, up, 1.4);
  assert.equal(leap[0].kind, 'kick');
  assert.equal(w.ground, 35);
  assert.ok(w.bell);
  assert.equal(w.wallPower, 0);
  assert.equal(w.wallGrace, 0);
});

test('Stomping or drifting away from the wall lets go of the fibre', () => {
  for (const dive of [false, true]) {
    const w = createWorld({ checkpoint: 7 });
    advance(w, { ...right, jump: true }, 1.52);
    advance(w, right, 0.6);
    assert.equal(w.wallPower, 1);
    advance(w, { ...idle, down: dive }, dive ? tick : 0.16);
    assert.equal(w.wall, -1);
    assert.equal(w.wallPower, 0);
    assert.equal(w.wallGrace, 0);
    assert.equal(w.dive, dive);
    assert.ok(!advance(w, up, tick).some((e) => e.kind === 'kick'));
  }
});
