import type { Sprite } from '../renderer';
import { sacPoint, vesicle, vesicleProfile } from '../vesicle.ts';
import { clamp, type Frame, smooth } from './camera.ts';
import { wrapSide } from './elastic.ts';
import { light } from './landscape.ts';
import {
  type Grip,
  gateOpen,
  gates,
  grounds,
  type Point,
  predictSling,
  type World,
} from './world.ts';

const crown = vesicle(0.5, 0);
const neck: typeof crown = [vesicleProfile(-0.98).center, -0.98, 0];

// Follow the actual pale tip of the membrane through flex, rotation and
// perspective. Hair and tether meet at the same moving GPU vertex.
export function stalk(player: Sprite, point = crown) {
  const { x, y, fruit, rotation = 0 } = player;
  const r = player.w / 2.56;
  if (!fruit?.strain || !fruit.vesicle) return { x, y: y - r };
  const { yaw, pitch, strain } = fruit;
  const [a, b, c] = sacPoint(point, strain.bend, strain.curl);
  const side = a * Math.cos(yaw) + c * Math.sin(yaw);
  const back = c * Math.cos(yaw) - a * Math.sin(yaw);
  const high = b * Math.cos(pitch) - back * Math.sin(pitch);
  const left = side * Math.cos(rotation) + high * Math.sin(rotation);
  const up = high * Math.cos(rotation) - side * Math.sin(rotation);
  const width = 1 / Math.sqrt(strain.height + strain.flatten * up);
  const depth = width * (b * Math.sin(pitch) + back * Math.cos(pitch));
  const scale = (r * Math.sqrt(35)) / (6 - depth);
  return {
    x: x + scale * (width * left + strain.shear * up),
    y: y - scale * (strain.height * up + 0.5 * strain.flatten * (up * up - 1)),
  };
}

// A flexible stalk, a little slack at first, stretches tight against the
// bark. On launch it peels away from the anchor and coils back into the sac.
export function fibre(
  items: Sprite[],
  player: Sprite,
  anchor: Point,
  tension: number,
  recoil = 0,
) {
  const amount = 1 - smooth(recoil);
  if (amount <= 0) return;
  const tip = stalk(player);
  const root = stalk(player, neck);
  const vx = tip.x - root.x;
  const vy = tip.y - root.y;
  const side = wrapSide(anchor.x - player.x);
  const low = smooth((anchor.y - tip.y - 4) / 28);
  const radius = player.w / 2.56;
  // A cubic leaves along the moving tip's actual projected tangent. Its
  // second handle clears the shoulder for anchors below the sac.
  const handle =
    Math.min(
      Math.hypot(anchor.x - tip.x, anchor.y - tip.y) * 0.43,
      radius * (0.35 + 0.52 * low),
    ) / Math.max(0.01, Math.hypot(vx, vy));
  const ax = vx * handle;
  const ay = vy * handle;
  const ex = anchor.x - tip.x;
  const ey = anchor.y - tip.y + 1;
  const bow = 3 + 9 * (1 - tension) + 7 * Math.sin(recoil * Math.PI);
  const bx = ex * 0.7 + side * radius * low * (0.9 + 0.37 * (1 - tension));
  const by = ey * 0.68 + bow;
  let prev = tip;
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    const a = 3 * t * (1 - t) ** 2;
    const b = 3 * t * t * (1 - t);
    const c = t * t * t;
    const x = tip.x + amount * (a * ax + b * bx + c * ex);
    const y = tip.y + amount * (a * ay + b * by + c * ey);
    const dx = x - prev.x;
    const dy = y - prev.y;
    const width = (5 + (1 - t) ** 3 * 3 - tension * 1.5) * amount;
    items.push({
      image: 'thread',
      x: (prev.x + x) / 2,
      y: (prev.y + y) / 2,
      w: Math.hypot(dx, dy) + 1.15 * amount,
      h: width,
      rotation: Math.atan2(dy, dx),
    });
    prev = { x, y };
  }
  const d = 12 + 8 * tension;
  light(items, anchor.x, anchor.y + 1, 49, amount);
  items.push({
    image: 'spark',
    x: anchor.x,
    y: anchor.y,
    w: d,
    h: d,
    alpha: amount,
  });
}

// A stationary charged sling may be held for several seconds. Replaying
// two seconds of 120 Hz physics every frame would give the same arc. Keep
// only the last solution for this grab. A moving tide makes it time-dependent.
const arcs = new WeakMap<
  Grip,
  {
    aim: number;
    x: number;
    y: number;
    gate: number;
    points: Point[];
  }
>();

export function trajectory(w: World) {
  const grip = w.grip;
  if (!grip || grip.power < 1 || w.tide !== null) return predictSling(w);
  const gate = gates.findIndex((g) => !gateOpen(w, g));
  const cached = arcs.get(grip);
  if (
    cached &&
    cached.aim === grip.aim &&
    cached.x === w.x &&
    cached.y === w.y &&
    cached.gate === gate
  )
    return cached.points;
  const points = predictSling(w);
  arcs.set(grip, { aim: grip.aim, x: w.x, y: w.y, gate, points });
  return points;
}

export function aim(items: Sprite[], w: World, player: Sprite, f: Frame) {
  if (!w.grip) return;
  const { origin, power } = w.grip;
  fibre(items, player, { x: origin, y: w.y }, power);
  const path = trajectory(w);
  const end = path[path.length - 1];
  const safe = grounds.some(
    (p) => end.y === p.y && end.x > p.x - w.r && end.x < p.x + p.w + w.r,
  );
  const vertical = Math.abs(w.grip.aim) < 0.13;
  const mobile = clamp((920 - f.view.width) / 266);
  const size = 24 + 10 * mobile;
  const floor = w.r * 1.24;
  const spacing = 16 + 4 * mobile;
  let distance = 0;
  let next = spacing * 1.7;
  let count = 0;
  // Space the leaves by distance rather than time. Otherwise the whole
  // trail bunches together where vertical velocity vanishes.
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    const dx = b.x - a.x,
      dy = b.y - a.y;
    if (vertical && dy >= 0) break;
    distance += Math.hypot(dx, dy);
    if (distance < next) continue;
    const x = b.x,
      y = b.y - floor;
    const leaf = count++ % 4 === 1;
    next += spacing * (leaf ? 1.35 : 1);
    const fade = safe ? 1 : 1 - smooth((i / path.length - 0.54) / 0.43);
    if (leaf) {
      const d = size * (1 + 0.053 * Math.sin(f.time * 4 - count));
      light(items, x, y, 1.5 * d, 0.62 * fade);
      items.push({
        image: 'guide',
        x,
        y,
        w: d,
        h: d,
        rotation: Math.atan2(dy, dx),
        alpha: fade,
      });
    } else {
      const d =
        3.8 + (mobile * 2 + 1.8) * (0.5 + Math.sin(count - f.time * 7) * 0.5);
      light(items, x, y, 3 * d, 0.8 * fade);
      items.push({ image: 'ivory', x, y, w: d, h: d, alpha: fade * 0.96 });
    }
  }
  if (safe && !vertical) {
    const d = 61 + 12 * mobile;
    light(items, end.x, end.y, d * 1.35, 0.82);
    items.push({ image: 'ring', x: end.x, y: end.y, w: d, h: d * 0.26 });
    items.push({ image: 'spark', x: end.x, y: end.y - 3, w: 20, h: 20 });
  }
  return safe;
}
