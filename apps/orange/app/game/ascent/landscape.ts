import type { Sprite } from '../renderer';
import { type Frame, mix, smooth } from './camera.ts';
import { drawFoes } from './foes.ts';
import { light, visible } from './glow.ts';
import { fixtures, signals } from './wild.ts';
import {
  chapterStarts,
  drops,
  flowers,
  goal,
  grounds,
  lanterns,
  platforms,
  regions,
  surface,
  targetDrop,
  type World,
} from './world.ts';

export { light } from './glow.ts';
export const realms = regions;
export const skies = [
  'amber',
  'marrow',
  'cistern',
  'chimney',
  'terraces',
] as const;

export function realm(w: World) {
  return w.broken &&
    w.tide === null &&
    w.chapter === 3 &&
    w.x > surface.x - 125 &&
    w.y < surface.y + 85
    ? 4
    : w.chapter;
}

// Keep the outgoing scene opaque until the incoming one covers it. This
// avoids a dark frame mid-fade and makes the transition reversible on foot.
const paintings = chapterStarts.map((id, i) => {
  const left = platforms[id],
    right = platforms[(chapterStarts[i + 1] ?? platforms.length) - 1];
  return {
    start: left.x,
    x: left.x + (right.x + right.w - left.x) * 0.5,
    y: (left.y + right.y) * 0.5,
  };
});

export function vista(i: number, w: World, f: Frame) {
  const { view, breach, calm } = f;
  const x = view.width * 0.5 - view.x;
  const y = view.height * 0.5 - view.y;
  const gallery = paintings[i];
  const blend = (layer: number) => {
    if (!layer) return 1;
    if (!paintings[layer]) return 0;
    if (layer === paintings.length - 1)
      return w.broken && w.tide === null
        ? smooth(breach * 2.1) * smooth((x - surface.x + 218) / 216)
        : 0;
    return smooth((x - paintings[layer].start + 175) / 435);
  };
  const alpha = calm
    ? Number(i === realm(w))
    : blend(i + 1) === 1
      ? 0
      : blend(i);
  // The overscanned paintings travel behind the platforms. Each layer
  // has an independent centre, so it can pan through the whole chapter.
  return {
    alpha,
    x: calm ? 0 : 5.8 * Math.tanh((gallery.x - x) / 835),
    y: calm ? 0 : 4.2 * Math.tanh((gallery.y - y - 136) / 447),
  };
}

// In the foreground only a handful of real leaves cross the lens. The
// deeper layers of dust and shafts are instanced directly in aura.wgsl.
function canopy(items: Sprite[], f: Frame, above: boolean, w: World) {
  const { view: v, time: t } = f;
  const { width, height } = v;
  const wrap = (a: number, l: number) => a - Math.floor(a / l) * l;
  if (above) {
    for (let i = 0; i < 12; i++) {
      const scale = 0.68 + ((37 * i) % 17) / 27;
      const x =
        wrap(i * 217 + v.x * scale + Math.sin(i + t * 0.84) * 22, width + 100) -
        50 -
        v.x;
      const y =
        wrap(i * 179 + v.y * scale + t * 22 * scale, height + 100) - 50 - v.y;
      const d = 5 + scale ** 2 * 6;
      items.push({
        image: 'blossom',
        x,
        y,
        w: d,
        h: d * (0.76 + 0.23 * Math.cos(t * 1.4 + i)),
        rotation: i + t * 0.48,
        alpha: 0.88,
        front: scale > 1.12,
      });
    }
  }
  const span = Math.min(height * 0.5, 350);
  const low =
    smooth((w.x - 4220) / 270) * smooth((5600 - w.x) / 285) +
    (w.tide !== null ? 1 : 0);
  for (let i = 0; i < Math.ceil(width / span) + 2; i++) {
    const x =
      wrap(span * i + v.x * 1.14, span * (Math.ceil(width / span) + 2)) -
      span -
      v.x;
    const h = span * (0.55 + Math.sin(i * 13.9) * 0.17);
    items.push({
      image: above ? 'ladder' : 'fern',
      x,
      y: height - h * (above ? 0.13 : 0.27 - 0.31 * low) - v.y,
      w: span * 1.62 * (i % 2 ? 1 : -1),
      h: above ? -h * 0.65 : h,
      front: true,
      rotation: 0.027 * Math.sin(0.73 * t + i),
      alpha: 0.92 - 0.57 * low,
    });
  }
}

const ledges = {
  husk: [0.204, 0.47, 106],
  shale: [0.156, 0.56, 116],
  ladder: [0.176, 0.49, 96],
  mushroom: [0.265, 0.94, 110],
  rootisle: [0.23, 0.56, 163],
  bough: [0.307, 0.53, 159],
} as const;
function terrain(chapter: number, id: number): keyof typeof ledges {
  if (chapter === 4)
    return id === 32 || id === 27 || id === 30 ? 'bough' : 'ladder';
  if (chapter === 0) return id === 2 || id === 5 ? 'rootisle' : 'husk';
  if (id === 7 || id === 34 || id === 36 || id === 39) return 'mushroom';
  if (id === 8 || id === 15 || id === 20 || id === 37) return 'rootisle';
  if (id === 23 || id === 24) return 'husk';
  return 'shale';
}
function ground(items: Sprite[], f: Frame) {
  const { time, view } = f;
  for (const { x, y, w, id, chapter } of grounds) {
    const fade = id === platforms.length - 1 ? 1 : 1 - smooth(f.home * 4);
    if (fade <= 0) continue;
    if (!visible(view, x + w / 2, y, w + 145)) continue;
    const upper = chapter === 4;
    const center = x + w / 2;
    const image = terrain(chapter, id);
    const [lip, ratio, min] = ledges[image];
    const h = Math.max(min, w * ratio);
    items.push({
      image,
      alpha: fade,
      x: center,
      y: y + h * (0.5 - lip),
      w: w * 1.02 * (id % 2 ? -1 : 1),
      h,
    });
    items.push({
      image: upper || image === 'husk' ? 'glow' : 'aqua',
      x: center,
      y,
      w: w * 1.46,
      h: 22,
      alpha: 0.43 * fade,
    });
    // Clusters of light on each lip make even the small dark roots readable.
    for (let j = 0; j < 5; j++) {
      const px = x + w * (0.045 + (0.91 * j) / 4);
      const q = 0.5 + Math.sin(j + time * 2.4 + id) * 0.4;
      light(items, px, y - 2, 14 + 6 * q, q * fade, !upper && image !== 'husk');
    }
    if (id === platforms.length - 1) {
      items.push({ image: 'tree', x: goal.x, y: goal.y - 257, w: 487, h: 609 });
      light(items, goal.x, goal.y - 56, 161, 0.72);
      if (f.home > 0) {
        const t = smooth((f.home - 0.27) / 0.67);
        items.push({
          image: 'blossom',
          x: goal.x - 44,
          y: goal.y - 379,
          w: 141 * t,
          h: 132 * t,
          rotation: Math.sin(time * 0.88) * 0.06,
          alpha: t,
        });
      }
      for (let j = 0; j < 11; j++) {
        const d = 8 + (j % 4) * 3;
        items.push({
          image: 'blossom',
          x: goal.x + Math.sin(33 * j) * 219,
          y: goal.y - 493 + ((j * 79 + time * 35) % 470),
          w: d,
          h: d,
          rotation: j + time * 0.6,
          alpha: 0.82,
        });
      }
    }
  }
}

function stream(items: Sprite[], w: World, f: Frame) {
  const active = targetDrop(w);
  for (const { x, y, id, surge } of drops) {
    if (!visible(f.view, x, y, 96)) continue;
    const on = active?.id === id || w.dash === id;
    const spent = w.spent.includes(id);
    const t = f.time;
    const base = surge ? 72 : 57;
    if (spent) {
      items.push({ image: 'ring', x, y, w: 28, h: 28, alpha: 0.32 });
      continue;
    }
    const d = base * (on ? 1.17 : 1) + Math.sin(t * 4 + id) * 2;
    light(items, x, y, d * 2.6, on ? 1 : 0.84, true);
    if (surge) light(items, x, y, d * 2, 0.83);
    items.push({ image: 'spring', x, y, w: d, h: d });
    for (let i = 0; i < 3; i++) {
      const angle = t * 2.8 + (i * Math.PI * 2) / 3;
      const px = x + Math.cos(angle) * d * 0.56;
      const py = y + Math.sin(angle) * d * 0.56;
      light(items, px, py, 17, 0.96, !surge);
    }
    if (on) {
      items.push({ image: 'ring', x, y, w: d * 1.23, h: d * 1.23, alpha: 0.9 });
      for (let j = 1; j < 8; j++) {
        const k = (j + ((t * 5) % 1)) / 9;
        const px = mix(w.x, x, k),
          py = mix(w.y - w.r, y, k);
        light(items, px, py, 30, 0.85, true, true);
        items.push({
          image: 'ivory',
          x: px,
          y: py,
          w: 4.5,
          h: 4.5,
          front: true,
        });
      }
    }
  }
}

function orchard(items: Sprite[], w: World, f: Frame) {
  for (const { x, y, id } of lanterns) {
    if (w.lit.includes(id) || !visible(f.view, x, y, 64)) continue;
    const a = Math.sin(f.time * 2.42 + id),
      d = f.view.width < 800 ? 33 : 28;
    light(items, x, y + 3 * a, d * 3.3, 0.74);
    items.push({
      image: 'lantern',
      x,
      y: y + 3 * a,
      w: d,
      h: d * 1.11,
      rotation: 0.12 * a,
    });
  }
  for (const { x, y, id } of flowers) {
    if (w.collected.includes(id) || !visible(f.view, x, y, 94)) continue;
    const t = f.time;
    const lift = y + Math.sin(t * 2.8 + id) * 4;
    light(items, x, lift, 116, 0.79, true, id === 2);
    items.push({
      image: 'blossom',
      x,
      y: lift,
      w: 53,
      h: 53,
      front: id === 2,
      rotation: Math.sin(t * 1.6) * 0.13,
    });
    for (let j = 0; j < 3; j++) {
      const angle = t * 1.85 + j * 2.094;
      const radius = 36 + 4 * Math.cos(angle * 2);
      const d = 12 + Math.cos(angle) * 6;
      items.push({
        image: 'spark',
        x: x + Math.cos(angle) * radius,
        y: lift + Math.sin(angle) * radius * 0.94,
        w: d,
        h: d,
        rotation: angle,
      });
    }
  }
}
function soil(items: Sprite[], f: Frame, w: World) {
  if (!visible(f.view, surface.x, surface.y, 444)) return;
  // A band of closing roots separates the last cavern from the sunlit grove.
  const gap = w.broken && w.tide === null ? smooth(f.breach * 2.5) : 0;
  for (const side of [-1, 1]) {
    const x = surface.x + side * (242 + gap * 427);
    items.push({
      image: 'rootisle',
      x,
      y: surface.y - 24,
      w: side * 510,
      h: -190,
      alpha: 1 - gap,
    });
  }
  if (!w.broken || w.tide !== null) {
    for (let i = 0; i < 9; i++) {
      light(
        items,
        surface.x + (i - 4) * 19,
        surface.y + 20 + Math.sin(i) * 9,
        52,
        0.58,
      );
    }
  }
}

export function landscape(items: Sprite[], w: World, f: Frame) {
  const above = realm(w) === 4;
  canopy(items, f, above, w);
  if (f.home < 0.08) fixtures(items, w, f);
  ground(items, f);
  if (f.home > 0.08) return;
  soil(items, f, w);
  stream(items, w, f);
  orchard(items, w, f);
  drawFoes(items, w.combat, f, w.focus?.kind === 'seed' ? w.focus.id : null);
  signals(items, w, f);
}
