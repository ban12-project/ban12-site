import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type CombatEvent,
  createEncounter,
  type Encounter,
  type Fighter,
  GRAB_RANGE,
  nearestSeed,
  pulseEncounter,
  returnAim,
  stepEncounter,
} from '../app/game/ascent/encounter.ts';

const player: Fighter = { x: 0, y: 0, r: 20, vy: 0, face: 1 };
const moth = { x: 270, y: 0, hp: 2 };
const flower = { ...moth, bud: true };

function run(c: Encounter, ticks: number, p = player) {
  const events: CombatEvent[] = [];
  for (let i = 0; i < ticks; i++) events.push(...stepEncounter(c, p));
  return events;
}

function catchable(c: Encounter) {
  for (let i = 0; i < 360; i++) {
    const seed = nearestSeed(c, player);
    if (seed) return seed;
    stepEncounter(c, player);
  }
  assert.fail('No seed entered reach');
}

test('a patrolling moth tracks the player, commits its aim, and can be dodged', () => {
  const c = createEncounter([moth]);
  const f = c.foes[0];
  assert.deepEqual(run(c, 60, { ...player, x: -500 }), []);
  assert.notEqual(f.x, moth.x);
  assert.equal(stepEncounter(c, player)[0].kind, 'warn');
  run(c, 74, { ...player, y: 100 });
  assert.ok(f.aimY > 0 && f.timer > 0 && c.shots.length === 0);
  const locked = f.aimY;
  const dodge = { ...player, y: -100 };
  const spit = run(c, 36, dodge).find((e) => e.kind === 'spit');
  assert.equal(spit?.dy, locked);
  assert.equal(f.phase, 'rest');
  assert.ok(c.shots[0].vy > 0);
  assert.ok(!run(c, 160, dodge).some((e) => e.kind === 'hit'));
  run(c, 360, { ...player, x: -500 });
  assert.equal(c.shots.length, 0);
});

test('both attacks give a standing player time to catch and a break between volleys', () => {
  function measure(bud: boolean) {
    const c = createEncounter([{ ...moth, bud }]);
    const spits: number[] = [];
    let speed = 0;
    let reachable = -1;
    let hit = -1;
    for (let i = 0; i < 480; i++) {
      if (reachable < 0 && nearestSeed(c, player)) reachable = i;
      for (const e of stepEncounter(c, player)) {
        if (e.kind === 'spit') {
          spits.push(i);
          const s = c.shots[0];
          speed = Math.hypot(s.vx, s.vy);
        }
        if (e.kind === 'hit' && hit < 0) hit = i;
      }
    }
    assert.ok(spits[0] >= 0.5 * 120 && reachable > spits[0]);
    assert.ok(hit - reachable >= 0.54 * 120);
    const interval = (spits[1] - spits[0]) / 120;
    assert.ok(interval >= 1.8 && interval <= 2.8);
    return { speed, interval };
  }
  const regular = measure(false);
  const boss = measure(true);
  assert.ok(boss.speed > regular.speed && boss.interval < regular.interval);
});

test('held fire tracks the nearest moth on either side, ahead of a shielded bud', () => {
  const c = createEncounter([
    moth,
    { ...moth, x: -170 },
    { ...flower, x: 0, y: 110 },
  ]);
  const events = run(c, 90, { ...player, fire: true });
  const shots = events.filter((e) => e.kind === 'fire');
  assert.deepEqual(
    shots.map((e) => e.id),
    [1, 1, 0],
  );
  assert.ok(shots[0].dx < 0 && shots[2].dx > 0);
  assert.deepEqual(
    events
      .filter((e) => e.id === 1 && (e.kind === 'strike' || e.kind === 'kill'))
      .map((e) => e.kind),
    ['strike', 'kill'],
  );
  assert.deepEqual(c.cleared, [1]);
});

test('a stomp or dash defeats moths but cannot bypass a bud, and immunity blocks contact damage', () => {
  const near = { ...moth, x: 0, y: 38 };
  for (const bud of [false, true]) {
    for (const dashing of [false, true]) {
      const c = createEncounter([{ ...near, bud }]);
      const events = stepEncounter(c, { ...player, dashing, vy: 300 });
      assert.equal(
        events.some((e) => e.kind === 'stomp'),
        !dashing,
      );
      assert.equal(c.foes[0].hp, bud ? near.hp : 0);
      assert.ok(!events.some((e) => e.kind === 'hit'));
    }
  }
  const c = createEncounter([near, near]);
  assert.ok(
    !stepEncounter(c, { ...player, immune: true }).some(
      (e) => e.kind === 'hit',
    ),
  );
  assert.equal(
    stepEncounter(c, player).filter((e) => e.kind === 'hit').length,
    1,
  );
});

test('a short tap late in the catch window returns a seed to its moving source', () => {
  for (const side of [-1, 1]) {
    const c = createEncounter([{ ...moth, x: side * moth.x }]);
    const seed = catchable(c);
    run(c, 60);
    const snapshot = structuredClone(c);
    assert.equal(nearestSeed(c, player)?.id, seed.id);
    const aim = returnAim(c, seed);
    assert.ok(
      aim.x * side > 0 && Math.abs(Math.hypot(aim.x, aim.y) - 1) < 1e-6,
    );
    assert.deepEqual(c, snapshot);
    const events = run(c, 90, {
      ...player,
      reflect: { id: seed.id, x: 0, y: 0 },
    });
    assert.deepEqual(
      events.map((e) => e.kind),
      ['reflect', 'kill'],
    );
    assert.ok(events[0].dx * side > 0);
    assert.deepEqual(c.cleared, [0]);
    assert.equal(c.foes[0].flash, 0);
  }
});

test('two incoming seeds can be selected in turn and a stale grab never redirects either one', () => {
  const c = createEncounter([flower, { ...flower, x: -245 }]);
  run(c, 95);
  assert.equal(c.shots.length, 2);
  assert.equal(nearestSeed(c, player), null);
  const reflect = { id: c.shots[1].id, x: 0, y: 0 };
  const action = { ...player, reflect };
  assert.deepEqual(stepEncounter(c, action), []);
  run(c, 35);
  assert.equal(nearestSeed(c, player)?.source, 1);
  assert.equal(stepEncounter(c, action)[0].kind, 'reflect');
  assert.equal(nearestSeed(c, player)?.source, 0);
  assert.deepEqual(stepEncounter(c, action), []);
  assert.equal(c.shots[0].kind, 'seed');
  assert.equal(c.shots[1].kind, 'return');
});

test('aim can redirect a seed to a different moth or expend it in open air for recoil', () => {
  const c = createEncounter([moth, { x: 110, y: -415, hp: 2 }]);
  const seed = catchable(c);
  const free = structuredClone(c);
  const other = c.foes[1];
  const reflect = { id: seed.id, x: other.x - seed.x, y: other.y - seed.y };
  stepEncounter(c, { ...player, reflect });
  assert.equal(seed.target, 1);
  run(c, 100);
  assert.deepEqual(c.cleared, [1]);

  const down = { id: seed.id, x: 0, y: 1 };
  const events = stepEncounter(free, { ...player, reflect: down });
  assert.ok(events.some((e) => e.kind === 'reflect' && e.dy > 0.99));
  assert.equal(free.shots[0].target, -1);
  assert.equal(nearestSeed(free, player), null);
  assert.ok(!run(free, 140).some((e) => e.kind === 'hit'));
  assert.deepEqual(free.cleared, []);
});

test('only returned seeds remove bud layers, with one tap per layer and persistent defeats', () => {
  const places = [{ ...flower, hp: 3 }];
  const c = createEncounter(places);
  const events: CombatEvent[] = [];
  for (let i = 0; i < 840 && !c.cleared.length; i++) {
    const seed = nearestSeed(c, player);
    const reflect = seed && { id: seed.id, ...returnAim(c, seed) };
    events.push(
      ...stepEncounter(c, {
        ...player,
        fire: true,
        reflect: reflect ?? undefined,
      }),
    );
  }
  assert.ok(events.some((e) => e.kind === 'shield'));
  assert.ok(!events.some((e) => e.kind === 'hit'));
  assert.equal(events.filter((e) => e.kind === 'reflect').length, 3);
  assert.equal(events.filter((e) => e.kind === 'strike').length, 2);
  assert.equal(c.foes[0].x, flower.x);
  assert.deepEqual(c.cleared, [0]);
  const loaded = createEncounter(places, [...c.cleared, 0, -1, 99]);
  assert.deepEqual(loaded.cleared, [0]);
  assert.equal(loaded.foes[0].phase, 'dead');
  assert.deepEqual(run(loaded, 480), []);
});

test('a pulse hurts nearby moths and turns seeds outward without a second recoil', () => {
  const c = createEncounter([
    flower,
    { ...moth, x: -115 },
    { ...moth, x: -490 },
  ]);
  pulseEncounter(c, player, 300, 1);
  assert.deepEqual(
    c.foes.map((f) => f.hp),
    [2, 1, 2],
  );
  pulseEncounter(c, player, 300, 1);
  const seed = catchable(c);
  const events = pulseEncounter(c, player, GRAB_RANGE, 10);
  assert.ok(!events.some((e) => e.kind === 'reflect'));
  assert.ok(seed.kind === 'return' && seed.vx > 0);
  assert.equal(c.foes[0].hp, 2);
  run(c, 90);
  assert.deepEqual(
    c.foes.map((f) => f.hp),
    [1, 0, 2],
  );
  assert.deepEqual(c.cleared, [1]);
});
