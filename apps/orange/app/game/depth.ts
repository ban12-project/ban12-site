import { LAUNCH, type Point, WIDTH } from './engine.ts';
import type { Sprite, View } from './renderer';

export type Stage = View & { harvest: Point };
export type Leap = Point & {
  kind: 'enter' | 'chain' | 'win' | 'catch';
  age: number;
};

export const WIN_TIME = 1.1;
export const leapTime = { enter: 1.3, chain: 0.89, win: WIN_TIME, catch: 0.57 };

const tau = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

export function fruit(
  image: 'orange' | 'player',
  { x, y }: Point,
  radius: number,
  depth: number,
  yaw: number,
  pitch: number,
  rotation: number,
  blink = 0,
): Sprite {
  return {
    image,
    x,
    y,
    w: radius * 2.56,
    h: radius * 2.56,
    rotation,
    fruit: { yaw, pitch, blink, depth },
  };
}

// The pinball itself stays on the physical board. Only a picked orange can
// leave this plane. Fit the apex between the rail and the edge of the screen.
export function delivery(
  from: Point,
  stage: Stage,
  t: number,
  chain: boolean,
  side: number,
) {
  const to = stage.harvest;
  const along = t * t;
  const arc = 4 * t * (1 - t);
  const startX = mix(from.x, to.x, 0.25);
  const reach = side < 0 ? -stage.x : stage.width - stage.x;
  const lane = side < 0 ? 0 : WIDTH;
  const edge =
    side < 0
      ? Math.max(reach + 68, lane - 75)
      : Math.min(reach - 68, lane + 75);
  const bend = chain
    ? edge - startX
    : side * Math.min(88, Math.abs(startX - reach) * 0.65);
  const z = (chain ? 0.8 : 0.52) * arc;
  const radius = mix(25, 13, along) / (1 - z);
  return {
    x: mix(from.x, to.x, along) + bend * arc,
    y:
      mix(from.y, to.y, along) -
      Math.min(98, Math.abs(from.y - to.y) * 0.22) * arc,
    radius,
    z,
  };
}

export function deliver(
  items: Sprite[],
  from: Point & { combo: number; age: number },
  stage: Stage,
) {
  const chain = from.combo % 3 === 0;
  const t = from.age / (chain ? 0.72 : 0.55);
  const side =
    Math.abs(from.x - LAUNCH.x) < 35
      ? from.combo % 2
        ? 1
        : -1
      : Math.sign(from.x - LAUNCH.x);
  if (t >= 1) {
    const size = (1 - (t - 1) * 4) * 80;
    if (size > 0)
      items.push({
        image: 'spark',
        ...stage.harvest,
        w: size,
        h: size,
        rotation: t * 3,
        front: true,
      });
    return;
  }
  for (let i = 1; i <= 7; i++) {
    const tail = t - i * 0.018;
    if (tail < 0) break;
    const { x, y, radius } = delivery(from, stage, tail, chain, side);
    const d = radius * (1 - i / 8);
    items.push({ image: 'glow', x, y, w: d * 2.4, h: d * 2.4, alpha: 0.6 });
    if (i % 2)
      items.push({
        image: 'drop',
        x: x + i * side,
        y,
        w: d * 0.58,
        h: d * 0.58,
      });
  }
  const p = delivery(from, stage, t, chain, side);
  const r = p.radius;
  const lift = p.z * 76;
  items.push({
    image: 'shadow',
    x: p.x + lift * 0.45,
    y: p.y + lift,
    w: r * 3.7,
    h: r * 3,
    alpha: 0.72 - p.z * 0.43,
  });
  items.push(
    fruit(
      'orange',
      p,
      r,
      0.27 + p.z * 0.65,
      0.2 + side * t * 5.5,
      -0.32 + 0.55 * Math.sin(t * tau),
      side * t * 4.2,
    ),
  );
}

// A camera push has a finite focal distance. Easing the distance rather
// than the pixel diameter gives the last few inches of the leap real weight.
export function projectLeap(leap: Leap, boatX: number) {
  const t = clamp(leap.age / leapTime[leap.kind]);
  const enter = leap.kind === 'enter';
  const win = leap.kind === 'win';
  const small = leap.kind === 'catch';
  const end = win ? { x: boatX, y: 686 } : LAUNCH;
  const progress = smooth(t);
  const envelope = Math.sin(t * Math.PI);
  const z =
    (small ? 0.52 : enter ? 0.786 : win ? 0.85 : 0.788) *
    (1 - (2 * t - 1) ** 4);
  const size = mix(enter ? 37 : 21, win ? 16 : 37, progress);
  const x = mix(leap.x, end.x, progress);
  const y = mix(leap.y, end.y, progress);
  return {
    x:
      mix(x, LAUNCH.x, envelope ** 2) +
      Math.sin(t * tau) * (small ? 100 : 64) * envelope,
    y: mix(y, enter ? 238 : 310, envelope ** 2),
    radius: size / (1 - z),
    depth: 0.21 + z * 0.91,
    roll: -0.25 * Math.sin(t * tau + 0.8) * envelope,
    yaw:
      -0.63 * Math.sin(t * tau) * envelope -
      (enter ? 0.84 : -1.1) * (1 - progress) ** 4,
    pitch: 0.13 - 0.22 * envelope,
    t,
    envelope,
  };
}

type Portrait = ReturnType<typeof projectLeap>;

// Project a looping strip around the hero. The near side tucks under the
// chin, the far side disappears behind the orange and reappears on the left.
function peel(items: Sprite[], p: Portrait) {
  const pieces = 84;
  const turn = p.t * tau * 0.94 - 1.65;
  const tilt = -0.3 + p.roll * 0.6;
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const spread = p.radius * Math.min(1, p.envelope * 2.2);
  function vertex(u: number) {
    const angle = turn + u * tau * 1.17;
    const z = Math.sin(angle);
    const projection = spread / (1 - 0.17 * z);
    const x = Math.cos(angle) * projection * (1.37 + u * 0.17);
    const y = (z * 0.57 + 0.13 + (u - 0.47) * 0.47) * projection;
    return { x: p.x + c * x - s * y, y: p.y + s * x + c * y, z, angle };
  }
  let a = vertex(0);
  for (let i = 1; i <= pieces; i++) {
    const u = i / pieces;
    const b = vertex(u);
    const front = b.z > 0;
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const twist = Math.sin((u - p.t * 0.26) * tau * 1.45);
    const thickness =
      spread *
      (0.06 + Math.abs(twist) * 0.105) *
      Math.min(1, (1 - u) * 12 + 0.08, u * 10);
    const angle = Math.atan2(dy, dx);
    items.push({
      image: twist > 0 ? 'rind' : 'pith',
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      w: Math.hypot(dx, dy) * 1.22 + 1,
      h: thickness,
      rotation: angle + (dx < 0 ? Math.PI : 0),
      front,
    });
    if (i === pieces || i === 26 || i === 53) {
      items.push({
        image: 'spark',
        x: b.x,
        y: b.y,
        w: spread * 0.34,
        h: spread * 0.34,
        rotation: b.angle,
        front,
      });
    }
    a = b;
  }
}

function spray(items: Sprite[], p: Portrait) {
  for (let i = 0; i < 27; i++) {
    const a = i * 2.4;
    const f = clamp((p.t - (i % 6) * 0.028) * 1.3);
    if (f <= 0 || f >= 1) continue;
    const depth = ((i * 31) % 23) / 28;
    const scale = 1 / (1 - depth * f);
    const orbit = 44 + (102 + 23 * (i % 7)) * f * 2.3 * scale;
    const image = (['scrap', 'drop', 'leaf', 'spark', 'drop'] as const)[i % 5];
    const d =
      (image === 'drop' ? 8 : 32) * scale * Math.sin(f * Math.PI) ** 0.48;
    const x = p.x + Math.cos(a + f * 0.62) * orbit;
    const y = p.y + Math.sin(a + f * 0.62) * orbit * 0.72 + (f - 0.5) * 76;
    const spin = a + f * (4 + (i % 4));
    const w =
      image === 'scrap' || image === 'leaf'
        ? d * (0.1 + Math.abs(Math.cos(spin)))
        : d;
    items.push({
      image,
      x,
      y,
      w,
      h: d,
      rotation: spin,
      front: i % 3 === 0 && orbit > p.radius * 1.45,
    });
  }
}

export function portrait(items: Sprite[], leap: Leap, boatX: number) {
  const p = projectLeap(leap, boatX);
  const r = p.radius;
  const lift = p.envelope;
  items.push({
    image: 'shadow',
    x: p.x + lift * 47,
    y: p.y + 10 + lift * 72,
    w: r * 3.7,
    h: r * 3.4,
    alpha: 0.92,
  });
  items.push({
    image: 'glow',
    x: p.x,
    y: p.y,
    w: r * 3.6,
    h: r * 3.6,
    alpha: 0.7,
  });
  if (leap.kind !== 'catch' && p.t > 0.035 && p.t < 0.964) {
    peel(items, p);
    spray(items, p);
  }
  const blink = clamp(1 - Math.abs(p.t - 0.64) * 21);
  items.push(fruit('player', p, r, p.depth, p.yaw, p.pitch, p.roll, blink));
}
