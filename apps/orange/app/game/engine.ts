import { levels, WIDTH } from './levels.ts';

export { HEIGHT, levels, WIDTH } from './levels.ts';

export const LAUNCH = { x: WIDTH / 2, y: 64 };
export const BALL_RADIUS = 20;
export const CATCH_Y = 675;
export const GOLD_COMBO = 3;

const HZ = 120;
const SPEED = 490;
const GRAVITY = 740;
const radii = { orange: 25, stone: 17, bumper: 27 };

export type Point = { x: number; y: number };
type Ball = Point & { vx: number; vy: number; spin: number; age: number };
export type Peg = Point & {
  id: number;
  kind: keyof typeof radii;
  r: number;
  moving: boolean;
  spent: boolean;
  restX: number;
  travel: number;
  vx: number;
};
export type GameEvent = Point & {
  kind: Peg['kind'] | 'wall' | 'catch' | 'miss' | 'won' | 'lost';
  points: number;
  combo: number;
};

export type Game = {
  level: number;
  phase: 'aim' | 'flying' | 'won' | 'lost';
  time: number;
  fraction: number;
  pegs: Peg[];
  ball: Ball | null;
  boatX: number;
  boatWidth: number;
  shots: number;
  score: number;
  combo: number;
  bestCombo: number;
  total: number;
  remaining: number;
  stars: number;
  bonus: number;
};

export function createGame(level = 0): Game {
  const layout = levels[level];
  const pegs: Peg[] = [];
  for (const kind of ['orange', 'stone', 'bumper'] as const) {
    for (const [x, y, travel = 0] of layout[kind] ?? []) {
      pegs.push({
        id: pegs.length,
        kind,
        r: radii[kind],
        x,
        y,
        restX: x,
        moving: travel !== 0,
        travel,
        vx: 0,
        spent: false,
      });
    }
  }
  return {
    level,
    phase: 'aim',
    time: 0,
    fraction: 0,
    pegs,
    ball: null,
    boatX: WIDTH / 2,
    boatWidth: 166 - level * 4,
    shots: layout.shots,
    score: 0,
    combo: 0,
    bestCombo: 0,
    total: layout.orange.length,
    remaining: layout.orange.length,
    stars: 0,
    bonus: 0,
  };
}

// Solve |(dx, dy - g*t²/2)| = speed*t for the shorter flight. A tap on a
// distant orange still aims through its centre even as gravity bends the arc.
export function shoot(game: Game, aim: Point) {
  if (
    game.phase !== 'aim' ||
    !Number.isFinite(aim.x) ||
    !Number.isFinite(aim.y)
  )
    return false;
  const dx = aim.x - LAUNCH.x;
  const dy = Math.max(12, aim.y - LAUNCH.y);
  const d2 = dx * dx + dy * dy;
  const a = SPEED * SPEED + GRAVITY * dy;
  const t2 =
    (2 * d2) / (a + Math.sqrt(Math.max(0, a * a - GRAVITY * GRAVITY * d2)));
  const angle = Math.max(
    -1.36,
    Math.min(1.36, Math.atan2(dx, dy - (GRAVITY * t2) / 2)),
  );
  if (!Number.isFinite(angle)) return false;
  game.ball = {
    ...LAUNCH,
    vx: SPEED * Math.sin(angle),
    vy: SPEED * Math.cos(angle),
    spin: 0,
    age: 0,
  };
  game.shots--;
  game.combo = 0;
  game.phase = 'flying';
  return true;
}

function contact(
  game: Game,
  kind: GameEvent['kind'],
  { x, y }: Point,
  points = 0,
): GameEvent {
  return { kind, x, y, points, combo: game.combo };
}

function harvest(game: Game, ball: Ball, peg: Peg, events: GameEvent[]) {
  // Fruit gives way. A glancing hit nudges the ball away from the stem,
  // while a centre hit carries straight on into a possible chain.
  const speed = Math.max(1, Math.hypot(ball.vx, ball.vy));
  const side =
    ((ball.x - peg.x) * ball.vy - (ball.y - peg.y) * ball.vx) /
    ((peg.r + BALL_RADIUS) * speed);
  const vx = ball.vx;
  ball.vx = vx * 0.9 + ball.vy * side * 0.1;
  ball.vy = ball.vy * 0.9 - vx * side * 0.1;
  game.remaining--;
  game.combo++;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  const points = game.combo * 100;
  game.score += points;
  events.push(contact(game, 'orange', peg, points));
  if (game.remaining === 0) {
    game.phase = 'won';
    game.ball = null;
    const [two, three] = levels[game.level].stars;
    game.stars = game.shots >= three ? 3 : game.shots >= two ? 2 : 1;
    game.bonus = game.shots * 100;
    game.score += game.bonus;
    events.push(contact(game, 'won', peg, game.bonus));
  }
}

function bounce(ball: Ball, peg: Peg) {
  const dx = ball.x - peg.x,
    dy = ball.y - peg.y;
  const vx = ball.vx - peg.vx,
    vy = ball.vy;
  const radius = peg.r + BALL_RADIUS;
  // Rewind along the relative velocity to first contact. Reflecting from
  // the penetrated position produces abrupt jumps on grazing shots.
  const a = vx * vx + vy * vy;
  const b = vx * dx + vy * dy;
  const c = dx * dx + dy * dy - radius * radius;
  const rewind = Math.min(
    1 / HZ,
    (b + Math.sqrt(b * b - a * c)) / Math.max(1, a),
  );
  const nx = (dx - vx * rewind) / radius,
    ny = (dy - vy * rewind) / radius;
  const normal = vx * nx + vy * ny;
  if (normal >= 0) return false;
  const rebound =
    peg.kind === 'bumper' ? Math.max(-normal * 1.04, 430) : -normal * 0.7;
  ball.vx += (rebound - normal) * nx;
  ball.vy += (rebound - normal) * ny;
  const limit = Math.max(1, Math.hypot(ball.vx, ball.vy) / 960);
  ball.vx /= limit;
  ball.vy /= limit;
  ball.x += (ball.vx - peg.vx - vx) * rewind;
  ball.y += (ball.vy - vy) * rewind;
  return true;
}

function boatAt(game: Game, time: number) {
  const range = (WIDTH - game.boatWidth) / 2 - 45;
  return WIDTH / 2 + range * Math.sin(time * (0.93 + 0.06 * game.level));
}

function sideWall(game: Game, ball: Ball, events: GameEvent[]) {
  if (ball.x >= BALL_RADIUS && ball.x <= WIDTH - BALL_RADIUS) return;
  const left = ball.x < BALL_RADIUS;
  ball.x = 2 * (left ? BALL_RADIUS : WIDTH - BALL_RADIUS) - ball.x;
  ball.vx *= -0.94;
  events.push(contact(game, 'wall', { x: left ? 0 : WIDTH, y: ball.y }));
}

function land(game: Game, ball: Ball, events: GameEvent[]) {
  // Judge the crossing at the basket rim, even if the ball would have
  // bounced off the edge during the remainder of this tick.
  const overshoot = (ball.y - CATCH_Y) / ball.vy;
  ball.x -= ball.vx * overshoot;
  ball.y = CATCH_Y;
  sideWall(game, ball, events);
  const caught =
    Math.abs(ball.x - boatAt(game, game.time - overshoot)) <=
    game.boatWidth / 2;
  if (caught) game.shots++;
  game.ball = null;
  for (const peg of game.pegs) peg.spent = false;
  game.phase = game.shots ? 'aim' : 'lost';
  events.push(contact(game, caught ? 'catch' : 'miss', ball));
  if (!game.shots) events.push(contact(game, 'lost', ball));
}

function tick(game: Game, events: GameEvent[], ticks = 1) {
  game.time = (Math.round(game.time * HZ) + ticks) / HZ;
  game.boatX = boatAt(game, game.time);
  const rate = 1.15 + game.level * 0.1;
  const wave = Math.sin(game.time * rate);
  const speed = rate * Math.cos(game.time * rate);
  for (const peg of game.pegs) {
    if (!peg.moving) continue;
    peg.vx = speed * peg.travel;
    peg.x = peg.restX + wave * peg.travel;
  }
  const ball = game.ball;
  if (!ball) return;
  ball.age += 1 / HZ;
  ball.x += ball.vx / HZ;
  // Long chains settle faster without changing a direct shot's arc.
  const gravity = GRAVITY * (1 + Math.max(0, ball.age - 1.25) * 1.45);
  ball.y += (ball.vy + gravity / (2 * HZ)) / HZ;
  ball.vy += gravity / HZ;
  ball.spin += (35 + ball.vx * 0.4) / (HZ * BALL_RADIUS);
  if (ball.y >= CATCH_Y) return land(game, ball, events);
  sideWall(game, ball, events);
  if (ball.y < BALL_RADIUS) {
    ball.y = 2 * BALL_RADIUS - ball.y;
    ball.vy *= -0.7;
    events.push(contact(game, 'wall', { x: ball.x, y: 0 }));
  }
  for (let i = game.pegs.length - 1; i >= 0; i--) {
    const peg = game.pegs[i];
    if (peg.spent) continue;
    const dx = ball.x - peg.x,
      dy = ball.y - peg.y;
    if (dx * dx + dy * dy > (BALL_RADIUS + peg.r) ** 2) continue;
    if (peg.kind === 'orange') {
      game.pegs.splice(i, 1);
      harvest(game, ball, peg, events);
      if (!game.ball) return;
    } else if (bounce(ball, peg)) {
      // Each spring fires once per shot, so narrow gaps cannot trap a ball.
      peg.spent = true;
      events.push(contact(game, peg.kind, peg));
      sideWall(game, ball, events);
    }
  }
}

export function step(game: Game, dtSeconds: number) {
  const events: GameEvent[] = [];
  if (
    !(dtSeconds > 0) ||
    !Number.isFinite(dtSeconds * HZ) ||
    game.phase === 'won' ||
    game.phase === 'lost'
  )
    return events;
  game.fraction += dtSeconds * HZ;
  const ticks = Math.floor(game.fraction + 1e-9);
  game.fraction -= ticks;
  if (Math.abs(game.fraction) < 1e-9) game.fraction = 0;
  for (let i = 0; i < ticks; i++) {
    if (!game.ball) {
      // The boat and branches have analytic paths. Skip idle substeps.
      if (game.phase === 'aim') tick(game, events, ticks - i);
      break;
    }
    tick(game, events);
  }
  return events;
}

export function goldGuide(game: Pick<Game, 'phase' | 'combo'>) {
  return game.phase === 'aim' && game.combo >= GOLD_COMBO;
}

export function predict(game: Game, aim: Point) {
  const points: (Point & { hit?: boolean; caught?: boolean })[] = [];
  if (game.phase !== 'aim') return points;
  // Share collision code and clock with the live shot, even for moving gates.
  const copy = { ...game, pegs: game.pegs.map((peg) => ({ ...peg })) };
  if (!shoot(copy, aim)) return points;
  points.push({ ...LAUNCH });
  const events: GameEvent[] = [];
  const full = goldGuide(game);
  let afterHit = 0;
  while (copy.ball && (full || afterHit < 7)) {
    const ball = copy.ball;
    events.length = 0;
    tick(copy, events);
    const last = points[points.length - 1];
    const hit = (full || !afterHit) && events.length > 0;
    const gap = Math.hypot(ball.x - last.x, ball.y - last.y);
    if (hit || gap >= 13) {
      // Leave room for the impact ring even when it falls between dots.
      if (hit && gap < 13 && !last.hit && points.length > 1) points.pop();
      const caught = full && events.some((event) => event.kind === 'catch');
      points.push({ x: ball.x, y: ball.y, hit, caught });
      if (hit || afterHit) afterHit++;
    }
  }
  return points;
}
