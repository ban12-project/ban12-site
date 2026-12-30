import { hurt, regain, ringBell } from './abilities.ts';
import { impulse } from './elastic.ts';
import { pulseEncounter } from './encounter.ts';
import {
  bell,
  bubbles,
  chase,
  flowers,
  gates,
  goal,
  grounds,
  lanterns,
  platforms,
  pool,
  surface,
  thorns,
  vent,
  walls,
  winds,
} from './path.ts';
import {
  BREATH,
  event,
  FINAL,
  gateOpen,
  HEARTS,
  HZ,
  lose,
  type World,
  type WorldEvent,
} from './state.ts';

const DT = 1 / HZ;

export function contains(w: World, id: number) {
  const root = grounds[id],
    margin = w.r * 0.46;
  return w.x >= root.x - margin && w.x <= root.x + root.w + margin;
}

export function constrain(w: World, axis: number, events: WorldEvent[]) {
  let right = goal.x;
  for (const gate of gates) {
    if (!gateOpen(w, gate)) {
      right = gate.x - w.r;
      break;
    }
  }
  const left = platforms[0].x + w.r;
  if (w.x < left || w.x > right) {
    w.x = Math.max(left, Math.min(right, w.x));
    w.vx = 0;
    w.rush = 0;
  }
  const prev = w.wall;
  w.wall = -1;
  if (w.dash >= 0 || w.swim || w.kick) return;
  for (const [index, wall] of walls.entries()) {
    if (
      w.y <= wall.top ||
      w.y > wall.bottom ||
      w.previousX > wall.x ||
      w.x < wall.x - w.r
    )
      continue;
    w.x = wall.x - w.r;
    w.vx = 0;
    w.rush = 0;
    if (axis <= 0 || w.dive || w.ground >= 0) return;
    if (prev !== index) events.push(event(w, 'wall', index));
    w.wall = index;
    w.slung = w.boosted = false;
    regain(w);
    w.thrown = false;
    w.vy = w.held ? Math.min(w.vy, -228) : Math.min(w.vy, 90);
    return;
  }
}

export function inWind(w: World) {
  return winds.find(
    (column, i) =>
      (i !== 0 || w.vent) &&
      w.x >= column.x &&
      w.x <= column.x + column.w &&
      w.y >= column.top &&
      w.y <= column.bottom,
  );
}

function wet(w: World, events: WorldEvent[]) {
  w.rippleAge = 0;
  w.rippleX = w.x;
  events.push(event(w, 'splash', 0, { x: w.x, y: pool.top }));
}

function swimming(w: World, events: WorldEvent[]) {
  w.x = Math.max(pool.x + w.r, Math.min(pool.right - w.r, w.x));
  const target = w.held ? -349 : w.downHeld ? 314 : -124;
  w.vy += (target - w.vy) * 0.092;
  w.y = Math.min(pool.bottom, w.y + w.vy * DT);
  w.buffer = 0;
  if (w.y > pool.top + 48) {
    w.breath = Math.max(0, w.breath - DT);
    for (const b of bubbles)
      if (Math.hypot(w.x - b.x, w.y - w.r - b.y) < 41) {
        if (w.breath < BREATH - 0.3) events.push(event(w, 'breath', 0, b));
        w.breath = BREATH;
      }
    if (w.breath <= 0) lose(w, events);
  } else w.breath = BREATH;
  if (w.y > pool.top + w.r) return;
  w.y = pool.top + w.r;
  if (!w.held) {
    w.vy = 0;
    return;
  }
  w.swim = false;
  w.vy = -760;
  w.boosted = true;
  regain(w);
  impulse(w.body, 623, w.r);
  wet(w, events);
}

function touchdown(w: World, id: number, events: WorldEvent[]) {
  const root = grounds[id];
  impulse(w.body, -w.vy, w.r);
  w.y = root.y;
  w.vy = 0;
  if (w.dive) {
    events.push(event(w, 'slam', id), ...pulseEncounter(w.combat, w, 143, 2));
    if (
      !w.vent &&
      Math.abs(w.x - vent.x) <= 105 &&
      Math.abs(w.y - vent.y) < 8
    ) {
      w.vent = true;
      events.push(event(w, 'vent', id, vent));
    }
  }
  if (w.slung && !w.steering) w.vx = 0;
  w.slung = w.glide = w.boosted = w.thrown = false;
  w.ground = id;
  w.wall = -1;
  w.kick = w.coyote = 0;
  regain(w);
  w.spent.length = 0;
  events.push(event(w, 'land', id));
  if (root.chapter !== w.chapter) {
    w.chapter = root.chapter;
    if (!w.visited.includes(w.chapter)) w.visited.push(w.chapter);
  }
  if (
    id === w.checkpoint ||
    !platforms[id] ||
    id === 13 ||
    id === 14 ||
    (id > chase.checkpoint && id < 25)
  )
    return;
  w.checkpoint = id;
  events.push(event(w, 'checkpoint', id));
}

export function vertical(w: World, events: WorldEvent[]) {
  w.glide = false;
  if (w.swim) return swimming(w, events);
  if (w.ground >= 0) {
    if (contains(w, w.ground)) return;
    w.ground = -1;
    w.coyote = 14;
  } else if (w.coyote) w.coyote--;
  const before = w.y;
  const cut = !w.held && !w.boosted && !w.slung && w.vy > -505;
  const gravity = w.vy >= 0 ? 1950 : cut ? 3170 : 1490;
  const wind = w.held && !w.dive && inWind(w);
  if (w.rush) w.vy = 0;
  else if (w.wall >= 0) {
    if (w.held) {
      w.vy = Math.min(-228, w.vy + gravity * DT);
    } else {
      // The tip bites into the wall while the player leans into it. Lose
      // momentum over a few ticks, leaving it possible to stop just below a lip.
      w.vy = Math.abs(w.vy) < 0.1 ? 0 : w.vy * 0.64;
      const ready = w.wallPower === 1;
      w.wallPower = Math.min(1, w.wallPower + DT / 0.46);
      w.wallGrace = 12;
      if (!ready && w.wallPower === 1)
        events.push(event(w, 'charged', w.wall, { x: w.x + w.r, y: w.y - 41 }));
    }
    w.y += w.vy * DT;
    if (w.y <= walls[w.wall].top) {
      w.vy = -234;
      w.vx = 193;
      w.wall = -1;
      w.boosted = true;
    }
  } else if (wind) {
    w.glide = true;
    regain(w);
    w.vy = Math.max(-488, w.vy - 3160 * DT);
    w.y += w.vy * DT;
  } else {
    w.glide = w.held && !w.dive && w.vy >= 174;
    const cap = w.glide ? 174 : w.dive ? 1150 : 870;
    w.vy = Math.min(cap, w.vy);
    w.y += (w.vy + (gravity * DT) / 2) * DT;
    w.vy = Math.min(cap, w.vy + gravity * DT);
  }
  if (w.vy < 0) return;
  if (
    w.x >= pool.x &&
    w.x <= pool.right &&
    w.y >= pool.top + w.r &&
    before <= pool.bottom
  ) {
    w.swim = true;
    w.vy = Math.min(w.vy, 386);
    w.ground = -1;
    w.glide = w.dive = w.slung = w.thrown = false;
    w.spent.length = 0;
    regain(w);
    wet(w, events);
    return;
  }
  for (const root of grounds) {
    if (before > root.y || w.y < root.y || !contains(w, root.id)) continue;
    return touchdown(w, root.id, events);
  }
  // A low path behind the checkpoint may be a valid place to drop back
  // to. Allow it where the route doubles back, but don't pan into the void.
  const root = platforms[w.checkpoint];
  const next = platforms[w.checkpoint + (w.x < root.x ? -1 : 1)];
  let limit = Math.max(root.y + 307, (next?.y ?? root.y) + 98);
  if (w.x > 2220 && w.x < 2720) limit = Math.max(limit, -120);
  if (w.x > pool.x - 45 && w.x < pool.right + 45) limit = pool.bottom + 100;
  if (w.y > limit) lose(w, events);
}

export function tideStep(w: World, events: WorldEvent[]) {
  if (w.x >= surface.x && w.y < surface.y) {
    if (!w.broken || w.tide !== null) {
      w.broken = true;
      events.push(event(w, 'break'));
    }
    w.tide = null;
    return;
  }
  if (w.x < chase.start - 180 || w.checkpoint >= 25) {
    w.tide = null;
    return;
  }
  if (w.tide === null && w.x >= chase.start && w.x < surface.x) {
    w.tide = platforms[chase.checkpoint].y + 196;
    if (w.checkpoint !== chase.checkpoint && w.checkpoint < 25)
      w.checkpoint = chase.checkpoint;
    events.push(event(w, 'escape'));
  }
  if (w.tide === null) return;
  const gap = w.tide - w.y;
  w.tide -= Math.min(364, Math.max(61, 84 + (gap - 98) * 1.12)) * DT;
  if (w.y - w.r >= w.tide) lose(w, events);
}

export function discover(w: World, events: WorldEvent[]) {
  const y = w.y - w.r;
  if (!w.bell && Math.hypot(w.x - bell.x, y - bell.y) < 66) ringBell(w, events);
  for (const t of thorns) {
    if (
      w.x >= t.x - 3 &&
      w.x <= t.x + t.w + 3 &&
      w.y >= t.y - 20 &&
      w.y <= t.y + 12
    )
      hurt(w, events, -w.face);
  }
  for (const light of lanterns) {
    if (
      Math.abs(w.x - light.x) > 51 ||
      Math.abs(y - light.y) > 57 ||
      w.lit.includes(light.id)
    )
      continue;
    w.lit.push(light.id);
    w.health = Math.min(HEARTS, w.health + 1);
    events.push(event(w, 'heal', light.id, light));
  }
  for (const flower of flowers) {
    if (
      Math.abs(w.x - flower.x) > 44 ||
      w.collected.includes(flower.id) ||
      Math.hypot(w.x - flower.x, y - flower.y) > 44
    )
      continue;
    w.collected.push(flower.id);
    events.push(event(w, 'collect', flower.id, flower));
  }
  if (w.ground === FINAL && w.x >= goal.x) {
    w.vx = 0;
    w.won = true;
    events.push(event(w, 'win'));
  }
}
