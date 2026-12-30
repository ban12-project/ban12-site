type Point = [number, number, number];

export const sacColumns = 34;
export const sacRows = 36;

const halfWidth = 0.385;

// Cross sections from the reference, sampled along the long axis. Squared
// radii give the plump end a rounded cap even as the last ring closes.
const radii = [
  0, 0.041, 0.058, 0.081, 0.123, 0.187, 0.26, 0.309, 0.334, 0.356, 0.368, 0.374,
  0.381, 0.383, 0.377, 0.369, 0.348, 0.317, 0.282, 0.208, 0,
].map((x) => x * x);
const centers = [
  -0.045, -0.041, -0.039, -0.034, -0.022, -0.01, 0.015, 0.031, 0.04, 0.054,
  0.042, 0.045, 0.066, 0.068, 0.071, 0.073, 0.057, 0.052, 0.059, 0.065, 0.053,
];

function profile(values: number[], t: number) {
  const i = Math.min(values.length - 2, Math.floor(t));
  const f = t - i;
  const b = values[i];
  const c = values[i + 1];
  const a = values[i - 1] ?? 2 * b - c;
  const d = values[i + 2] ?? 2 * c - b;
  return (
    b +
    0.5 *
      f *
      (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
  );
}

export function vesicleProfile(h: number) {
  const t = Math.max(0, Math.min(20, 10 * (h + 1)));
  return {
    center: profile(centers, t) / halfWidth,
    width: Math.sqrt(Math.max(0, profile(radii, t))) / halfWidth,
  };
}

export function vesicle(u: number, v: number): Point {
  const angle = (2 * u - 1) * Math.PI;
  const h = Math.sin((v - 0.5) * Math.PI);
  const { center, width } = vesicleProfile(h);
  const fold =
    0.015 * Math.sin(5 * angle + 4 * h) +
    0.01 * Math.sin(8 * angle - 3 * h) +
    0.006 * Math.sin(3 * angle + 24 * h);
  const radius = width * (1 + fold);
  return [center + radius * Math.sin(angle), h, radius * Math.cos(angle)];
}

// The pale stalk is part of the membrane. Both here and in fruit.wgsl,
// integrate the unit tangent over two arcs. A turn shortens the projected
// height instead of stretching the hair sideways. Angles are from vertical.
function arc(start: number, end: number, length: number) {
  const h = (end - start) / 2;
  const mid = start + h;
  const reach = h ? (length * Math.sin(h)) / h : length;
  return [Math.sin(mid) * reach, Math.cos(mid) * reach];
}

export const restCurl = -1.04;

export function sacPoint([u, y, z]: Point, bend = 0, curl = restCurl): Point {
  const side = -u * halfWidth;
  const up = -y;
  const back = z * 0.88 * halfWidth;
  if (up <= 0.42) return [side, up, back];
  const root = Math.min(1, (up - 0.42) / 0.3);
  const end = Math.max(0, (up - 0.72) / 0.28);
  const angle = bend * root + end * (curl - bend);
  const a = arc(0, bend * root, 0.3 * root);
  const b = arc(bend, angle, 0.28 * end + 0.12 * end * end);
  return [
    a[0] + b[0] + side * Math.cos(angle),
    0.42 + a[1] + b[1] - side * Math.sin(angle),
    back,
  ];
}
