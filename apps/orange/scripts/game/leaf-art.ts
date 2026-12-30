// A citrus leaf in a 160-unit square, shared by the water and launch path.
export const directions = {
  right: [[0, 0, 0, 1, 1]],
  up: [
    [33, 26, -42, 0.55, 0.55],
    [-6, -3, -90, 0.94, 0.94],
  ],
} as const;

export const sun = ['#53ab2d', '#a4e638', '#fbff79'];
export const shade = ['#146b36', '#32a741', '#b6ee32'];
const blade =
  'M-43 3 C-49 -24 -23 -45 4 -38 C28 -32 42 -10 72 -1 C40 10 24 38 -3 39 C-29 40 -47 23 -43 3Z';
const stalk =
  'M-70 12 Q-60 9 -56 -1 Q-52 -7 -42 -6 L-34 4 Q-44 14 -56 13 L-68 19 Q-75 19 -70 12Z';

type Paint = { d: string; fill: string; stroke?: string; width?: number };
export const leafArt: Paint[] = [
  { d: stalk, fill: '#81b637', stroke: '#134d36', width: 12 },
  { d: blade, fill: 'shade', stroke: '#124432', width: 12 },
  { d: stalk, fill: '#65922b', stroke: '#eaffaf', width: 5.5 },
  { d: blade, fill: 'shade', stroke: '#f4ffbf', width: 5.5 },
  {
    d: 'M-43 3 C-49 -24 -23 -45 4 -38 C28 -32 42 -10 72 -1 Q2 -8 -43 3Z',
    fill: 'sun',
  },
  { d: 'M-37 -15 C-25 -36 -1 -39 17 -28 Q-13 -34 -37 -15Z', fill: '#edff97' },
  {
    d: 'M-25 2 Q-18 -16 -4 -31 M-4 0 Q6 -17 18 -24 M18 -2 Q25 -12 34 -15 M-26 4 Q-19 21 -3 31 M-3 2 Q6 19 21 24 M23 0 Q28 9 37 13',
    fill: 'none',
    stroke: '#d4f67a',
    width: 2.4,
  },
  { d: 'M-67 14 Q-31 -12 69 -1 Q-23 -1 -67 17Z', fill: '#fff9a6' },
  { d: 'M27 -15 Q50 -5 71 -1 Q47 10 27 17 Q36 6 43 -1Z', fill: '#f6ff89' },
  { d: 'M-28 -15 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0Z', fill: '#1b794a' },
  {
    d: 'M-26 -17 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0Z',
    fill: '#74d990',
    stroke: '#ecffd3',
    width: 1.7,
  },
  {
    d: 'M-24 -19 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0Z M-21 -12 Q-15 -12 -14 -18 Q-14 -11 -21 -12Z',
    fill: '#fff',
  },
];
