import type { Nest } from './encounter.ts';

export type Point = { x: number; y: number };
type Landmark = Point & { id: number; chapter: number };
export type Platform = Landmark & { w: number };
export type Drop = Landmark & { surge: boolean };

export const regions = [
  '琥珀心室',
  '紫藤根井',
  '镜河水车',
  '蒸泉裂谷',
  '云上橙园',
];

// The spine is ordered by x so the camera can see past an approaching lip.
// Side paths have their own collision IDs, never automatic respawn points.
const route: [number, number, number][][] = [
  [
    [-285, 0, 545],
    [322, -43, 226],
    [624, -115, 194],
    [900, -75, 322],
    [1348, -232, 231],
    [1668, -195, 275],
  ],
  [
    [2050, -245, 315],
    [2458, -396, 204],
    [2720, -854, 308],
    [3118, -810, 144],
    [3490, -945, 314],
    [3936, -880, 214],
  ],
  [
    [4250, -820, 273],
    [4660, -533, 208],
    [5032, -684, 228],
    [5348, -888, 260],
    [5790, -1130, 206],
    [6135, -1295, 291],
  ],
  [
    [6574, -1232, 296],
    [7010, -1702, 194],
    [7290, -1782, 230],
    [7660, -2035, 188],
    [7910, -2170, 155],
    [8250, -2435, 210],
    [8620, -2710, 300],
  ],
  [
    [9150, -3130, 276],
    [9530, -3210, 188],
    [10070, -3472, 218],
    [10470, -3400, 255],
    [10904, -3730, 170],
    [11194, -3642, 307],
    [11650, -3760, 480],
    [12260, -3960, 440],
  ],
];

export const platforms: Platform[] = [];
export const chapterStarts: number[] = [];
for (const [chapter, roots] of route.entries()) {
  chapterStarts.push(platforms.length);
  for (const [x, y, w] of roots)
    platforms.push({ id: platforms.length, x, y, w, chapter });
}

const branches: [number, number, number, number][] = [
  [484, -322, 174, 0],
  [2494, -811, 164, 1],
  [2294, -953, 205, 1],
  [3216, -1067, 150, 1],
  [4732, -1032, 180, 2],
  [5108, -1070, 134, 2],
  [7016, -2029, 134, 3],
  [10508, -3906, 162, 4],
];
export const grounds: Platform[] = [
  ...platforms,
  ...branches.map(([x, y, w, chapter], i) => ({
    id: i + platforms.length,
    x,
    y,
    w,
    chapter,
  })),
];

function sites(points: [number, number, number][]) {
  return points.map(([x, y, chapter], id) => ({ x, y, chapter, id }));
}

export const flowers = sites([
  [520, -360, 0],
  [3310, -1108, 1],
  [4930, -402, 2],
  [7080, -2074, 3],
  [10564, -3948, 4],
]);
export const lanterns = sites([
  [112, -38, 0],
  [453, -84, 0],
  [735, -158, 0],
  [1070, -116, 0],
  [1850, -239, 0],
  [2130, -286, 1],
  [2588, -438, 1],
  [2830, -894, 1],
  [3170, -850, 1],
  [4016, -922, 1],
  [4380, -862, 2],
  [4760, -568, 2],
  [4822, -1073, 2],
  [5465, -929, 2],
  [6255, -1336, 2],
  [6645, -1274, 3],
  [7380, -1824, 3],
  [7966, -2212, 3],
  [8776, -2752, 3],
  [9250, -3172, 4],
  [10196, -3514, 4],
  [11036, -3772, 4],
  [11530, -3760, 4],
  [11728, -3802, 4],
]);
export const drops: Drop[] = sites([
  [1284, -216, 0],
  [3375, -956, 1],
  [4630, -985, 2],
  [5704, -1056, 2],
  [6046, -1280, 2],
  [7588, -1950, 3],
  [8155, -2375, 3],
  [8514, -2598, 3],
  [9002, -2898, 3],
  [9072, -3038, 3],
  [9984, -3438, 4],
  [10807, -3656, 4],
  [11588, -3808, 4],
  [12190, -3920, 4],
]).map((p) => ({ ...p, surge: p.id === 8 || p.id === 9 }));

export const nests: Nest[] = [
  { x: 1430, y: -354, hp: 2 },
  { x: 3775, y: -1090, hp: 1, bud: true },
  { x: 5104, y: -918, hp: 2 },
  { x: 6000, y: -1244, hp: 2 },
  { x: 10466, y: -3568, hp: 2 },
  { x: 11308, y: -3805, hp: 3 },
  { x: 12076, y: -3922, hp: 2, bud: true },
];
export const walls = [
  { x: 2720, top: -854, bottom: -315 },
  { x: 10904, top: -3730, bottom: -3310 },
];
export const thorns = [
  { x: 2220, y: -245, w: 84 },
  { x: 4046, y: -880, w: 66 },
  { x: 10582, y: -3400, w: 86 },
  { x: 11402, y: -3642, w: 70 },
];
// Aim for clear bark on the near side. Both an automatic landing and a
// restored checkpoint need to stay well away from a thorn cluster.
export function clearBark(root: Platform, x: number, fromLeft = true) {
  for (const thorn of thorns) {
    if (thorn.y !== root.y || x <= thorn.x - 28 || x >= thorn.x + thorn.w + 28)
      continue;
    const left = thorn.x - 54,
      right = thorn.x + thorn.w + 54;
    return (fromLeft || right > root.x + root.w - 22) && left > root.x + 22
      ? left
      : right;
  }
  return x;
}

export const bell = { x: 2410, y: -995 };
export const vent = { x: 6740, y: -1232 };
export const winds = [
  { x: 6835, w: 225, top: -1835, bottom: -1110 },
  { x: 9690, w: 282, top: -3595, bottom: -3000 },
];
export const pool = { x: 4450, right: 5410, top: -752, bottom: -354 };
export const bubbles = [
  { x: 4624, y: -624 },
  { x: 4980, y: -564 },
  { x: 5246, y: -605 },
];
export const gates = [
  { x: 2985, y: -854, foe: -1 },
  { x: 3710, y: -945, foe: 1 },
  { x: 11970, y: -3760, foe: 6 },
];
export const chase = { start: 7450, checkpoint: 20 };
export const surface: Point = { x: 9115, y: -3084 };
export const goal: Point = { x: 12520, y: -3960 };
