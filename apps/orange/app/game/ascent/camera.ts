import type { View } from '../renderer';
import { FALL_TIME, goal, platforms, RUN, type World } from './world.ts';

export function clamp(n: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, n));
}

export function smooth(n: number) {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
}

export function mix(from: number, to: number, t: number) {
  return from + (to - from) * t;
}

export const RETURN_TIME = 3.2;
export const BREACH_TIME = 1.05;

export type Frame = {
  view: View;
  time: number;
  dt: number;
  breach: number;
  home: number;
  calm: boolean;
};

// Interpolate the route itself. Averaging a small window around the player
// rounds off the corners at ledges, even on the way back down the tree.
const route = platforms.map((p) => ({ x: p.x + p.w / 2, y: p.y }));
function grade(x: number) {
  if (x <= route[0].x) return route[0].y;
  for (let i = 1; i < route.length; i++) {
    const b = route[i];
    if (x > b.x) continue;
    const a = route[i - 1];
    return mix(a.y, b.y, (x - a.x) / (b.x - a.x));
  }
  return goal.y;
}

function horizon(x: number) {
  return (
    (grade(x - 160) +
      2 * grade(x - 80) +
      3 * grade(x) +
      2 * grade(x + 80) +
      grade(x + 160)) /
    9
  );
}

// Analytic critically damped spring. Velocity survives target changes, so
// neither a turnaround nor a new landing can reverse the view in one frame.
function axis(position: number) {
  let velocity = 0;
  return (target: number, rate: number, dt: number, reach = Infinity) => {
    if (!dt) return position;
    // A sudden change of support (e.g. breaking the surface) can move the
    // desired framing by several ledge heights. Limit the spring load.
    if (Number.isFinite(reach))
      target = clamp(target, position - reach, position + reach);
    const gap = position - target;
    const slope = velocity + rate * gap;
    const decay = Math.exp(-rate * dt);
    velocity = (velocity - slope * rate * dt) * decay;
    position = target + (gap + slope * dt) * decay;
    return position;
  };
}

export function createCamera(start: World) {
  let anchor = start.x;
  let recovering = false;
  let previousX = start.x;
  let backtrack = 0;
  let lookBack = axis(0);
  let perch = Infinity;
  let sealed = false;
  let reveal = 0;
  let pan = axis(anchor);
  let carry = axis(0);
  let lift = axis(clamp(horizon(anchor + 32), start.y - 48, start.y + 48));
  return function follow(
    w: World,
    dt: number,
    aspect: number,
    home: number,
    calm = false,
  ): View {
    const portrait = 1 - smooth((aspect - 0.75) / 0.55);
    const minWidth = 654;
    // Keep enough room for a touch target on the far side of a wide gap.
    const baseW = Math.max(minWidth, 694 * aspect);
    const finish = smooth((home - 0.03) / 0.76);
    const width = mix(baseW, Math.max(minWidth, 924 * aspect), finish);
    const height = width / aspect;
    const room = clamp((baseW - minWidth) * 0.11 + 24, 24, 106);
    // A failed ascent can be several screens above its bank. Close the
    // aperture before resetting the springs instead of sweeping backwards
    // across the entire shaft in a fraction of a second.
    const bank = route[w.checkpoint];
    if (
      w.fall &&
      (sealed ||
        Math.max(Math.abs(w.x - bank.x), Math.abs(w.y - bank.y)) >
          minWidth * 0.75)
    ) {
      sealed = true;
      dt = 0;
    } else if (sealed) {
      sealed = false;
      reveal = 1;
      backtrack = 0;
      lookBack = axis(0);
      perch = Infinity;
      anchor = previousX = w.x;
      recovering = false;
      pan = axis(anchor);
      carry = axis(0);
      lift = axis(clamp(horizon(anchor + 32), w.y - 48, w.y + 48));
    } else if (reveal > 0) reveal = clamp(reveal - dt / 0.25);
    // A sustained run sweeps the stalk and then the heavier fruit back.
    // Spend some of the dead zone in that direction, leaving room to see
    // the next ledge. Widen it again when braking without pulling the
    // camera back over ground the player has just covered.
    const span = clamp(baseW * 0.15, 126, 189);
    const stride = smooth((Math.abs(w.vx) / RUN - 0.65) / 0.35);
    const sweep = smooth((-Math.sign(w.vx) * w.body.sway.value) / 0.3);
    const drive = calm || w.grip || w.fall ? 0 : stride * (0.32 + 0.68 * sweep);
    const slack = room * (1 - 0.72 * carry(drive, 14, dt));
    if (w.fall && !sealed) {
      // Ease back while the lost grain dissolves. By the time it reappears
      // the ledge is in view, also on narrow phones.
      anchor = w.checkpoint ? route[w.checkpoint].x : 0;
      backtrack = 0;
      recovering = true;
    } else if (!w.grip && !sealed) {
      // Only sustained travel can open up the return route on the left.
      anchor = clamp(anchor, w.x - slack, w.x + slack);
      backtrack = clamp(backtrack + previousX - w.x, 0, span);
    }
    previousX = w.fall ? anchor : w.x;
    const reverse = lookBack(smooth((backtrack - 25) / (span - 50)), 9.4, dt);
    const ahead = 0.116 * baseW;
    const end = goal.x - ahead;
    const targetX = Math.min(
      anchor - reverse * (ahead + room + clamp((960 - baseW) * 0.28, 0, 97)),
      end,
    );
    const x = pan(
      targetX,
      recovering ? 6.5 : 13,
      dt,
      recovering ? Infinity : 112,
    );
    if (!w.fall && Math.abs(targetX - x) < 23) recovering = false;
    const centerX = mix(x + ahead, goal.x, finish);
    const horizonY = horizon(anchor + 32);
    const normalHeight = baseW / aspect;
    const base = mix(0.632, 0.564, portrait);
    // Look a fraction of a second up a fast arc. Only the top edge of the
    // tracking window moves, so a normal hop never bobs the horizon.
    const rise =
      calm || w.swim || w.wall >= 0 ? 0 : clamp(-w.vy - 125, 0, 850) * 0.135;
    const upper =
      w.y - rise + normalHeight * (base - (w.wall >= 0 ? 0.42 : 0.29));
    const groundedOrSwimming = w.swim || w.wall >= 0 || w.ground >= 0;
    // A miss must not drag the view down into an empty abyss.
    const bottom = groundedOrSwimming
      ? w.y
      : Math.min(
          w.y,
          Math.max(grade(w.x) + 58, platforms[w.checkpoint].y + 112),
        );
    const lower = bottom - normalHeight * (0.76 - base);
    const downhill = Math.max(
      horizonY,
      Math.max(grade(w.x - 312), grade(w.x - 465)) -
        normalHeight * (0.745 - base),
    );
    const anchorY = w.swim
      ? mix(w.y, -535, 0.23) + 43
      : w.wall >= 0
        ? w.y - 29
        : mix(horizonY, downhill, reverse);
    // On a wall kick the ground horizon can be well below the grip. Keep
    // that height until the upward arc catches up, then follow the descent.
    if (w.wall >= 0) perch = anchorY;
    else if (w.fall || w.ground >= 0 || w.swim) perch = Infinity;
    else if (!w.wallGrace && w.vy >= 0) perch += (w.vy + 132) * dt;
    const target = w.fall
      ? route[w.checkpoint].y
      : clamp(Math.min(anchorY, perch), lower, upper);
    const y = lift(
      target,
      recovering ? 7 : 12.5,
      dt,
      recovering ? Infinity : 122,
    );
    const centerY = mix(y - (base - 0.5) * normalHeight, goal.y - 276, finish);
    const shutter = sealed
      ? smooth((FALL_TIME - w.fall) / 0.21)
      : smooth(reveal);
    return {
      x: width / 2 - centerX,
      y: height / 2 - centerY,
      width,
      height,
      shutter,
    };
  };
}
