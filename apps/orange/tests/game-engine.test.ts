import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BALL_RADIUS,
  CATCH_Y,
  createGame,
  type GameEvent,
  goldGuide,
  LAUNCH,
  levels,
  predict,
  shoot,
  step,
  WIDTH,
} from '../app/game/engine.ts';

const centre = { x: 300, y: 420 };

test('The opening shot chains three oranges, with a fresh multiplier on each throw', () => {
  const game = createGame();
  assert.ok(shoot(game, centre));
  assert.equal(shoot(game, centre), false);
  assert.deepEqual(predict(game, centre), []);
  assert.equal(game.shots, levels[0].shots - 1);
  const hits = step(game, 1).filter((e) => e.kind === 'orange');
  assert.deepEqual(
    hits.map((e) => e.points),
    [100, 200, 300],
  );
  assert.equal(game.score, 600);
  assert.equal(game.remaining, game.total - 3);
  assert.ok(goldGuide(game));
  for (const [x, y] of [
    [161, 246],
    [439, 246],
    [207, 355],
    [393, 355],
  ]) {
    assert.ok(shoot(game, { x, y }));
    assert.equal(game.combo, 0);
    step(game, 1.5);
    assert.equal(game.combo, 2);
    assert.equal(goldGuide(game), false);
  }
  assert.equal(game.phase, 'won');
  assert.equal(game.bestCombo, 3);
  assert.equal(game.bonus, 100 * game.shots);
  assert.equal(game.score, 1800 + game.bonus);
  assert.equal(game.stars, game.shots >= 4 ? 3 : 2);
  assert.equal(shoot(game, centre), false);
  assert.deepEqual(step(game, 3), []);
});

test('A golden guide shows the full live trajectory, right down to a moving catch', () => {
  const landings = new Set<string>();
  for (const level of [0, 3, 5, 8, 11]) {
    for (const x of [76, 177, 300, 432]) {
      const game = createGame(level);
      step(game, 0.62);
      game.combo = 3;
      const aim = { x, y: 326 };
      const before = structuredClone(game);
      const path = predict(game, aim);
      assert.deepEqual(game, before);
      assert.ok(shoot(game, aim));
      assert.ok(!goldGuide(game));
      const events = step(game, 5);
      const landing = events.at(-1);
      assert.ok(landing && ['catch', 'miss'].includes(landing.kind));
      landings.add(landing.kind);
      const end = path.at(-1);
      assert.equal(end?.x, landing.x);
      assert.equal(end?.y, CATCH_Y);
      assert.equal(end?.caught, landing.kind === 'catch');
    }
  }
  assert.equal(landings.size, 2);
});

test('Catching the last shot returns it, then a miss with no oranges hit ends the game', () => {
  const game = createGame();
  game.shots = 1;
  step(game, 2.5);
  shoot(game, centre);
  const events = step(game, 1);
  assert.equal(events.at(-1)?.kind, 'catch');
  assert.equal(game.shots, 1);
  assert.equal(game.phase, 'aim');
  shoot(game, centre);
  assert.deepEqual(
    step(game, 1).map((e) => e.kind),
    ['miss', 'lost'],
  );
  assert.equal(game.phase, 'lost');
  assert.equal(game.shots, 0);
  assert.equal(game.score, 600);
  assert.equal(game.stars, 0);
  assert.equal(shoot(game, centre), false);
});

test('Stones and citrus slices rebound once per throw and reset before the next', () => {
  const game = createGame(3);
  shoot(game, centre);
  const spring = game.pegs.find((p) => p.kind === 'bumper');
  assert.ok(spring);
  const first = step(game, 0.5);
  assert.ok(spring.spent);
  const all = first.concat(step(game, 4));
  assert.equal(all.filter((e) => e.kind === 'bumper').length, 1);
  assert.ok(all.some((e) => e.kind === 'wall'));
  assert.ok(all.some((e) => e.kind === 'stone'));
  assert.ok(game.pegs.every((p) => !p.spent));
  assert.equal(game.phase, 'aim');
});

test('Moving targets, boat position and points agree at different display refresh rates', () => {
  function replay(hz: number) {
    const game = createGame(11);
    const events: GameEvent[] = [];
    for (let i = 0; i < hz; i++) step(game, 1 / hz);
    shoot(game, { x: 274, y: 330 });
    for (let i = 0; i < hz * 4; i++) events.push(...step(game, 1 / hz));
    return { game, events };
  }
  const reference = replay(120);
  for (const hz of [30, 60, 90, 144]) {
    assert.deepEqual(replay(hz), reference);
  }
});

test('The dotted path marks the actual first impact, including moving gates', () => {
  for (const level of [0, 3, 5, 8, 11]) {
    const game = createGame(level);
    step(game, 0.23);
    const before = structuredClone(game);
    const path = predict(game, centre);
    assert.deepEqual(game, before);
    assert.deepEqual(path[0], LAUNCH);
    assert.equal(path.filter((p) => p.hit).length, 1);
    const first = path.findIndex((p) => p.hit);
    assert.ok(path.length > first + 1);
    shoot(game, centre);
    for (let i = 0; i < 160; i++) {
      if (step(game, 1 / 120).length) break;
    }
    assert.equal(path[first].x, game.ball?.x);
    assert.equal(path[first].y, game.ball?.y);
  }
});

test('In the four introductory levels a centre tap always reaches the final fruit', () => {
  for (const [level, layout] of levels.slice(0, 4).entries()) {
    for (const [x, y] of layout.orange) {
      const game = createGame(level);
      game.pegs = game.pegs.filter(
        (peg) => peg.kind !== 'orange' || (peg.x === x && peg.y === y),
      );
      game.remaining = 1;
      shoot(game, { x, y });
      step(game, 5);
      assert.equal(game.phase, 'won', `${layout.name} at ${x},${y}`);
    }
  }
});

test('The full sweep of each branch stays on the board and clear of adjacent pieces', () => {
  for (const [level, { name }] of levels.entries()) {
    const { pegs } = createGame(level);
    for (const peg of pegs) {
      assert.ok(peg.restX - Math.abs(peg.travel) > peg.r, name);
      assert.ok(peg.restX + Math.abs(peg.travel) < WIDTH - peg.r, name);
      assert.ok(peg.y - peg.r > LAUNCH.y + BALL_RADIUS, name);
      assert.ok(peg.y + peg.r < CATCH_Y - BALL_RADIUS, name);
      for (const other of pegs.slice(peg.id + 1)) {
        const dx = Math.abs(peg.restX - other.restX);
        const travel = Math.abs(peg.travel - other.travel);
        const distance = Math.hypot(Math.max(0, dx - travel), peg.y - other.y);
        assert.ok(distance > peg.r + other.r, name);
      }
    }
  }
});

test('A bank shot stays in bounds when a peg or the waterline coincides with a wall hit', () => {
  for (const [level, x, y] of [
    [0, 9.2, 333],
    [2, 317, 195],
    [3, 540, 510],
  ]) {
    const game = createGame(level);
    shoot(game, { x, y });
    for (let i = 0; i < 600 && game.ball; i++) {
      const ball = game.ball;
      step(game, 1 / 120);
      assert.ok(ball.x >= BALL_RADIUS && ball.x <= WIDTH - BALL_RADIUS);
      assert.ok(ball.y >= BALL_RADIUS && ball.y <= CATCH_Y);
    }
    assert.equal(game.ball, null);
  }
});

test('All boards admit a three-star route without relying on refunds', () => {
  const row = Array.from({ length: 30 }, (_, i) => ({
    x: 10 + i * 20,
    y: 250,
  }));
  for (const [level, { name, shots, stars }] of levels.entries()) {
    let game = createGame(level);
    // Sample taps on visible oranges and a coarse sweep for bank shots.
    // Each throw starts five seconds apart, regardless of whether it landed
    // in the boat. Never count a refund towards the budget.
    for (let i = 0; i < shots - stars[1] && game.remaining; i++) {
      const targets = game.pegs
        .filter((p) => p.kind === 'orange')
        .map((p) => ({ x: Math.round(p.x), y: p.y }));
      let best = game;
      for (const target of [...targets, ...row]) {
        const shot = structuredClone(game);
        assert.ok(shoot(shot, target), name);
        step(shot, 5);
        assert.equal(shot.ball, null, name);
        if (shot.remaining < best.remaining) best = shot;
      }
      game = best;
    }
    assert.equal(game.phase, 'won', name);
    assert.equal(game.remaining, 0, name);
    assert.equal(game.stars, 3, name);
  }
});
