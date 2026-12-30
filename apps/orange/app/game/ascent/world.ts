import { aimTick, fight, regain, targetDrop } from './abilities.ts';
import {
  createBody,
  impulse,
  stepBody,
  sweepSpeed,
  wrapSide,
} from './elastic.ts';
import { drops, goal, grounds, type Point } from './path.ts';
import {
  event,
  type Grip,
  HZ,
  type Input,
  type Pull,
  RUN,
  respawn,
  type World,
  type WorldEvent,
} from './state.ts';
import { constrain, discover, tideStep, vertical } from './traversal.ts';

export { catchTarget, targetDrop } from './abilities.ts';
export * from './path.ts';
export * from './state.ts';

const AIR_JUMP = 566;
const DT = 1 / HZ;

function jump(w: World, events: WorldEvent[]) {
  const wallKick = w.wall >= 0 || w.wallGrace > 0;
  const power = wallKick ? w.wallPower : 0;
  if (wallKick) {
    w.wall = -1;
    w.wallGrace = w.wallPower = 0;
    w.kick = 15 + Math.round(18 * power);
    w.vx = -324 - 52 * power;
    w.vy = -605 - 309 * power;
    w.face = -1;
    regain(w);
    impulse(w.body, -w.vy, w.r);
    events.push(event(w, 'kick', w.checkpoint, { x: w.x + w.r, y: w.y - 64 }));
  } else if (w.ground >= 0 || w.coyote) {
    impulse(w.body, 588 + w.vy, w.r);
    w.vy = -588;
    w.ground = -1;
    w.coyote = 0;
    events.push(event(w, 'jump'));
  } else {
    const drop = targetDrop(w);
    if (drop) {
      w.dash = drop.id;
      w.recoil = 0;
      events.push(event(w, 'dash', drop.id));
    } else if (w.airJump && (!w.boosted || w.vy >= -AIR_JUMP)) {
      impulse(w.body, Math.max(0, AIR_JUMP + w.vy), w.r);
      w.vy = -AIR_JUMP;
      w.airJump = false;
      events.push(event(w, 'double'));
    } else {
      w.buffer--;
      return;
    }
  }
  w.boosted = w.slung = power > 0.25;
  w.dive = false;
  w.buffer = 0;
}

// The root holds the thin end of the sac. Dragging pulls the fruit back
// from this fixed point, but cannot pull it over the ledge. Holding still
// stores the same energy for a vertical leap, even on a narrow phone.
function tether(w: World, input: Pull, events: WorldEvent[]) {
  const root = grounds[w.ground];
  const grip = w.grip ?? { origin: w.x, power: 0, aim: 0 };
  const aim = Number.isFinite(input.aim)
    ? Math.max(-1, Math.min(1, input.aim))
    : 0;
  const power = Number.isFinite(input.power) ? Math.min(1, input.power) : 0;
  grip.aim += Math.max(-9 / HZ, Math.min(9 / HZ, aim - grip.aim));
  const ready = grip.power === 1;
  grip.power = Math.min(
    1,
    Math.max(grip.power + 2 / HZ, Math.min(power, grip.power + 8 / HZ)),
  );
  if (!ready && grip.power === 1)
    events.push(event(w, 'charged', root.id, { x: grip.origin, y: w.y }));
  const desired = grip.origin - grip.aim * grip.power * 46;
  const left = Math.min(grip.origin, root.x + (root.id === 0 ? w.r : 12));
  const right = Math.max(grip.origin, Math.min(goal.x, root.x + root.w - 12));
  const previous = w.vx;
  w.grip = grip;
  w.x = Math.max(left, Math.min(right, desired));
  w.vx = 0;
  w.buffer = 0;
  const tension = grip.power * wrapSide(grip.origin - w.x);
  stepBody(
    w.body,
    DT,
    -previous,
    0,
    true,
    w.r,
    grip.power,
    -sweepSpeed * tension,
  );
}

function launch(w: World, grip: Grip, events: WorldEvent[]) {
  w.grip = null;
  w.release = false;
  w.buffer = 0;
  w.slung = true;
  w.ground = -1;
  w.coyote = 0;
  w.vy = -(588 + 270 * grip.power);
  w.vx = grip.aim * (210 + 162 * grip.power);
  if (w.vx) w.face = w.vx > 0 ? 1 : -1;
  impulse(w.body, -w.vy, w.r);
  events.push(event(w, 'sling', w.checkpoint, { x: grip.origin, y: w.y }));
}

function stream(w: World, events: WorldEvent[]) {
  const drop = drops[w.dash];
  const dx = drop.x - w.x;
  const dy = drop.y + w.r - w.y;
  const distance = Math.hypot(dx, dy);
  const speed = 1150;
  if (distance > speed / HZ) {
    w.vx = (speed * dx) / distance;
    w.vy = (speed * dy) / distance;
    w.x += w.vx / HZ;
    w.y += w.vy / HZ;
    return;
  }
  w.x = drop.x;
  w.y = drop.y + w.r;
  impulse(w.body, drop.surge ? 957 : 634, w.r);
  w.vx = RUN * w.face;
  w.vy = drop.surge ? -957 : -634;
  w.dash = -1;
  w.spent.push(drop.id);
  regain(w);
  w.boosted = true;
  events.push(event(w, 'burst', drop.id, drop));
}

function run(w: World, axis: number) {
  if (w.kick) w.kick--;
  else if (w.recoil) w.recoil--;
  else if (!w.rush) {
    const floor = w.ground >= 0;
    const change = (w.swim ? 1360 : floor ? (axis ? 2750 : 3560) : 2100) * DT;
    const coast = w.slung && (!axis || Math.sign(axis) * w.vx >= RUN);
    if (!coast)
      w.vx += Math.max(
        -change,
        Math.min(change, axis * (w.swim ? 242 : RUN) - w.vx),
      );
    else if (w.boosted && Math.abs(w.vx) > 360)
      w.vx -= Math.sign(w.vx) * 550 * DT;
  }
  w.x += w.vx * DT;
}

function tick(
  w: World,
  input: Input,
  move: number,
  events: WorldEvent[],
  preview = false,
) {
  if (w.fall) {
    w.time += DT;
    w.fall -= DT;
    if (w.fall < 1e-9) events.push(...respawn(w));
    return;
  }
  if (w.recovery) {
    if (!move || w.buffer) w.recovery = 0;
    else {
      w.recovery--;
      return;
    }
  }
  w.steering = move !== 0;
  if (w.dash < 0 && move && !w.rush && !w.kick && !w.focus)
    w.face = move > 0 ? 1 : -1;
  const vx = w.vx;
  const reflect = preview ? undefined : aimTick(w, input, events);
  if (reflect === 'frozen') return;
  w.time += DT;
  w.rippleAge += DT;
  w.immune = Math.max(0, w.immune - DT);
  if (!preview) fight(w, input, events, reflect);
  if (w.fall) return;
  if (w.downTap && w.ground < 0 && !w.swim && w.dash < 0 && !w.grip) {
    w.vy = 930;
    w.vx *= 0.3;
    w.slung = w.glide = w.boosted = false;
    w.dive = true;
    w.rush = w.buffer = w.kick = w.recoil = 0;
    w.wall = -1;
    impulse(w.body, 382, w.r);
  }
  w.downTap = false;
  if (w.grip && w.release) launch(w, w.grip, events);
  else if (
    input.pull &&
    !input.pull.release &&
    w.ground >= 0 &&
    !w.buffer &&
    !w.rush
  ) {
    tether(w, input.pull, events);
    tideStep(w, events);
    return;
  } else {
    w.grip = null;
    w.release = false;
  }
  if (w.buffer && w.dash < 0 && !w.swim && !w.rush) jump(w, events);
  if (w.dash >= 0) {
    stream(w, events);
    constrain(w, move, events);
  } else {
    run(w, move);
    constrain(w, move, events);
    vertical(w, events);
  }
  // A short grace period lets a thumb switch directions before jumping.
  if (w.wallGrace && (w.wall < 0 || w.held)) {
    w.wallGrace--;
    if (
      w.ground >= 0 ||
      w.swim ||
      w.rush ||
      w.dive ||
      w.recoil ||
      w.dash >= 0 ||
      w.held ||
      !w.wallGrace
    )
      w.wallPower = w.wallGrace = 0;
  }
  if (w.rush && !--w.rush) w.vx = w.face * RUN;
  if (!w.rush && w.ground >= 0) w.airDash = true;
  if (!w.fall) tideStep(w, events);
  if (!preview && !w.fall) discover(w, events);
  // Prediction needs collision and velocity only.
  if (preview) return;
  stepBody(
    w.body,
    DT,
    w.vx - vx,
    w.vy,
    w.ground >= 0,
    w.r,
    w.wall >= 0 ? -0.41 * w.wallPower : 0,
    w.wall >= 0 ? -sweepSpeed * (0.61 + 0.19 * w.wallPower) : w.vx,
    w.swim,
  );
}

export function advance(w: World, input: Input, dtSeconds: number) {
  const events: WorldEvent[] = [];
  if (w.won || dtSeconds < 0 || !Number.isFinite(dtSeconds * HZ)) return events;
  // Aiming and directional navigation share the same keys. Aiming must
  // never leave a buffered stomp or double jump on release.
  const aiming = !!w.focus;
  if (!aiming && (input.pressed || (input.jump && !w.held))) w.buffer = 16;
  if (w.grip && input.pull?.release) w.release = true;
  if (!aiming && (input.downPressed || (input.down && !w.downHeld)))
    w.downTap = true;
  if (input.actionPressed || (input.action && !w.actionHeld))
    w.actionTap = true;
  if (input.firePressed || (input.fire && !w.fireHeld)) w.fireTap = true;
  w.actionHeld = !!input.action;
  w.fireHeld = !!input.fire;
  w.downHeld = !!input.down;
  w.held = input.jump;
  const move = Number.isFinite(input.move)
    ? Math.max(-1, Math.min(1, input.move))
    : 0;
  w.fraction += dtSeconds * HZ;
  const ticks = Math.floor(w.fraction + 1e-9);
  w.fraction -= ticks;
  if (Math.abs(w.fraction) < 1e-9) w.fraction = 0;
  for (let i = 0; i < ticks && !w.won; i++) {
    w.previousX = w.x;
    w.previousY = w.y;
    tick(w, input, move, events);
  }
  return events;
}

export function predictSling(w: World): Point[] {
  if (!w.grip) return [];
  // No combat, interaction, audio or saves during prediction. Copy every
  // array touched by movement, including checkpoint discovery on landing.
  const ghost: World = {
    ...w,
    body: createBody(),
    spent: w.spent.slice(),
    visited: w.visited.slice(),
    grip: { ...w.grip },
    release: true,
    held: false,
    downTap: false,
    buffer: 0,
  };
  const path = [{ x: ghost.x, y: ghost.y }];
  const events: WorldEvent[] = [];
  for (let i = 0; i < 2 * HZ; i++) {
    ghost.previousX = ghost.x;
    tick(ghost, { move: 0, jump: false }, 0, events, true);
    path.push({ x: ghost.x, y: ghost.y });
    if (ghost.ground >= 0 || ghost.fall || ghost.swim) break;
  }
  return path;
}

// One fixed tick of display latency keeps the 120 Hz simulation continuous
// at 60, 90 and 144 Hz. Only the view is interpolated, never input or saves.
export function onScreen(w: World): World {
  if (w.won || (w.previousX === w.x && w.previousY === w.y)) return w;
  return {
    ...w,
    x: w.previousX + (w.x - w.previousX) * w.fraction,
    y: w.previousY + (w.y - w.previousY) * w.fraction,
  };
}
