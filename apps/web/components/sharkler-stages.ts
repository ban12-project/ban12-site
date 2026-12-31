export interface TransformationStage {
  id: number;
  progress: number;
  code: string;
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  subtitleEn: string;
}

// The wave-background Super Change in The Epic Christmas Battle, 33:24–33:31.
// Times are relative to the first close-up. Stage buttons seek to readable poses.
export const SUPER_CHANGE_SECONDS = 6.8;
export const SHARKLER_STAGES: readonly TransformationStage[] = [
  {
    id: 0,
    progress: 0,
    code: 'NORMAL',
    titleZh: '普通形态',
    titleEn: 'Normal mode',
    subtitleZh: '鲨头朝前，双鳍垂在身侧',
    subtitleEn: 'Shark hood forward, fins resting at the sides',
  },
  {
    id: 1,
    progress: 0.17,
    code: 'STAGE 01',
    titleZh: '抬臂起势',
    titleEn: 'Raise the arms',
    subtitleZh: '俯身抬臂，鲨头仍盖在肩上',
    subtitleEn: 'The arms lift while the shark hood stays over the shoulders',
  },
  {
    id: 2,
    progress: 0.29,
    code: 'STAGE 02',
    titleZh: '展鳍翻腿',
    titleEn: 'Open fins and turn shins',
    subtitleZh: '前臂从鳍下展开，两侧小腿甲错开翻转',
    subtitleEn:
      'Forearms swing out beneath the fins as the shin shells turn in succession',
  },
  {
    id: 3,
    progress: 0.44,
    code: 'STAGE 03',
    titleZh: '腿甲锁定',
    titleEn: 'Lock the greaves',
    subtitleZh: '红靴落正，银色大腿伸出，鲨头仍面向前方',
    subtitleEn:
      'The red toes face forward and silver thighs extend beneath the closed hood',
  },
  {
    id: 4,
    progress: 0.66,
    code: 'STAGE 04',
    titleZh: '翻罩露冠',
    titleEn: 'Fold back the hood',
    subtitleZh: '鲨吻向上翻过肩线，露出红冠与战斗面甲',
    subtitleEn:
      'The snout swings up behind the shoulders to uncover the red-crested helmet',
  },
  {
    id: 5,
    progress: 1,
    code: 'SUPER',
    titleZh: '超级变换形态',
    titleEn: 'Super mode',
    subtitleZh: '右臂举起收势，鲨壳背负，可单独放出小鲨鱼',
    subtitleEn:
      'Sharkler finishes his salute with the shark docked on his back',
  },
];
export type RendererBackendKind = 'webgpu' | 'webgl2' | 'initializing';

// Giant stock footage in BV1ib411A7aE, 03:29.16–03:40.40.
// The helmet, shield and fist inserts hold the assembled pose before the salute.
export const GIANT_CHANGE_SECONDS = 11.24;
const GIANT_BEATS = [
  { at: 0, zh: '普通形态 · 鲨鱼头罩', en: 'Normal mode · Shark cowling' },
  {
    at: 0.04,
    zh: '头罩与双鳍同时上抛',
    en: 'Cowling and both fins lift off together',
  },
  {
    at: 1.02,
    zh: '空手转身，举起右拳',
    en: 'Turn empty-handed and raise the right fist',
  },
  {
    at: 3.28,
    zh: '头罩落向左臂，双鳍旋回右拳',
    en: 'The shield returns left, both fins sweep back to the right fist',
  },
  {
    at: 4.23,
    zh: '鲨鱼盾就位，双刃在拳头上下合拢',
    en: 'Shield seated, blades joined above and below the fist',
  },
  {
    at: 7.98,
    zh: '持盾举刃收势',
    en: 'Raise the joined blade with the shield in guard',
  },
  {
    at: 11.24,
    zh: '战斗形态 · 鲨鳍双刃与鲨鱼盾',
    en: 'Battle mode · Fin blade and shark shield',
  },
];
export function giantBeat(progress: number) {
  const seconds = progress * GIANT_CHANGE_SECONDS;
  return GIANT_BEATS.findLast((beat) => seconds >= beat.at) ?? GIANT_BEATS[0];
}
