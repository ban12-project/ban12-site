import { impulse } from './elastic.ts';
import {
  type Fighter,
  nearestSeed,
  pulseEncounter,
  returnAim,
  stepEncounter,
} from './encounter.ts';
import { bell, drops, type Point } from './path.ts';
import {
  event,
  type Focus,
  HZ,
  type Input,
  lose,
  type World,
  type WorldEvent,
} from './state.ts';

export const FOCUS_TIME = 2.35;
export const DRAW_TIME = 0.54;
export const DROP_RANGE = 212;
const ORB_GRAVITY = 684;
const DT = 1 / HZ;

const center = (w: World) => ({ x: w.x, y: w.y - w.r });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function unit(x: number, y: number) {
  const len = Math.hypot(x, y);
  return len > 0.01 && Number.isFinite(len)
    ? { dx: x / len, dy: y / len }
    : { dx: 0, dy: -1 };
}

// The jump shortcut favours the direction of travel, leaving a vertical
// double jump available under a secret. A deliberate catch can reach back.
export function targetDrop(w: World, manual = false) {
  if (
    (!manual && (w.ground >= 0 || w.coyote)) ||
    w.dash >= 0 ||
    w.fall ||
    w.won ||
    w.swim
  )
    return null;
  let best = null;
  let range = DROP_RANGE;
  for (const drop of drops) {
    const dx = drop.x - w.x,
      dy = drop.y - w.y + w.r;
    if (
      !manual &&
      ((!w.steering && Math.abs(dx) > 75) || dx * w.face < -38 || dy > 110)
    )
      continue;
    const d = Math.hypot(dx, dy);
    if (d > range || w.spent.includes(drop.id)) continue;
    range = d;
    best = drop;
  }
  return best;
}

export function catchTarget(w: World): Focus | null {
  if (w.dash >= 0 || w.fall || w.won || w.grip || w.rush) return null;
  const p = center(w);
  const shot = nearestSeed(w.combat, p);
  if (shot) {
    const aim = returnAim(w.combat, shot);
    return {
      kind: 'seed',
      x: shot.x,
      y: shot.y,
      id: shot.id,
      dx: -aim.x,
      dy: -aim.y,
      age: 0,
    };
  }
  const { orb } = w;
  if (orb && distance(p, orb) <= 260)
    return {
      kind: 'orb',
      x: orb.x,
      y: orb.y,
      id: -1,
      ...unit(0.42 * w.face, -1),
      age: 0,
    };
  const drop = targetDrop(w, true);
  if (drop)
    return {
      kind: 'drop',
      x: drop.x,
      y: drop.y,
      id: drop.id,
      ...unit(0.48 * w.face, -1),
      age: 0,
    };
  if (w.ground < 0 && !w.swim) {
    const foe = w.combat.foes.find(
      (f) =>
        !f.bud && f.hp && distance(p, f) <= 142 && !w.spent.includes(-1 - f.id),
    );
    if (foe)
      return {
        kind: 'moth',
        x: foe.x,
        y: foe.y,
        id: foe.id,
        ...unit(0.5 * w.face, -1),
        age: 0,
      };
  }
  return null;
}

export function regain(w: World) {
  w.airDash = w.airJump = true;
  w.dive = false;
}

export function hurt(w: World, events: WorldEvent[], dx: number) {
  if (w.immune > 0 || w.fall || w.rush || w.dash >= 0) return;
  w.health--;
  w.immune = 1.35;
  w.recoil = 14;
  w.grip = w.focus = null;
  w.release = w.dive = w.slung = w.boosted = false;
  w.ground = w.wall = -1;
  w.vx = (Math.sign(dx) || -w.face) * 166;
  w.vy = w.swim ? -108 : -298;
  impulse(w.body, -506, w.r);
  events.push(event(w, 'hit'));
  if (!w.health) lose(w, events);
}

function borrow(w: World, f: Focus, events: WorldEvent[]) {
  w.ground = w.wall = -1;
  w.kick = w.buffer = w.coyote = 0;
  regain(w);
  w.immune = Math.max(w.immune, 0.28);
  if (f.kind === 'seed') return;
  if (f.kind === 'orb') w.orb = null;
  else if (f.kind === 'moth') {
    w.spent.push(-1 - f.id);
    events.push(...pulseEncounter(w.combat, f, 54, 1));
  } else w.spent.push(f.id);
  const speed = f.kind === 'drop' && drops[f.id].surge ? 1020 : 782;
  // The fibre stretches to the anchor. Keep the launch at the player's
  // centre so a catch at the other side of a wall cannot teleport through it.
  w.vx = f.dx * speed;
  w.vy = f.dy * speed;
  if (Math.abs(f.dx) > 0.15) w.face = f.dx > 0 ? 1 : -1;
  w.slung = w.boosted = true;
  w.recoil = 10;
  impulse(w.body, speed, w.r);
  events.push(event(w, 'burst', f.id, f));
}

function rush(w: World, events: WorldEvent[]) {
  if (!w.airDash || w.swim || w.rush || w.grip || w.dash >= 0) return;
  w.airDash = false;
  w.rush = 17;
  w.vx = w.face * 906;
  w.vy = 0;
  w.boosted = w.slung = w.dive = false;
  w.recoil = w.kick = w.buffer = 0;
  w.wall = -1;
  events.push(event(w, 'rush'));
}

export function aimTick(w: World, input: Input, events: WorldEvent[]) {
  if (w.actionTap) {
    w.actionTap = false;
    w.focus = catchTarget(w);
    if (w.focus) events.push(event(w, 'focus', w.focus.id, w.focus));
    else rush(w, events);
  }
  const f = w.focus;
  if (!f) return;
  f.age += DT;
  const aim = input.aim;
  if (aim && Math.hypot(aim.x, aim.y) > 0.08)
    Object.assign(f, unit(aim.x, aim.y));
  if (input.action && f.age < FOCUS_TIME) return 'frozen';
  w.focus = null;
  borrow(w, f, events);
  if (f.kind === 'seed') return { id: f.id, x: -f.dx, y: -f.dy };
}

// A thrown light is a short-lived ballistic anchor. Feed its equation to the
// guide as well so the preview and the simulated arc agree at every tick.
export function cast(w: World, t: number) {
  const vx = w.face * 205,
    vy = -492;
  return {
    x: w.x + vx * t,
    y: w.y - w.r - 10 + vy * t + (ORB_GRAVITY * t * t) / 2,
    vx,
    vy: vy + ORB_GRAVITY * t,
  };
}

export function ringBell(w: World, events: WorldEvent[]) {
  if (w.bell) return;
  w.bell = true;
  events.push(event(w, 'bell', 0, bell));
}

function lightStep(w: World, input: Input, events: WorldEvent[]) {
  if (input.fire) {
    const prev = w.charge;
    w.charge = Math.min(DRAW_TIME, w.charge + DT);
    if (prev < DRAW_TIME && w.charge === DRAW_TIME && !w.thrown)
      events.push(event(w, 'draw'));
  } else {
    if (w.charge >= DRAW_TIME && !w.thrown) {
      w.thrown = true;
      w.orb = { ...cast(w, 0), life: 1.65 };
      events.push(
        event(w, 'throw'),
        event(w, 'pulse'),
        ...pulseEncounter(w.combat, center(w), 162, 2),
      );
    }
    w.charge = 0;
  }
  const orb = w.orb;
  if (!orb) return;
  orb.x += orb.vx * DT;
  orb.y += (orb.vy + (ORB_GRAVITY * DT) / 2) * DT;
  orb.vy += ORB_GRAVITY * DT;
  orb.life -= DT;
  if (distance(orb, bell) < 43) ringBell(w, events);
  if (orb.life <= 0) {
    w.orb = null;
    if (w.ground >= 0) w.thrown = false;
  }
}

export function fight(
  w: World,
  input: Input,
  events: WorldEvent[],
  reflect?: Fighter['reflect'],
) {
  lightStep(w, input, events);
  const impacts = stepEncounter(w.combat, {
    ...center(w),
    r: w.r,
    vy: w.vy,
    face: w.face,
    immune: w.immune > 0,
    dashing: !!w.rush || w.dash >= 0,
    fire: w.fireTap || input.fire,
    reflect,
  });
  w.fireTap = false;
  for (const e of impacts) {
    if (e.kind === 'hit') {
      hurt(w, events, e.dx);
      continue;
    }
    events.push(e);
    if (e.kind === 'reflect') {
      // A deflection is a small opposite impulse that can also interrupt
      // a plunge. It refreshes both aerial moves without losing the ledge.
      w.vx = -e.dx * 237;
      w.vy = -e.dy * 476;
      w.slung = false;
      w.boosted = true;
      w.recoil = 8;
      impulse(w.body, 327, w.r);
    } else if (e.kind === 'stomp') {
      regain(w);
      w.boosted = true;
      w.ground = -1;
      w.vy = -583;
      impulse(w.body, 559, w.r);
    }
  }
}
