// Combat uses the same 120 Hz step as movement. All positions here are
// centres, including the player and the origin of a pulse.
const DT = 1 / 120;
export const GRAB_RANGE = 170;
const SPARK_SPEED = 600;
const RETURN_SPEED = 650;
const moth = { r: 23, range: 370, warn: 0.78, rest: 1.7, speed: 220 };
const bud = { r: 35, range: 415, warn: 0.68, rest: 1.26, speed: 246 };

type Point = { x: number; y: number };
export type Nest = Point & { hp: number; bud?: boolean };
export type Fighter = Point & {
  r: number;
  vy: number;
  face: 1 | -1;
  dashing?: boolean;
  immune?: boolean;
  fire?: boolean;
  reflect?: Point & { id: number };
};
export type Foe = Point & {
  id: number;
  r: number;
  hp: number;
  maxHp: number;
  bud: boolean;
  phase: 'idle' | 'warn' | 'rest' | 'dead';
  timer: number;
  aimX: number;
  aimY: number;
  flash: number;
  home: Point;
  patrol: number;
};
export type Shot = Point & {
  id: number;
  kind: 'seed' | 'spark' | 'return';
  source: number;
  target: number;
  r: number;
  vx: number;
  vy: number;
  life: number;
};
export type Encounter = {
  foes: Foe[];
  shots: Shot[];
  cleared: number[];
  cooldown: number;
  nextShot: number;
};
export type CombatEvent = Point & {
  kind:
    | 'warn'
    | 'spit'
    | 'fire'
    | 'reflect'
    | 'strike'
    | 'kill'
    | 'stomp'
    | 'hit'
    | 'shield';
  id: number;
  dx: number;
  dy: number;
};

export function createEncounter(
  places: readonly Nest[],
  cleared: readonly number[] = [],
): Encounter {
  const gone = new Set(cleared.filter((i) => Number.isInteger(i) && places[i]));
  const foes = places.map(
    ({ x, y, hp, bud: fixed }, id): Foe => ({
      id,
      x,
      y,
      home: { x, y },
      patrol: 0,
      r: fixed ? bud.r : moth.r,
      hp: gone.has(id) ? 0 : hp,
      maxHp: hp,
      bud: !!fixed,
      phase: gone.has(id) ? 'dead' : 'idle',
      timer: 0,
      aimX: -1,
      aimY: 0,
      flash: 0,
    }),
  );
  return { foes, shots: [], cleared: [...gone], cooldown: 0, nextShot: 0 };
}

type Events = CombatEvent[];
function emit(
  events: Events,
  kind: CombatEvent['kind'],
  at: Point,
  id: number,
  dx = 0,
  dy = 0,
) {
  events.push({ kind, x: at.x, y: at.y, id, dx, dy });
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function direction(x: number, y: number) {
  const length = Math.hypot(x, y);
  return length > 0 && Number.isFinite(length)
    ? { x: x / length, y: y / length }
    : { x: 0, y: -1 };
}

function countdown(t: number) {
  return t <= DT + 1e-9 ? 0 : t - DT;
}

export function nearestSeed(c: Encounter, p: Point): Shot | null {
  let best = null;
  let range = GRAB_RANGE;
  for (const shot of c.shots) {
    if (shot.kind !== 'seed') continue;
    const d = distance(shot, p);
    if (d > range) continue;
    best = shot;
    range = d;
  }
  return best;
}

export function returnAim(c: Encounter, shot: Shot): Point {
  const owner = c.foes[shot.source];
  return owner?.hp && distance(owner, shot) > 0
    ? direction(owner.x - shot.x, owner.y - shot.y)
    : direction(-shot.vx, -shot.vy);
}

function redirect(c: Encounter, shot: Shot, x: number, y: number) {
  // A tap sends the seed home. An aimed release can pick another enemy,
  // or send it into empty space to launch the player the opposite way.
  let aim = Math.hypot(x, y) > 0.001 ? direction(x, y) : returnAim(c, shot);
  let alignment = 0.91;
  let target = -1;
  for (const f of c.foes) {
    if (!f.hp || (f.id !== shot.source && distance(f, shot) > 540)) continue;
    const to = direction(f.x - shot.x, f.y - shot.y);
    const dot = aim.x * to.x + aim.y * to.y;
    if (dot > alignment || (dot === alignment && f.id === shot.source)) {
      target = f.id;
      alignment = dot;
    }
  }
  if (target >= 0) {
    const f = c.foes[target];
    aim = direction(f.x - shot.x, f.y - shot.y);
  }
  shot.kind = 'return';
  shot.target = target;
  shot.vx = RETURN_SPEED * aim.x;
  shot.vy = RETURN_SPEED * aim.y;
  shot.life = 1.1;
  return aim;
}

function hurt(c: Encounter, f: Foe, amount: number, events: Events) {
  f.flash = 0.14;
  f.hp = Math.max(0, f.hp - amount);
  if (f.hp) {
    emit(events, 'strike', f, f.id);
    return;
  }
  f.phase = 'dead';
  f.timer = 0;
  c.cleared.push(f.id);
  emit(events, 'kill', f, f.id);
}

export function pulseEncounter(
  c: Encounter,
  p: Point,
  radius: number,
  damage: number,
): CombatEvent[] {
  const events: Events = [];
  if (!(radius > 0)) return events;
  for (const f of c.foes) {
    if (f.hp && !f.bud && damage > 0 && distance(p, f) <= radius + f.r)
      hurt(c, f, damage, events);
  }
  // Only a deliberate catch generates recoil. A wave can turn back many
  // seeds without launching the player several times in a single tick.
  for (const s of c.shots) {
    if (s.kind === 'seed' && distance(p, s) <= radius + s.r)
      redirect(c, s, s.x - p.x, s.y - p.y);
  }
  return events;
}

function fire(c: Encounter, p: Fighter, events: Events) {
  let target: Foe | undefined;
  let best = Infinity;
  for (const f of c.foes) {
    if (!f.hp || f.phase === 'idle') continue;
    const d = distance(p, f);
    if (d > (f.bud ? bud.range : moth.range)) continue;
    // A bud is a fallback target so a spark can show its shield.
    if (target && f.bud && !target.bud) continue;
    if (target?.bud === f.bud && d >= best) continue;
    best = d;
    target = f;
  }
  const aim = target
    ? direction(target.x - p.x, target.y - p.y)
    : { x: p.face, y: 0 };
  const id = target?.id ?? -1;
  c.cooldown = 0.3;
  c.shots.push({
    id: c.nextShot++,
    kind: 'spark',
    source: -1,
    target: id,
    x: p.x,
    y: p.y,
    r: 6,
    vx: aim.x * SPARK_SPEED,
    vy: aim.y * SPARK_SPEED,
    life: target ? 0.95 : 0.36,
  });
  emit(events, 'fire', p, id, aim.x, aim.y);
}

function sentry(c: Encounter, f: Foe, p: Fighter, events: Events) {
  const rules = f.bud ? bud : moth;
  f.timer = countdown(f.timer);
  if (!f.bud && f.phase !== 'warn') {
    f.patrol += DT * (1.7 + (f.id % 3) * 0.25);
    f.x = f.home.x + 24 * Math.sin(f.patrol);
    f.y = f.home.y + 11 * Math.sin(1.6 * f.patrol);
  }
  if (f.phase === 'rest' && f.timer) return;
  // The final fifth of a second is committed, so a late sidestep works.
  const warning = f.phase === 'warn';
  if (distance(p, f) > rules.range + (warning ? 32 : 0)) {
    f.phase = 'idle';
    f.timer = 0;
    return;
  }
  if (!warning || f.timer > 0.2) {
    const aim = direction(p.x - f.x, p.y - f.y);
    f.aimX = aim.x;
    f.aimY = aim.y;
  }
  if (!warning) {
    f.phase = 'warn';
    f.timer = rules.warn;
    emit(events, 'warn', f, f.id, f.aimX, f.aimY);
    return;
  }
  if (f.timer) return;
  f.phase = 'rest';
  f.timer = rules.rest;
  const shot: Shot = {
    id: c.nextShot++,
    kind: 'seed',
    source: f.id,
    target: -1,
    x: f.x + f.aimX * f.r * 0.55,
    y: f.y + f.aimY * f.r * 0.55,
    r: 10,
    vx: rules.speed * f.aimX,
    vy: rules.speed * f.aimY,
    life: 2.7,
  };
  c.shots.push(shot);
  emit(events, 'spit', shot, f.id, f.aimX, f.aimY);
}

function hit(p: Fighter, from: Point, id: number, events: Events) {
  if (p.immune || p.dashing || events.some((e) => e.kind === 'hit')) return;
  const push = direction(p.x - from.x, p.y - from.y);
  emit(events, 'hit', p, id, push.x, push.y);
}

function touch(c: Encounter, f: Foe, p: Fighter, events: Events) {
  if (distance(p, f) > p.r + f.r) return;
  const stomp = !p.dashing && p.vy > 0 && f.y - p.y > (p.r + f.r) * 0.42;
  if (!stomp && !p.dashing) return hit(p, f, f.id, events);
  if (stomp) emit(events, 'stomp', f, f.id);
  if (!f.bud) hurt(c, f, f.hp, events);
  else if (!f.flash) {
    f.flash = 0.14;
    emit(events, 'shield', f, f.id);
  }
}

function fly(c: Encounter, s: Shot, p: Fighter, events: Events) {
  const target = c.foes[s.target];
  if (target?.hp) {
    const aim = direction(target.x - s.x, target.y - s.y);
    const speed = s.kind === 'spark' ? SPARK_SPEED : RETURN_SPEED;
    s.vx = aim.x * speed;
    s.vy = aim.y * speed;
  }
  s.x += s.vx * DT;
  s.y += s.vy * DT;
  s.life = countdown(s.life);
  if (s.kind === 'seed') {
    if (distance(p, s) <= p.r + s.r) {
      hit(p, s, s.source, events);
      return false;
    }
  } else {
    for (const f of c.foes) {
      if (!f.hp || distance(s, f) > s.r + f.r) continue;
      // A close catch can occur inside the muzzle. Do not let an outgoing
      // shot hit its source on the way out if the player deliberately
      // directed it elsewhere. A homeward reflection still hits immediately.
      if (
        s.kind === 'return' &&
        f.id === s.source &&
        s.target !== f.id &&
        (s.x - f.x) * s.vx + (s.y - f.y) * s.vy > 0
      )
        continue;
      if (f.bud && s.kind === 'spark') {
        f.flash = 0.1;
        emit(events, 'shield', f, f.id);
      } else {
        hurt(c, f, f.bud || s.kind === 'spark' ? 1 : f.hp, events);
      }
      return false;
    }
  }
  return s.life > 0;
}

export function stepEncounter(c: Encounter, p: Fighter): CombatEvent[] {
  const events: Events = [];
  c.cooldown = countdown(c.cooldown);
  const input = p.reflect;
  if (input) {
    const s = c.shots.find((shot) => shot.id === input.id);
    if (s?.kind === 'seed' && distance(p, s) <= GRAB_RANGE) {
      const aim = redirect(c, s, input.x, input.y);
      emit(events, 'reflect', s, s.source, aim.x, aim.y);
    }
  }
  for (const f of c.foes) {
    f.flash = countdown(f.flash);
    if (!f.hp) continue;
    touch(c, f, p, events);
    if (f.hp) sentry(c, f, p, events);
  }
  if (p.fire && !c.cooldown) fire(c, p, events);
  let write = 0;
  for (const s of c.shots) {
    if (fly(c, s, p, events)) c.shots[write++] = s;
  }
  c.shots.length = write;
  return events;
}
