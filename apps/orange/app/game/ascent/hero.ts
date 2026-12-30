import type { Sprite, View } from '../renderer';
import { clamp, type Frame, mix, smooth } from './camera.ts';
import { groundOffset, nearGround } from './contact.ts';
import { strainAt } from './elastic.ts';
import { light } from './landscape.ts';
import { fibre, stalk } from './sling.ts';
import {
  FALL_TIME,
  goal,
  type Point,
  type World,
  type WorldEvent,
} from './world.ts';

const tau = 2 * Math.PI;
const breeze = (t: number) =>
  0.14 * Math.sin(3.4 * t) + 0.052 * Math.sin(5.7 * t + 0.8);
export const hanging = { x: goal.x - 44, y: goal.y - 379, r: 44 };
type Reaction = WorldEvent & { age: number };
type Trace = Point & { time: number };

function pulse(items: Sprite[], e: Reaction, view: View) {
  const pop =
    e.kind === 'collect' ||
    e.kind === 'heal' ||
    e.kind === 'bell' ||
    e.kind === 'kill';
  const charged = e.kind === 'charged' || e.kind === 'draw';
  const launch = [
    'burst',
    'double',
    'sling',
    'kick',
    'reflect',
    'splash',
    'breath',
    'vent',
    'pulse',
    'rush',
    'slam',
    'hit',
    'stomp',
  ].includes(e.kind);
  const dust = e.kind === 'land' || e.kind === 'jump';
  const breaking = e.kind === 'break';
  const blossom = e.kind === 'collect' || e.kind === 'bell';
  const t = e.age / (breaking ? 1.05 : pop ? 0.56 : 0.39);
  if (
    t >= 1 ||
    !(
      pop ||
      charged ||
      launch ||
      dust ||
      breaking ||
      e.kind === 'respawn' ||
      e.kind === 'fall'
    )
  )
    return;
  const strength = 1 - t;
  const d =
    e.kind === 'pulse'
      ? 328 * t
      : (dust ? 29 : 54) + t * (dust ? 51 : launch ? 146 : breaking ? 530 : 88);
  items.push({
    image: 'ring',
    x: e.x,
    y: e.y,
    w: d,
    h: d * (dust ? 0.15 : 1),
    alpha: 0.74 * strength ** 2,
  });
  if (e.kind === 'hit' || e.kind === 'kill')
    items.push({
      image: 'rose',
      x: e.x,
      y: e.y,
      w: d * 1.8,
      h: d * 1.8,
      alpha: strength,
      front: true,
    });
  else if (!dust) light(items, e.x, e.y, d * 1.65, strength, launch);
  if (charged) return;
  view.showers ??= [];
  view.showers.push({
    x: e.x,
    y: e.y,
    t,
    seed: e.id,
    kind: breaking
      ? 'breach'
      : dust
        ? 'dust'
        : blossom
          ? 'petals'
          : e.kind === 'hit' || e.kind === 'kill'
            ? 'embers'
            : launch
              ? 'mist'
              : 'nectar',
  });
}

// Short-lived light between actual samples of the trajectory. It tapers away
// on stopping and has no body or shadow that could be mistaken for a pickup.
function ribbon(
  items: Sprite[],
  trace: Trace[],
  w: World,
  time: number,
  x: number,
  y: number,
) {
  const cool = w.dash >= 0 || w.boosted;
  const lifespan = cool ? 0.21 : 0.145;
  while (trace.length && time - trace[0].time > lifespan) trace.shift();
  const prev = trace.at(-1);
  if (!prev || Math.hypot(x - prev.x, y - prev.y) > 1)
    trace.push({ x, y, time });
  for (let i = 1; i < trace.length; i++) {
    const a = trace[i - 1],
      b = trace[i];
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const width = w.r * 1.48 * (1 - (time - a.time) / lifespan);
    const length = Math.hypot(dx, dy);
    items.push({
      image: cool ? 'aqua' : 'firefly',
      x: (b.x + a.x) * 0.5,
      y: (b.y + a.y) * 0.5,
      w: length * 2.4 + width * 0.67,
      h: width,
      alpha: 0.65,
      rotation: Math.atan2(dy, dx),
    });
  }
}

function glow(
  items: Sprite[],
  x: number,
  y: number,
  r: number,
  power: number,
  time: number,
) {
  if (power <= 0) return;
  const d = r * (1.8 + 2.7 * power);
  light(items, x, y, d * 1.92, power);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4 + time * 1.8;
    const dist = r * (1.21 + (i % 6) * 0.21);
    const size = r * (i % 3 === 0 ? 0.68 : 0.34) * power;
    items.push({
      image: i % 3 === 0 ? 'spark' : 'firefly',
      x: x + Math.cos(a) * dist,
      y: y + Math.sin(a) * dist,
      w: size,
      h: size,
      rotation: a,
      front: true,
    });
  }
}

export function createHero() {
  let effects: Reaction[] = [];
  const trace: Trace[] = [];
  let lean = 0;
  let brace = 0;

  return function paint(
    items: Sprite[],
    w: World,
    f: Frame,
    events: WorldEvent[],
  ) {
    const { time, dt, home, calm } = f;
    if (calm || events.some((e) => e.kind === 'respawn')) {
      effects = [];
      trace.length = 0;
      lean = brace = 0;
    }
    if (!calm) {
      for (const e of effects) e.age += dt;
      effects = effects.filter((e) => e.age < 1.1);
      for (const e of events) effects.push({ ...e, age: 0 });
    }
    for (const e of effects) pulse(items, e, f.view);
    const idle = Math.sin(time * 2.45);
    // Turn around the long axis for boosts. End-over-end flips would
    // swap the hair and the contact patch halfway through the jump.
    let turn = 0;
    let bank = 0;
    for (const e of effects) {
      if (e.kind !== 'double' && e.kind !== 'burst' && e.kind !== 'kick')
        continue;
      const arc = clamp(e.age / 0.54);
      turn += 1.12 * Math.sin(arc * tau) * (1 - arc);
      bank += 0.14 * Math.sin(arc * tau);
    }
    const flight = smooth((home - 0.075) / 0.74);
    const lift = Math.sin(flight * Math.PI);
    lean = calm
      ? 0
      : mix(lean, clamp(w.vx / 294, -1, 1), 1 - Math.exp(-dt * 12));
    // Reserve enough pixels to read the membrane and narrow stalk on a phone.
    const smallScreen = clamp((920 - f.view.width) / 266);
    const r = w.r * (1.78 + 0.29 * smallScreen);
    const free = calm ? 0 : 1 - smooth(home * 4);
    const strain = strainAt(
      w.body,
      // Aim still advances the clock for the release window. Never
      // interpolate between the last two live poses on a frozen frame.
      w.focus ? 1 : w.fraction,
      free,
      breeze(time),
    );
    const yaw = 0.04 + idle * 0.046 + 0.09 * lean + turn + flight * tau;
    const contact = w.swim ? 0 : nearGround(w);
    const pitch = 0.07 + (1 - contact) * clamp(w.vy / 2700, -0.2, 0.17);
    // A turn around the long axis also turns the direction of the pull.
    // Let the air stir the tip first, then the belly, even before play starts.
    const sway =
      strain.sway * Math.cos(yaw) + 0.33 * breeze(time - 0.11) * free;
    const tilt = w.dive ? 0.035 : w.swim ? 0.08 : w.rush ? 0.17 : 0.1;
    const roll = calm
      ? 0
      : clamp(sway + tilt * lean + bank + lift * 0.18, -0.49, 0.49);
    // Rock around the plump base on a ledge. In flight the pivot moves
    // up to the centre of mass so swinging never steers an airborne jump.
    const rock = clamp(Math.sin(roll) + strain.shear, -0.5, 0.5);
    const shift = r * mix(0.15, 0.63, contact) * rock;
    const grip = w.wall >= 0 ? w.wallPower : 0;
    brace = calm ? grip : mix(brace, grip, 1 - Math.exp(-dt * 18));
    const x = mix(w.x + shift - 7 * brace, hanging.x, flight) + lift * 43;
    const airOffset = 0.83;
    const offset =
      contact > 0
        ? mix(airOffset, groundOffset(pitch, yaw, roll, strain), contact)
        : airOffset;
    const y = mix(w.y - r * offset, hanging.y, flight) - lift * 28;
    // The camera carries this same membrane close to the lens on the
    // way up to the blossom. Its physical radius never changes.
    let radius = mix(r, hanging.r, flight) + lift ** 2 * 30;
    if (w.fall) radius *= smooth(w.fall / FALL_TIME);
    if (!calm && !w.won && !w.fall)
      ribbon(items, trace, w, time, x, y + 0.2 * r);
    if (w.ground >= 0 && !w.won) {
      items.push({
        image: 'shadow',
        x: w.x,
        y: w.y + 2,
        w: (r * 1.72) / Math.sqrt(strain.height),
        h: r * 0.52,
        alpha: 0.94,
      });
      light(items, w.x, w.y, r * 3.1, 0.42);
    }
    if (radius < 0.1) return;
    light(items, x, y, radius * 5.4, 0.71);
    light(items, x, y, radius * 3.1, 0.75);
    glow(
      items,
      x,
      y,
      radius,
      Math.max(
        lift * 0.9,
        w.charge && !w.thrown ? w.charge * 1.4 : 0,
        w.immune && !calm ? 0.32 + 0.3 * Math.sin(time * 28) : 0,
      ),
      time,
    );
    const size = radius * 2.56;
    const player: Sprite = {
      image: 'player',
      x,
      y,
      w: size,
      h: size,
      rotation: roll,
      fruit: {
        depth: 0.63 + lift * 0.26,
        vesicle: true,
        yaw,
        pitch,
        blink: 0,
        strain,
      },
    };
    const release = effects.findLast(
      (e) => (e.kind === 'sling' || e.kind === 'kick') && e.age < 0.16,
    );
    if (release) fibre(items, player, release, 1, release.age / 0.16);
    if (w.glide) {
      const tip = stalk(player);
      const ax = mix(x, tip.x, 0.26),
        ay = Math.min(y - r * 1.37, tip.y - r * 0.45);
      items.push({
        image: 'guide',
        x: ax,
        y: ay - 4,
        w: r * 2.53,
        h: r * 1.95,
        rotation: -0.2 + 0.061 * idle,
      });
      fibre(items, player, { x: ax - r * 0.56, y: ay + 1 }, 0.84);
    }
    if (w.wall >= 0)
      fibre(
        items,
        player,
        { x: w.x + w.r, y: w.y - 64 },
        0.68 + 0.32 * w.wallPower,
      );
    if (w.focus) fibre(items, player, w.focus, 1);
    items.push(player);
    return player;
  };
}
