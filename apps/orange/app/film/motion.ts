// The camera tracks the centre of the fruit. Units are fruit radii and
// seconds of the slow-motion shot. Evaluating a time never advances a clock.
import { ease } from '../camera.ts';

export type Vector = [number, number, number];
const add = (a: Vector, b: Vector, k: number): Vector => [
  a[0] + k * b[0],
  a[1] + k * b[1],
  a[2] + k * b[2],
];
const scale = (a: Vector, k: number): Vector => [a[0] * k, a[1] * k, a[2] * k];
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

// Columns of the rotation from the material on the cut face to camera space.
// At the hand-off both the skin and the cut have completed the same turn.
export function pose(t: number) {
  const turn = ease(5.69, 6.59, t);
  const yaw =
    mix(-0.53 + 1.45 * ease(0, 7.2, t), Math.PI / 2, turn) +
    (Math.PI / 2) * ease(6.59, 7.48, t);
  const pitch = (0.72 - 0.41 * ease(1.3, 6.15, t)) * (1 - turn);
  const roll = mix(
    -0.45 + 0.14 * t + 1.03 * ease(4.14, 5.89, t),
    Math.PI / 2,
    ease(5.8, 7.48, t),
  );
  const a = Math.sin(yaw),
    b = Math.cos(yaw);
  const s = Math.sin(pitch),
    c = Math.cos(pitch);
  const x: Vector = [b, -a * s, a * c];
  const y: Vector = [0, c, s];
  const cutZ: Vector = [-a, -b * s, b * c];
  const cutX = add(scale(x, Math.cos(roll)), y, Math.sin(roll));
  const cutY = add(scale(y, Math.cos(roll)), x, -Math.sin(roll));
  // The two planes approach symmetrically. Each half projects cos(yaw)
  // towards the other, so the gap can narrow without the rinds overlapping.
  const right = 0.36 * ease(5.56, 6.03, t) * (1 - ease(6.03, 6.59, t));
  const gap = 0.24 * (1 - ease(6.22, 6.59, t));
  const left = mix(0.34, right - 2 * b - gap, ease(5.24, 5.95, t));
  const depth = -3.35 * (1 - ease(5.67, 6.32, t));
  const centres = [right, turn === 1 ? 0 : left, depth];
  return { cutX, cutY, cutZ, centres };
}

type Source = {
  angle: number;
  release: number;
  slide: number;
  radius: number;
  lift: number;
};

// A small patch of juice moves from the vesicles towards the lip. It starts
// below the surface so the visible meniscus grows out of the actual cut.
function attached(source: Source, t: number) {
  const { cutX, cutY, cutZ, centres } = pose(t);
  const u = Math.max(0, 1 + (t - source.release) / source.slide);
  const radial = add(
    scale(cutX, Math.cos(source.angle)),
    cutY,
    Math.sin(source.angle),
  );
  const r = 0.79 + 0.174 * u * u;
  const height = (source.radius + source.lift) * u * u - source.radius;
  const p = add(scale(radial, r), cutZ, height);
  p[0] += centres[0];
  return p;
}

function velocityAt(source: Source, t: number) {
  const h = 0.0001;
  return scale(
    add(attached(source, t + h), attached(source, t - h), -1),
    0.5 / h,
  );
}

// Separate threads of liquid, each with a leader and smaller satellites.
// Angles stay fixed in the material, even as the orange changes direction.
function thread(
  angle: number,
  start: number,
  slide: number,
  r: number,
  spread: number,
) {
  return [
    [0, 0, 1, 1, 1],
    [0.047, 0.008, 1.03, 0.58, 1.13],
    [0.095, -0.01, 1.14, 0.29, 0.97],
    [0.03, 0.056, 0.84, 0.39, 1.46],
    [0.116, -0.09, 0.91, 0.51, 1.31],
    [0.16, 0.12, 1.13, 0.25, 1.06],
    [0.12, -0.172, 0.73, 0.18, 1.28],
  ].map(([delay, offset, speed, size, lift], index) => {
    const source = {
      angle: angle + offset * spread,
      release: start + delay,
      slide: slide * speed,
      radius: r * size,
      lift: 0.022 * lift,
    };
    return {
      ...source,
      linked: index === 1 || index === 2,
      origin: attached(source, source.release),
      velocity: velocityAt(source, source.release),
    };
  });
}

export const droplets = [
  ...thread(2.27, 4.88, 0.285, 0.032, 1.14),
  ...thread(-0.37, 4.98, 0.184, 0.039, 0.93),
  ...thread(0.85, 5.1, 0.247, 0.035, 1.25),
  ...thread(3.44, 5.22, 0.28, 0.024, 0.81),
  ...thread(0.65, 5.39, 0.235, 0.019, 0.91),
];

// A 39 mm reference radius and 11x slow motion. The view is pitched
// 0.17 radians above the horizon, so world-down has a small depth component.
const acceleration = 9.81 / (0.039 * 11 ** 2);
const gravity: Vector = [
  0,
  -Math.cos(0.17) * acceleration,
  -Math.sin(0.17) * acceleration,
];

export function sampleDrop(drop: (typeof droplets)[number], t: number) {
  const dt = t - drop.release;
  if (dt < -drop.slide) return;
  const { radius } = drop;
  let centre: Vector, velocity: Vector;
  if (dt < 0) {
    centre = attached(drop, t);
    velocity = velocityAt(drop, t);
  } else {
    // Exact integration of dv/dt = gravity - drag * v. Small drops slow
    // down faster. Free flight keeps the wet patch's full angular velocity.
    const drag = 0.0026 / radius;
    const tau = -Math.expm1(-drag * dt) / drag;
    centre = add(
      add(drop.origin, drop.velocity, tau),
      gravity,
      (dt - tau) / drag,
    );
    velocity = add(scale(drop.velocity, 1 - drag * tau), gravity, tau);
  }
  const axis = scale(velocity, 1 / Math.max(1e-8, Math.hypot(...velocity)));
  const stretch =
    1 +
    0.76 *
      (dt < 0 ? ease(-0.13, 0, dt) : Math.exp(-dt * 6) * Math.cos(dt * 16));
  return { centre, radius, axis, stretch };
}

type Bead = NonNullable<ReturnType<typeof sampleDrop>>;

// As a ligament thins, the satellites extend along the line to the
// preceding drop. The minor axes contract in the shader. Releasing this
// constraint lets the surfaces pinch off without adding volume or particles.
function elongate(bead: Bead, head: Bead, dt: number) {
  const amount = ease(-0.145, -0.05, dt) * (1 - ease(0.012, 0.098, dt));
  if (amount <= 0) return;
  const delta = add(head.centre, bead.centre, -1);
  const d = Math.hypot(...delta);
  const aim = scale(delta, 1 / Math.max(1e-8, d));
  const axis = add(scale(bead.axis, 1 - amount), aim, amount);
  bead.axis = scale(axis, 1 / Math.max(1e-8, Math.hypot(...axis)));
  const reach = (d - head.radius * 0.67) / bead.radius;
  bead.stretch = mix(
    bead.stretch,
    Math.min(5.1, Math.max(bead.stretch, reach)),
    amount,
  );
}

export function writeDrops(data: Float32Array, t: number) {
  // All drops have cleared both view frusta before the camera cranes up.
  if (t < 4.5 || t >= 9.6) return 0;
  let count = 0;
  let previous: Bead | undefined;
  for (const drop of droplets) {
    const bead = sampleDrop(drop, t);
    if (bead && drop.linked && previous)
      elongate(bead, previous, t - drop.release);
    previous = bead;
    if (!bead) continue;
    const { centre, radius, axis, stretch } = bead;
    const index = count * 8;
    data.set(centre, index);
    data[index + 3] = radius;
    data.set(axis, index + 4);
    data[index + 7] = stretch;
    count++;
  }
  return count;
}
