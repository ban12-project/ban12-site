import {
  deliver,
  fruit,
  type Leap,
  leapTime,
  portrait,
  type Stage,
} from './depth.ts';
import {
  BALL_RADIUS,
  CATCH_Y,
  type Game,
  type GameEvent,
  GOLD_COMBO,
  goldGuide,
  LAUNCH,
  type Point,
  predict,
} from './engine.ts';
import { scenery } from './levels.ts';
import type { Sprite, SpriteName } from './renderer';

type Burst = GameEvent & { age: number };
const fruitSize = 128 / 50; // texture width divided by the illustrated radius

// Keep motion that doesn't affect collisions out of the simulation. Times
// here continue through the brief harvest animation after the final hit.
export function createScene(entrance = true) {
  let elapsed = 0;
  let bursts: Burst[] = [];
  let trail: (Point & { age: number })[] = [];
  let leap: Leap | null = entrance
    ? { kind: 'enter', age: 0, ...LAUNCH }
    : null;
  let press = 0;
  let items: Sprite[];

  function put(
    image: SpriteName,
    x: number,
    y: number,
    w: number,
    h = w,
    rotation = 0,
    alpha = 1,
  ) {
    if (alpha > 0 && w > 0 && h > 0)
      items.push({ image, x, y, w, h, rotation, alpha });
  }

  function boat(game: Game, time: number) {
    const w = game.boatWidth;
    const x = game.boatX;
    const catchAge = bursts.find((b) => b.kind === 'catch')?.age;
    const dip = catchAge
      ? Math.sin(catchAge * 18) * Math.exp(-7 * catchAge) * 16
      : 0;
    const y = CATCH_Y + 1.5 * Math.sin(time * 3) + dip;
    const water = y + w * 0.405;
    put('shadow', x, water, w * 1.5, 27);
    for (let i = 0; i < 3; i++) {
      const phase = (time * 0.65 + i / 3) % 1;
      put(
        'ring',
        x,
        water + phase * 7,
        w * (0.78 + phase),
        9 + 20 * phase,
        0,
        0.78 * (1 - phase),
      );
    }
    put('boat', x, y + w * 0.15, w * 1.5, w * 0.7, Math.sin(time * 2) * 0.016);
  }

  function guide(game: Game, aim: Point, time: number) {
    const arc = predict(game, aim);
    const gold = goldGuide(game);
    const night = scenery(game.level) === 'night';
    let bounced = false;
    for (let i = 1; i < arc.length; i++) {
      const { x, y, hit, caught } = arc[i];
      if (gold) {
        const glow = (1 + Math.cos(i * 0.62 - time * 7)) * 0.5;
        if (hit) {
          put('glow', x, y, 57);
          put('ring', x, y, 22);
        }
        const size = hit ? 11 : 7 + glow * 2;
        put('ivory', x, y, size + 3);
        put('juice', x, y, size);
        if (caught) {
          put('glow', x, y, 80);
          put('spark', x, y, 54, 54, time);
        } else if (glow > 0.92 && y < CATCH_Y - 45) put('spark', x, y, 15);
        continue;
      }
      if (hit) {
        put('ring', x, y, 19);
        put('aim', x, y, 16);
        bounced = true;
      }
      const d = bounced ? 6 : 8 + 1.4 * Math.sin(i - time * 9);
      put('ivory', x, y, d + 3, d + 3, 0, bounced ? 0.67 : 1);
      put(
        bounced ? 'juice' : night ? 'ivory' : 'dot',
        x,
        y,
        d,
        d,
        0,
        bounced ? 0.76 : 0.96,
      );
    }
  }

  function burst(b: Burst) {
    const t = b.age;
    const water = b.kind === 'miss';
    const ripe = b.kind === 'orange';
    const harvest = b.kind === 'won';
    const caught = b.kind === 'catch';
    const x = b.x;
    const y = b.y + (water ? 16 : 0);
    const life = t / (harvest ? 0.88 : 0.54);
    const fade = 1 - life;
    if (fade <= 0 || b.kind === 'lost') return;
    if (water) {
      put('ring', x, y, 42 + t * 220, 9 + t * 55, 0, fade);
      put('ring', x, y, 24 + t * 140, 7 + t * 32, 0, fade * 0.6);
    } else {
      put('glow', x, y, 122, 122, 0, 1 - t * 3.5);
      const ring = 35 + life * 110;
      put('ring', x, y, ring, ring, 0, 1 - life * 2);
    }
    const count = harvest ? 44 : ripe || caught ? 15 : 7;
    for (let i = 0; i < count; i++) {
      // A reproducible spray with varied speeds and no per-particle RNG.
      const angle = i * 2.4 + x;
      const speed = (harvest ? 530 : 115) + ((i * 43) % 142);
      const px = x + Math.cos(angle) * t * speed;
      const py =
        y - (Math.sin(angle) * speed + (water ? 160 : 70)) * t + 420 * t * t;
      const leaf = !water && i % 5 === 0 && (harvest || ripe);
      const image = water
        ? 'ivory'
        : leaf
          ? 'leaf'
          : i % 3 === 0
            ? 'spark'
            : ripe
              ? 'juice'
              : 'ivory';
      const d =
        (image === 'spark' || leaf ? 28 : 6 + (i % 7)) * Math.sqrt(fade);
      put(
        image,
        px,
        py,
        d,
        water ? d * 1.5 : d,
        angle + t * 8,
        Math.min(1, fade * 2),
      );
    }
  }

  function paint(
    game: Game,
    aim: Point,
    dt: number,
    events: GameEvent[],
    reduced: boolean,
    stage: Stage,
    aiming: boolean,
  ) {
    items = [];
    elapsed += dt;
    const time = reduced ? 0 : elapsed;
    if (reduced || aiming || game.phase === 'flying') leap = null;
    if (leap) {
      leap.age += dt;
      if (leap.age >= leapTime[leap.kind]) leap = null;
    }
    press = reduced
      ? 0
      : press + ((aiming ? 1 : 0) - press) * (1 - Math.exp(-dt * 19));
    if (reduced) bursts = [];
    else {
      for (const burst of bursts) burst.age += dt;
      bursts = bursts.filter((b) => b.age < 0.9);
      for (const event of events) {
        bursts.push({ ...event, age: 0 });
        if (event.kind === 'won') {
          leap = { ...event, kind: 'win', age: 0 };
        } else if (
          game.phase === 'aim' &&
          (event.kind === 'catch' || event.kind === 'miss')
        ) {
          if (event.combo >= GOLD_COMBO)
            leap = { ...event, kind: 'chain', age: 0 };
          else if (event.kind === 'catch')
            leap = { ...event, kind: 'catch', age: 0 };
        }
      }
    }
    boat(game, time);
    const open = game.phase === 'aim';
    const lens =
      (open ? 220 : 164) +
      18 * press +
      (leap ? Math.sin((Math.PI * leap.age) / leapTime[leap.kind]) * 56 : 0);
    put(
      'aperture',
      LAUNCH.x,
      LAUNCH.y,
      lens,
      lens * 0.6,
      0,
      open || leap ? 1 : 0.62,
    );

    const track = scenery(game.level) === 'night' ? 'ivory' : 'dot';
    for (const peg of game.pegs) {
      if (peg.moving) {
        const length = Math.abs(peg.travel);
        for (let offset = -length; offset <= length; offset += 10)
          put(track, peg.restX + offset, peg.y, 4, 4, 0, 0.34);
      }
    }
    if (game.phase === 'aim') guide(game, aim, time);

    for (const { id, x, y, r, kind, spent } of game.pegs) {
      const spring = kind === 'bumper';
      const start =
        reduced || game.phase !== 'aim'
          ? 1
          : Math.min(1, Math.max(0, (game.time - y * 0.00032) * 3.9));
      const scale = 1 + 2.5 * (start - 1) ** 3 + 1.5 * (start - 1) ** 2;
      const size = r * fruitSize * scale;
      if (!spent)
        put('shadow', x + 4, y + 10, size * 1.19, size * 1.1, 0, 0.86);
      if (kind === 'orange') {
        if (scale > 0) {
          const phase = id * 27 + time * 1.6;
          const yaw = Math.sin(phase) * 0.34 + ((aim.x - x) / 600) * 0.35;
          items.push(
            fruit(
              'orange',
              { x, y },
              r * scale,
              0.04,
              yaw,
              0.08 + 0.13 * Math.sin(phase * 0.7),
              Math.sin(phase) * 0.16,
            ),
          );
        }
        continue;
      }
      if (spring && !spent) {
        const glow = 128 + Math.sin(time * 3) * 12;
        put('glow', x, y, glow);
      }
      const angle = spring ? time * 0.4 : Math.sin(id * 27 + time * 1.6) * 0.13;
      put(spring ? 'slice' : kind, x, y, size, size, angle, spent ? 0.22 : 1);
    }

    const ball = game.ball;
    if (game.phase === 'aim' && !leap) {
      const lean = Math.atan2(aim.x - LAUNCH.x, Math.max(24, aim.y - LAUNCH.y));
      const y = LAUNCH.y + Math.sin(time * 3) * 2.4 - 3 * press;
      if (goldGuide(game)) {
        for (let i = 0; i < 5; i++) {
          const a = time * 1.1 + (i * 2 * Math.PI) / 5;
          put(
            'spark',
            LAUNCH.x + Math.cos(a) * 58,
            y + Math.sin(a) * 49,
            20,
            20,
            a,
          );
        }
      }
      put('glow', LAUNCH.x, y, 133);
      put('shadow', LAUNCH.x + 5, y + 13, 121, 110);
      const blink = Math.max(0, 1 - Math.abs((time % 3.9) - 2.5) * 11);
      const yaw = Math.sin(time * 1.7) * 0.15 + lean * 0.54;
      items.push(
        fruit(
          'player',
          { x: LAUNCH.x, y },
          37 + press * 8,
          0.21,
          yaw,
          0.13 + 0.11 * press,
          -lean * 0.24,
          blink,
        ),
      );
    }
    for (const point of trail) point.age += dt;
    trail = reduced ? [] : trail.filter((p) => p.age < 0.14);
    for (const point of trail) {
      const f = 1 - point.age / 0.14;
      put('juice', point.x, point.y, f * 39, f * 39, 0, f * 0.58);
      put('ivory', point.x, point.y, f * 21, f * 21, 0, f * 0.65);
    }
    if (ball) {
      if (!reduced) trail.push({ x: ball.x, y: ball.y, age: 0 });
      const size = BALL_RADIUS * fruitSize;
      put('shadow', ball.x + 7, ball.y + 16, size * 1.4, size * 1.3);
      put('glow', ball.x, ball.y, size * 1.8);
      items.push(
        fruit(
          'player',
          ball,
          BALL_RADIUS,
          0.22,
          Math.sin(ball.spin) * 0.78,
          0.18 + Math.sin(ball.age * 8) * 0.25,
          ball.spin,
        ),
      );
    }
    for (const event of bursts) burst(event);
    for (const event of bursts) {
      if (event.kind === 'orange') deliver(items, event, stage);
    }
    if (leap) portrait(items, leap, game.boatX);
    return items;
  }

  return {
    paint,
    get active() {
      return !!leap || bursts.length > 0 || press > 0.01;
    },
  };
}
