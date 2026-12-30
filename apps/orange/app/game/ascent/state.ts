import { createBody } from './elastic.ts';
import {
  type CombatEvent,
  createEncounter,
  type Encounter,
} from './encounter.ts';
import {
  chapterStarts,
  chase,
  clearBark,
  flowers,
  gates,
  goal,
  nests,
  type Point,
  platforms,
  surface,
} from './path.ts';

export const HZ = 120;
export const FALL_TIME = 0.3;
export const RUN = 294;
export const HEARTS = 3;
export const BREATH = 8;
export const FINAL = platforms.length - 1;

// Held flags describe continuous input. The corresponding taps survive a
// press + release between two render frames or between physics ticks.
export type Pull = { aim: number; power: number; release?: boolean };
export type Input = {
  move: number;
  jump: boolean;
  pressed?: boolean;
  pull?: Pull;
  down?: boolean;
  downPressed?: boolean;
  action?: boolean;
  actionPressed?: boolean;
  aim?: Point;
  fire?: boolean;
  firePressed?: boolean;
};
export type Grip = { origin: number; aim: number; power: number };
export type Focus = Point & {
  kind: 'seed' | 'drop' | 'orb' | 'moth';
  id: number;
  dx: number;
  dy: number;
  age: number;
};
export type Save = {
  version: 3;
  checkpoint: number;
  visited: number[];
  collected: number[];
  cleared: number[];
  bell: boolean;
  vent: boolean;
  broken: boolean;
  won: boolean;
  falls: number;
};

export type World = Omit<Save, 'cleared'> & {
  body: ReturnType<typeof createBody>;
  combat: Encounter;
  grip: Grip | null;
  release: boolean;
  slung: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  // World coordinates use the feet as the origin, combat uses the centre.
  readonly r: number;
  face: 1 | -1;
  steering: boolean;
  ground: number;
  chapter: number;
  airJump: boolean;
  dash: number;
  spent: number[];
  fall: number;
  time: number;
  fraction: number;
  previousX: number;
  previousY: number;
  held: boolean;
  buffer: number;
  coyote: number;
  recovery: number;
  boosted: boolean;
  wall: number;
  wallPower: number;
  wallGrace: number;
  kick: number;
  glide: boolean;
  dive: boolean;
  downHeld: boolean;
  downTap: boolean;
  swim: boolean;
  breath: number;
  rippleX: number;
  rippleAge: number;
  tide: number | null;
  health: number;
  immune: number;
  lit: number[];
  airDash: boolean;
  rush: number;
  recoil: number;
  focus: Focus | null;
  actionHeld: boolean;
  actionTap: boolean;
  fireTap: boolean;
  fireHeld: boolean;
  charge: number;
  thrown: boolean;
  orb: (Point & { vx: number; vy: number; life: number }) | null;
};

export type WorldEvent = Point & {
  id: number;
  kind:
    | CombatEvent['kind']
    | 'jump'
    | 'charged'
    | 'sling'
    | 'double'
    | 'dash'
    | 'burst'
    | 'land'
    | 'collect'
    | 'checkpoint'
    | 'break'
    | 'win'
    | 'fall'
    | 'respawn'
    | 'wall'
    | 'kick'
    | 'bell'
    | 'vent'
    | 'heal'
    | 'splash'
    | 'breath'
    | 'escape'
    | 'slam'
    | 'rush'
    | 'focus'
    | 'throw'
    | 'pulse'
    | 'draw';
};

export function event(
  w: World,
  kind: WorldEvent['kind'],
  id = w.checkpoint,
  { x, y }: Point = w,
): WorldEvent {
  return { kind, id, x, y };
}

function ids(value: unknown, max: number): number[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(value.filter((n) => Number.isInteger(n) && n >= 0 && n < max)),
  ];
}

export function createWorld(save?: unknown): World {
  const data = (save ?? {}) as Partial<Save>;
  const requested = data.checkpoint ?? 0;
  let id = Number.isInteger(requested) && platforms[requested] ? requested : 0;
  // In the river, always respawn in air. In the timed shaft, restart on
  // the sheltered bank instead of resuming inside a moving hazard.
  if (id === 13 || id === 14) id = 12;
  if (id > chase.checkpoint && id < chapterStarts[4]) id = chase.checkpoint;
  const root = platforms[id];
  const won = id === FINAL && data.won === true;
  const falls = data.falls ?? 0;
  const x = won ? goal.x : id ? clearBark(root, root.x + root.w * 0.45) : 0;
  const visited = ids(data.visited, chapterStarts.length);
  for (let c = 0; c <= root.chapter; c++)
    if (!visited.includes(c)) visited.push(c);
  const cleared = ids(data.cleared, nests.length);
  // A legitimate checkpoint beyond a lock always implies that lock is open.
  for (const gate of gates)
    if (gate.foe >= 0 && x > gate.x && !cleared.includes(gate.foe))
      cleared.push(gate.foe);
  return {
    version: 3,
    body: createBody(),
    combat: createEncounter(nests, cleared),
    grip: null,
    release: false,
    slung: false,
    x,
    y: root.y,
    previousX: x,
    previousY: root.y,
    vx: 0,
    vy: 0,
    r: 17,
    face: 1,
    steering: false,
    ground: id,
    checkpoint: id,
    chapter: root.chapter,
    visited,
    collected: ids(data.collected, flowers.length),
    bell: data.bell === true || x > gates[0].x,
    vent: data.vent === true || id >= 19,
    broken: data.broken === true || x > surface.x,
    won,
    falls: Number.isSafeInteger(falls) && falls > 0 ? falls : 0,
    airJump: true,
    dash: -1,
    spent: [],
    fall: 0,
    time: 0,
    fraction: 0,
    held: false,
    buffer: 0,
    coyote: 0,
    recovery: 0,
    boosted: false,
    wall: -1,
    wallPower: 0,
    wallGrace: 0,
    kick: 0,
    glide: false,
    dive: false,
    downHeld: false,
    downTap: false,
    swim: false,
    breath: BREATH,
    rippleAge: 2,
    rippleX: 0,
    tide: null,
    health: HEARTS,
    immune: 0,
    lit: [],
    airDash: true,
    rush: 0,
    recoil: 0,
    focus: null,
    actionHeld: false,
    actionTap: false,
    fireTap: false,
    fireHeld: false,
    charge: 0,
    thrown: false,
    orb: null,
  };
}

export function saveWorld(w: World): Save {
  const { checkpoint, collected, visited, bell, vent, broken, won, falls } = w;
  return {
    version: 3,
    checkpoint,
    collected: collected.slice(),
    visited: visited.slice(),
    cleared: w.combat.cleared.slice(),
    bell,
    vent,
    broken,
    won,
    falls,
  };
}

export function startChapter(w: World, chapter: number) {
  if (!w.visited.includes(chapter) || !Number.isInteger(chapter)) return w;
  return createWorld({
    ...saveWorld(w),
    checkpoint: chapterStarts[chapter],
    won: false,
  });
}

export function respawn(w: World): WorldEvent[] {
  const { time, fraction, held, actionHeld, downHeld, fireHeld } = w;
  Object.assign(w, createWorld({ ...saveWorld(w), won: false }), {
    time,
    fraction,
    held,
    actionHeld,
    downHeld,
    fireHeld,
    recovery: 24,
    immune: 1.35,
  });
  return [event(w, 'respawn')];
}

export function lose(w: World, events: WorldEvent[]) {
  if (w.fall || w.won) return;
  w.falls++;
  w.fall = FALL_TIME;
  w.vx = w.vy = 0;
  w.grip = w.focus = null;
  w.dash = -1;
  w.rush = 0;
  w.dive = w.glide = false;
  events.push(event(w, 'fall'));
}

export function gateOpen(w: World, gate: (typeof gates)[number]) {
  return gate.foe < 0 ? w.bell : !w.combat.foes[gate.foe].hp;
}
