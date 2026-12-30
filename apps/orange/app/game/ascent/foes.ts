import type { Sprite, SpriteName } from '../renderer';
import type { Frame } from './camera.ts';
import type { Encounter, Foe, Shot } from './encounter.ts';
import { thorns } from './path.ts';

type Draw = (
  image: SpriteName,
  x: number,
  y: number,
  w: number,
  h?: number,
  alpha?: number,
  rotation?: number,
  front?: boolean,
) => void;

// Wing pivots live at (22,199) on a 224-square tile. Rotate around that
// joint, then mirror the entire pose when the moth turns towards the player.
function moth(draw: Draw, foe: Foe, t: number, size: number, charge: number) {
  const side = foe.aimX > 0 ? -1 : 1;
  const pitch = -0.28 * foe.aimY + 0.045 * Math.sin(t * 3 + foe.id);
  const x = foe.x,
    y = foe.y - size * 0.037;
  const beat = Math.sin(t * (23 + (foe.id % 3)) + foe.id * 3);
  const jointX =
    x + side * size * (0.06 * Math.cos(pitch) + 0.08 * Math.sin(pitch));
  const jointY = y + size * (0.06 * Math.sin(pitch) - 0.08 * Math.cos(pitch));
  function wing(scale: number, angle: number, alpha: number) {
    const w = size * scale,
      h = w * (0.88 + 0.12 * beat);
    const a = angle + pitch;
    const dx = 0.4 * w * Math.cos(a) + 0.39 * h * Math.sin(a);
    const dy = 0.4 * w * Math.sin(a) - 0.39 * h * Math.cos(a);
    draw('wing', jointX + side * dx, jointY + dy, side * w, h, alpha, a * side);
  }
  wing(0.87, -0.44 + 0.42 * beat - charge * 0.12, 0.77);
  wing(1.06, 0.16 + 0.52 * beat - charge * 0.18, 1);
  draw('moth', x, y, side * size, size * (1 + 0.064 * charge), 1, pitch * side);
}

function health(draw: Draw, foe: Foe, y: number, scale: number) {
  // Put the life beads below the claws, clear of the flapping wings.
  const step = 13 * scale;
  for (let i = 0; i < foe.maxHp; i++) {
    const x = foe.x + (i - (foe.maxHp - 1) / 2) * step;
    draw('dot', x, y, step * 1.1, step * 0.89, 0.96);
    draw('ring', x, y, step * 0.91, step * 0.74, 0.7);
    if (i < foe.hp) {
      draw('juice', x, y, step * 0.74, step * 0.56);
      draw('ivory', x - step * 0.105, y - step * 0.09, step * 0.28, step * 0.2);
    }
  }
}

function enemy(draw: Draw, foe: Foe, frame: Frame, scale: number) {
  const { x, y, aimX, aimY, bud, r, flash } = foe;
  const t = frame.calm ? 0 : frame.time;
  const hit = Math.min(1, flash / 0.14);
  if (!foe.hp) {
    if (!hit) return;
    const span = r * (3 - hit);
    draw('firefly', x, y, span * 1.7, span * 1.7, hit);
    draw(bud ? 'blossom' : 'spark', x, y, span, span, hit, hit * 0.3);
    draw('ring', x, y, span * 1.24, span * 1.24, 0.78 * hit);
    return;
  }
  // Match the sentry's warning clock. Aim stops tracking in its final 0.2 s.
  const warn = foe.phase === 'warn';
  const charge = warn
    ? Math.min(1, Math.max(0, 1 - foe.timer / (bud ? 0.68 : 0.78)))
    : 0;
  const locked = warn && foe.timer <= 0.2;
  const swell = frame.calm ? 1 : 1 + charge * 0.046 - hit * 0.075;
  const size = r * (bud ? 2.34 : 2.68) * scale * swell;
  const aura = size * (1.33 + 0.59 * charge);
  draw('rose', x, y, aura, aura, 0.24 + charge * 0.45);
  if (bud) {
    const angle = 0.086 * Math.sin(t * 2 + foe.id) + charge * 0.39;
    draw('bud', x, y, size, size, 1, angle);
  } else moth(draw, foe, t, size, charge);
  if (warn) {
    const angle = Math.atan2(aimY, aimX);
    const focus = r * (bud ? 0.89 : 1.24) * scale;
    const px = x + aimX * focus,
      py = y + aimY * focus;
    // Reserve the white focus ring and spiked silhouette for live seeds.
    const pulse = (10 + 18 * charge) * scale;
    draw('rose', px, py, pulse * 1.87, pulse * 1.87, 0.85);
    draw('juice', px, py, pulse * 0.47, pulse * 0.47, 0.92);
    draw('spark', px, py, pulse * 0.91, pulse * 0.91, 0.95, angle);
    if (!frame.calm && !locked) {
      for (const side of [-1, 1]) {
        const d = (1 - charge) * 19 + 6;
        const a = angle + side * (1.15 + charge * 0.4);
        draw(
          'rose',
          px + Math.cos(a) * d,
          py + Math.sin(a) * d,
          14,
          7,
          0.87,
          a,
        );
      }
    }
    // Three beads converge into an unbroken bright ray at commitment.
    if (locked) {
      const d = focus + 82;
      draw('rose', x + aimX * d, y + aimY * d, 160, 10, 0.93, angle);
      draw('ivory', x + aimX * d, y + aimY * d, 142, 2.2, 0.88, angle);
    } else {
      for (let i = 0; i < 3; i++) {
        const d = focus + 29 + (i + 1) * (31 - 16 * charge);
        draw('rose', x + aimX * d, y + aimY * d, 25, 13, 0.86, angle);
        draw(
          'ivory',
          x + aimX * d,
          y + aimY * d,
          9 - i,
          3,
          0.93 - 0.15 * i,
          angle,
        );
      }
    }
  }
  if (hit) {
    draw('aqua', x, y, size * 1.62, size * 1.62, hit * 0.85);
    draw('ivory', x, y, size * 0.67, size * 0.67, 0.68 * hit);
    draw(
      'ring',
      x,
      y,
      size * (1.45 - 0.44 * hit),
      size * (1.45 - 0.44 * hit),
      0.94 * hit,
    );
  }
  if (foe.phase !== 'idle' || foe.hp < foe.maxHp || bud)
    health(draw, foe, y + r * (bud ? 1.48 : 1.45) * scale, scale);
}

function projectile(
  draw: Draw,
  s: Shot,
  selected: boolean,
  t: number,
  scale: number,
) {
  const { x, y, kind, vx, vy } = s;
  const hostile = kind === 'seed',
    returned = kind === 'return';
  const light = hostile ? 'rose' : returned ? 'aqua' : 'firefly';
  const a = Math.atan2(vy, vx),
    dx = Math.cos(a),
    dy = Math.sin(a);
  const d = s.r * (hostile ? 2.86 : 3) * scale;
  const reach = hostile ? d : returned ? d * 1.65 : d * 1.71;
  draw(
    light,
    x - dx * reach * 0.58,
    y - dy * reach * 0.58,
    reach * 1.68,
    d * 0.54,
    0.86,
    a,
    true,
  );
  draw(light, x, y, d * 2.16, d * 2.16, 0.76, 0, true);
  if (hostile) {
    if (selected) {
      const span = d * (1.53 + 0.07 * Math.sin(8 * t));
      draw('dot', x, y, span + 5, span + 5, 0.48, 0, true);
      draw('aqua', x, y, d * 2.3, d * 2.3, 0.87, 0, true);
      draw('ring', x, y, span, span, 0.96, 0, true);
      for (let i = 0; i < 3; i++) {
        const p = t * 2 + (i * 2 * Math.PI) / 3;
        draw(
          'ivory',
          x + Math.cos(p) * span * 0.5,
          y + Math.sin(p) * span * 0.5,
          6 * scale,
          6 * scale,
          1,
          0,
          true,
        );
      }
    }
    draw('seed', x, y, d, d, 1, t * 6 + s.id, true);
  } else {
    draw(
      'ivory',
      x - dx * d * 0.55,
      y - dy * d * 0.55,
      1.35 * d,
      d * 0.24,
      0.92,
      a,
      true,
    );
    draw(returned ? 'dot' : 'juice', x, y, d * 0.64, d * 0.64, 0.75, 0, true);
    draw('spark', x, y, d * 1.28, d * 1.28, 1, t * 4, true);
    draw('ivory', x, y, d * 0.41, d * 0.41, 1, 0, true);
    if (returned) draw('ring', x, y, d * 0.92, d * 0.92, 0.96, 0, true);
  }
}

export function drawFoes(
  items: Sprite[],
  c: Encounter,
  f: Frame,
  focusedSeed: number | null,
): void {
  const { view } = f;
  const opacity = Math.max(0, 1 - f.home * 4);
  if (!opacity) return;
  const scale = view.width < 780 ? 1.11 : 1;
  const draw: Draw = (
    image,
    x,
    y,
    w,
    h = Math.abs(w),
    alpha = 1,
    rotation = 0,
    front = false,
  ) => {
    items.push({ image, x, y, w, h, alpha: alpha * opacity, rotation, front });
  };
  const visible = (x: number, y: number, pad: number) =>
    x + view.x > -pad &&
    x + view.x < view.width + pad &&
    y + view.y > -pad &&
    y + view.y < view.height + pad;
  for (const { x, y, w } of thorns) {
    const center = x + w / 2;
    if (!visible(center, y, w)) continue;
    draw('rose', center, y - 5, w * 1.48, 36, 0.37);
    // The hollow band below the vine overlaps the supporting platform.
    draw('thorn', center, y - 10, w + 6, 32, 1, 0, true);
  }
  for (const foe of c.foes) {
    if (visible(foe.x, foe.y, foe.phase === 'warn' ? 185 : 123))
      enemy(draw, foe, f, scale);
  }
  for (const shot of c.shots) {
    if (visible(shot.x, shot.y, 88))
      projectile(
        draw,
        shot,
        shot.id === focusedSeed,
        f.calm ? 0 : f.time,
        scale,
      );
  }
}
