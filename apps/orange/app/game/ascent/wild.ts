import type { Sprite } from '../renderer';
import { cast, catchTarget, DRAW_TIME, FOCUS_TIME } from './abilities.ts';
import { clamp, type Frame, mix } from './camera.ts';
import { light, visible } from './glow.ts';
import {
  bell,
  bubbles,
  gates,
  type Point,
  pool,
  vent,
  walls,
  winds,
} from './path.ts';
import { gateOpen, type World } from './state.ts';

// The lips of the submerged roots meet the swimming limits. Leave the
// centre transparent for the mill and keep every bank behind the player.
function riverbed(items: Sprite[], f: Frame) {
  const { x, right, bottom, top } = pool;
  const deep = bottom - top;
  const span = right - x;
  const center = x + span / 2;
  items.push({
    image: 'shale',
    x: center,
    y: bottom + 121,
    w: span + 115,
    h: 351,
  });
  for (const side of [-1, 1]) {
    const bank = side < 0 ? x : right;
    const crown = side < 0 ? 56 : 110;
    items.push({
      image: 'rootisle',
      x: bank + side * 67,
      y: top + (deep + 66 - crown) / 2,
      w: deep + 66 + crown,
      h: 280,
      rotation: (-side * Math.PI) / 2,
    });
    for (let i = 0; i < 3; i++) {
      const size = 175 - i * 32;
      items.push({
        image: 'fern',
        x: bank - side * (26 + 89 * i),
        y: bottom + 9 - size * 0.2,
        w: -side * size * 1.42,
        h: size,
        rotation: side * (0.13 + 0.064 * Math.sin(f.time * 1.4 + i + side)),
        alpha: 0.95 - i * 0.08,
      });
    }
  }
}

function water(items: Sprite[], w: World, f: Frame) {
  const { view } = f;
  if (
    view.x + pool.right > -320 &&
    view.x + pool.x < view.width + 320 &&
    view.y + pool.top < view.height + 128
  ) {
    riverbed(items, f);
    const h = pool.bottom - pool.top + 94;
    items.push({
      image: 'aqua',
      x: (pool.x + pool.right) / 2,
      y: pool.top + h / 2,
      w: pool.right - pool.x,
      h,
      water: {
        phase: f.time,
        rippleAge: f.calm ? 2 : w.rippleAge,
        rippleX: w.rippleX,
        surge: false,
        swimmer: w.swim
          ? {
              x: w.x,
              y: w.y - w.r,
              vx: f.calm ? 0 : w.vx,
              vy: f.calm ? 0 : w.vy,
            }
          : undefined,
      },
    });
    for (const { x, y } of bubbles) {
      for (let j = 0; j < 4; j++) {
        const phase = (f.time * 0.68 + j * 0.25) % 1,
          d = j === 0 ? 38 : 9 + 1.5 * j;
        const cx = x + 9 * Math.sin(phase * 6.28),
          cy = y - (j ? 69 * phase : 0);
        items.push({
          image: 'ring',
          x: cx,
          y: cy,
          w: d,
          h: d,
          front: true,
          alpha: j ? 1 - phase : 0.91,
        });
        items.push({
          image: 'spark',
          x: cx - d * 0.2,
          y: cy - d * 0.25,
          w: d * 0.44,
          h: d * 0.44,
          front: true,
          alpha: 0.85,
        });
      }
      light(items, x, y, 90, 0.56, true, true);
    }
  }
  if (w.tide === null) return;
  const h = Math.max(40, view.height - w.tide - view.y + 27);
  items.push({
    image: 'rose',
    x: view.width / 2 - view.x,
    y: w.tide + h * 0.5,
    w: view.width + 90,
    h,
    water: { phase: f.time, rippleAge: 2, rippleX: w.x, surge: true },
  });
  for (let i = 0; i < 23; i++) {
    const phase = (f.time * 1.17 + i * 0.671) % 1;
    const x = ((i + 0.5) * view.width) / 23 - view.x,
      y = w.tide - phase * 63;
    const d = 7 + 13 * phase;
    items.push({
      image: 'rose',
      x,
      y,
      w: d * 2,
      h: d * 3,
      alpha: 1 - phase,
      front: true,
    });
    items.push({
      image: 'spark',
      x,
      y,
      w: d,
      h: d,
      alpha: 1 - phase,
      front: true,
    });
  }
}

function locks(items: Sprite[], w: World, f: Frame) {
  for (const gate of gates) {
    const { x, y } = gate;
    if (!visible(f.view, x, y, 586) || gateOpen(w, gate)) continue;
    const danger = gate.foe !== -1;
    // The last few inches dissolve into wisps. This keeps the crest
    // legible beneath the HUD even when the gate is in screen centre.
    const length = 346;
    items.push({
      image: 'thicket',
      x: x + 7,
      y: y - length / 2 + 6,
      w: 98,
      h: length,
      alpha: 0.97,
    });
    for (let i = 0; i < 7; i++) {
      const u = (0.44 * f.time + 0.397 * i) % 1;
      const d = 39 * (1 - u);
      items.push({
        image: danger ? 'rose' : 'glow',
        x: x + Math.sin(i + 7 * u) * 9,
        y: y - length + 32 - u * 120,
        w: d,
        h: d * 1.8,
        alpha: 0.44 * (1 - u),
      });
    }
    const cy = y - 58;
    items.push({ image: 'shadow', x, y: cy, w: 90, h: 90 });
    items.push({
      image: danger ? 'rose' : 'glow',
      x,
      y: cy,
      w: 128,
      h: 128,
      alpha: 0.76 + 0.13 * Math.sin(f.time * 3),
    });
    items.push({ image: 'ring', x, y: cy, w: 54, h: 54, alpha: 0.65 });
    items.push({
      image: danger ? 'seed' : 'lantern',
      x,
      y: cy,
      w: 40,
      h: 40,
      rotation: 0.1 * Math.sin(2 * f.time),
    });
  }
  if (visible(f.view, bell.x, bell.y, 143)) {
    const { x, y } = bell;
    const a = Math.sin(f.time * 2.8);
    light(items, x, y, 153, 0.87, !w.bell);
    items.push({
      image: 'guide',
      x: x + 7,
      y: y + 36,
      w: 77,
      h: 62,
      rotation: -0.22,
    });
    items.push({
      image: w.bell ? 'blossom' : 'lantern',
      x,
      y: y + a * 3,
      w: 59,
      h: 59,
      rotation: a * 0.12,
    });
    if (!w.bell)
      items.push({ image: 'ring', x, y: y + a * 3, w: 81, h: 81, alpha: 0.87 });
  }
  if (!w.vent && visible(f.view, vent.x, vent.y, 133)) {
    const { x, y } = vent;
    for (let i = 0; i < 3; i++) {
      const d = 147 + (i + Math.sin(f.time * 4)) * 20;
      items.push({
        image: 'ring',
        x,
        y: y - 3,
        w: d,
        h: d * 0.24,
        alpha: 0.97 - i * 0.25,
      });
    }
    light(items, x, y, 138, 0.92, true);
    items.push({
      image: 'guide',
      x,
      y: y - 48 + 7 * Math.sin(f.time * 4),
      w: 57,
      h: 57,
      rotation: Math.PI / 2,
    });
  }
}

function columns(items: Sprite[], w: World, f: Frame) {
  for (const { x, top, bottom } of walls) {
    if (!visible(f.view, x, (top + bottom) / 2, 434)) continue;
    const h = bottom - top + 28;
    items.push({ image: 'bark', x: x + 64, y: top + h / 2 + 6, w: 166, h });
    for (let i = 1; i < 6; i++) {
      const k = (i - 0.5 + ((f.time * 0.56) % 1)) / 6,
        y = mix(bottom, top, k);
      light(items, x + 1, y, 22, 0.91, true);
    }
    items.push({
      image: 'guide',
      x: x - 7,
      y: top + h * 0.66,
      w: 53,
      h: 53,
      rotation: -Math.PI / 2,
    });
  }
  for (const [index, column] of winds.entries()) {
    if (!index && !w.vent) continue;
    const { x, w: width, top, bottom } = column;
    if (!visible(f.view, x, (top + bottom) / 2, 548)) continue;
    for (let i = 0; i < 12; i++) {
      const k = (f.time * 0.51 + i * 0.397) % 1;
      const cx =
          x +
          width * (0.1 + (0.8 * ((i * 7) % 13)) / 12) +
          Math.sin(5 * k + i) * 12,
        cy = mix(bottom, top, k);
      const s = Math.sin(Math.PI * k);
      items.push({
        image: 'gust',
        x: cx,
        y: cy,
        w: 110,
        h: 217,
        alpha: 0.84 * s,
      });
      if (i % 2 === 0)
        items.push({
          image: 'guide',
          x: cx,
          y: cy,
          w: 31,
          h: 31,
          rotation: -Math.PI / 2 + 0.23 * Math.cos(k * 17 + i),
          alpha: s,
        });
    }
  }
}

export function fixtures(items: Sprite[], w: World, f: Frame) {
  water(items, w, f);
  columns(items, w, f);
}

function hintLeaf(items: Sprite[], f: Frame, origin: Point, to: Point) {
  const { view } = f;
  const x = clamp(to.x, -view.x + 53, view.width - view.x - 53);
  const y = clamp(to.y, -view.y + 119, view.height - view.y - 116);
  const angle = Math.atan2(to.y - origin.y, to.x - origin.x);
  const t = 7 * Math.sin(f.time * 3.5);
  light(items, x, y, 96, 0.72, false, true);
  items.push({
    image: 'guide',
    x: x + t * Math.cos(angle),
    y: y + t * Math.sin(angle),
    w: 52,
    h: 52,
    rotation: angle,
    front: true,
  });
}

// Shorten the whole sight line near an edge. Clamping x and y separately
// would rotate the leaf away from the actual launch direction.
function room(position: number, direction: number, extent: number) {
  if (Math.abs(direction) < 0.001) return Infinity;
  const distance = direction < 0 ? position : extent - position;
  return (distance - 39) / Math.abs(direction);
}

export function signals(items: Sprite[], w: World, f: Frame) {
  locks(items, w, f);
  if (w.wall >= 0 && w.wallPower > 0.12) {
    const t = w.wallPower;
    const x = w.x - 57 * t,
      y = w.y - 55 - 87 * t;
    hintLeaf(items, f, { x: w.x, y: w.y - w.r }, { x, y });
    for (let i = 1; i <= 6; i++) {
      const k = i / 8;
      const d = 3 + 2 * t;
      items.push({
        image: 'ivory',
        x: mix(w.x, x, k),
        y: mix(w.y - w.r, y, k) - 9 * k * (1 - k),
        w: d,
        h: d,
        alpha: t,
        front: true,
      });
    }
  } else if (!w.bell && w.x > 2580 && w.x < 3050 && w.y < -690)
    hintLeaf(items, f, w, { x: bell.x + 107, y: bell.y - 20 });
  else if (!w.vent && w.x >= 6825 && w.x <= 7050 && w.y > -1490)
    hintLeaf(items, f, w, { x: vent.x + 46, y: vent.y - 66 });
  if (w.charge > 0.06 && !w.thrown) {
    const power = clamp(w.charge / DRAW_TIME);
    for (let i = 1; i <= 16; i++) {
      const { x, y } = cast(w, i / 12);
      const d = (i % 5 ? 4.4 : 12) * power;
      items.push({
        image: i % 5 ? 'ivory' : 'spark',
        x,
        y,
        w: d,
        h: d,
        alpha: power * 0.86,
        front: true,
      });
    }
  }
  if (w.orb) {
    const { x, y, life } = w.orb;
    const d = 33 * clamp(life * 6);
    light(items, x, y, d * 3.6, 0.86);
    items.push({ image: 'lantern', x, y, w: d, h: d, rotation: f.time * 2.3 });
  }
  const target = w.focus ?? catchTarget(w);
  if (!target) return;
  const { x, y, kind } = target;
  const d = (w.focus ? 81 : 64) + 4 * Math.sin(f.time * 6);
  if ((kind !== 'drop' && kind !== 'seed') || w.focus)
    items.push({ image: 'ring', x, y, w: d, h: d, alpha: 0.87, front: true });
  if (!w.focus) {
    if (kind === 'seed')
      hintLeaf(items, f, { x: x + 32, y }, { x: x + 46, y: y + 12 });
    return;
  }
  const { dx, dy, age } = w.focus;
  const a = Math.atan2(dy, dx);
  const p = { x: w.x, y: w.y - w.r };
  for (let i = 0; i < 32 * (1 - age / FOCUS_TIME); i++) {
    const angle = (i * Math.PI) / 16 - Math.PI / 2;
    items.push({
      image: 'ivory',
      x: x + Math.cos(angle) * 44,
      y: y + Math.sin(angle) * 44,
      w: 4,
      h: 4,
      front: true,
    });
  }
  const { view } = f;
  const length = clamp(
    Math.min(
      room(p.x + view.x, dx, view.width),
      room(p.y + view.y, dy, view.height),
    ),
    34,
    kind === 'seed' ? 83 : 129,
  );
  const leaf = Math.min(64, length * 0.86);
  for (let j = 1; j < 9; j++) {
    const range = ((j + 0.5) * length) / 10;
    const size = (6 - 0.23 * j) * (leaf / 64);
    items.push({
      image: 'ivory',
      x: p.x + dx * range,
      y: p.y + dy * range,
      w: size,
      h: size,
      front: true,
    });
    if (kind === 'seed') {
      const t = 24 + j * 16;
      items.push({
        image: 'rose',
        x: x - dx * t,
        y: y - dy * t,
        w: 20,
        h: 20,
        front: true,
      });
      items.push({
        image: 'spark',
        x: x - dx * t,
        y: y - dy * t,
        w: 9,
        h: 9,
        front: true,
      });
    }
  }
  items.push({
    image: 'guide',
    x: p.x + dx * length,
    y: p.y + dy * length,
    w: leaf,
    h: leaf,
    rotation: a,
    front: true,
  });
}
