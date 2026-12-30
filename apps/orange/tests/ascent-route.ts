import {
  advance,
  catchTarget,
  createWorld,
  goal,
  grounds,
  type Input,
  targetDrop,
} from '../app/game/ascent/world.ts';

// A route is built using only held keys and observations of an ordinary
// new game. The browser replays the transitions without any debug hooks.
const hz = 60;
type Jump = {
  from?: number;
  land?: number;
  fire?: boolean;
  double?: boolean;
  press?: number;
  stream?: boolean;
  wind?: boolean;
  hold?: number;
};
type Action = { keys: string; frames: number; input: Input };

export function route(explore: boolean) {
  const w = createWorld();
  const actions: Action[] = [];
  let last = '';
  function fail(label: string): never {
    throw new Error(
      `${label}, ground ${w.ground}, position (${Math.round(w.x)}, ${Math.round(w.y)})`,
    );
  }
  function step(keys = '') {
    // On the dry route the right thumb alternates between jump and spark.
    // Never require a third finger to attack during an airborne crossing.
    if (!explore && keys.includes('w')) keys = keys.replace('j', '');
    const move = Number(keys.includes('d')) - Number(keys.includes('a'));
    const jump = keys.includes('w'),
      down = keys.includes('s'),
      action = keys.includes('e'),
      fire = keys.includes('j');
    const input: Input = { move, jump, down, action, fire };
    if (w.grip && !down) {
      input.move = 0;
      input.pull = { ...w.grip, release: true };
    }
    if (down && (w.grip || (w.ground >= 0 && !jump && !last.includes('s')))) {
      input.pull = { aim: move, power: 0 };
      input.down = false;
      input.move = 0;
    }
    if (action && jump) input.aim = { x: move, y: -1 };
    const previous = actions.at(-1);
    if (
      previous &&
      last === keys &&
      !previous.input.pull?.release &&
      !input.pull?.release
    )
      previous.frames++;
    else actions.push({ keys, frames: 1, input });
    last = keys;
    advance(w, input, 1 / hz);
    if (w.fall) fail('fell');
  }
  function wait(frames: number, keys = '') {
    for (let i = 0; i < frames; i++) step(keys);
  }
  function until(
    check: () => boolean,
    keys: string | (() => string) = '',
    limit = 210,
    label = '',
  ) {
    for (let i = 0; i < limit; i++) {
      if (check()) return;
      step(typeof keys === 'function' ? keys() : keys);
    }
    fail(`timeout ${label}`);
  }
  function walk(x: number, keep = '', stop = false) {
    const dir = x > w.x ? 1 : -1;
    until(
      () => (w.x - x) * dir >= 0,
      (dir > 0 ? 'd' : 'a') + keep,
      300,
      `walk ${x}`,
    );
    if (stop) wait(10, keep);
  }
  function settled(id: number) {
    if (w.ground !== id) fail(`expected platform ${id}`);
  }
  function jump(
    id: number,
    {
      from,
      land,
      fire = false,
      double = false,
      press = 0.32,
      stream = false,
      wind = false,
      hold = 0.52,
    }: Jump = {},
  ) {
    const p = grounds[id],
      q = grounds[w.ground];
    if (!q) fail(`airborne before jump to ${id}`);
    const dir = p.x + p.w / 2 > w.x ? 1 : -1;
    const x = land ?? p.x + p.w * 0.45;
    const edge = from ?? (dir === 1 ? q.x + q.w - 52 : q.x + 48);
    if ((edge - w.x) * dir > 0) walk(edge, fire ? 'j' : '');
    let again = false,
      air = 0,
      streams = 0,
      used = 0;
    for (let i = 0; i < 252; i++) {
      const keys = Math.abs(x - w.x) <= 21 ? '' : x > w.x ? 'd' : 'a';
      let hop = i < Math.round(hz * hold) || wind;
      if (i >= Math.round(press * hz) - 2 && (double || stream) && !again) {
        hop = air++ >= 2 && (!stream || !!targetDrop(w));
        if (hop) {
          again = true;
          used = i;
        }
      }
      if (again && i <= used + Math.round(hz * 0.26)) hop = true;
      if (
        stream &&
        again &&
        w.spent.length > streams &&
        w.dash === -1 &&
        targetDrop(w)
      ) {
        streams = w.spent.length;
        again = false;
        air = 0;
      }
      step(keys + (fire ? 'j' : '') + (hop ? 'w' : ''));
      if (w.ground >= 0 || w.swim) break;
    }
    settled(id);
    step(fire ? 'j' : '');
  }
  function reflect(id: number) {
    for (let i = 0; i < 3 && w.combat.foes[id].hp; i++) {
      until(() => catchTarget(w)?.kind === 'seed', '', 240, 'approaching seed');
      // Give the player time to see the leaf light up. Catching on the very
      // first possible tick is unstable after milliseconds are quantised.
      wait(8);
      wait(23, 'e');
      step('');
      wait(42);
    }
    if (w.combat.foes[id].hp) fail('closed gate');
  }
  wait(36, 'sd');
  step('d');
  until(() => w.ground === 1);
  step('');
  jump(2);
  wait(12);
  if (explore) {
    jump(33, { land: 539, double: true, press: 0.38, hold: 0.63 });
    wait(19);
    jump(2);
  }
  jump(3);
  jump(4, { stream: true, fire: true });
  jump(5, { fire: true });
  jump(6, { land: 2140 });
  wait(12);

  // The bell is reachable from the rim or directly with a charged wall kick.
  jump(7, { from: 2192, double: true, press: 0.37, hold: 0.8, land: 2500 });
  wait(18);
  if (explore) {
    walk(2610);
    until(() => w.wall === 0 && w.y <= -716, 'dw');
    wait(38, 'd');
    wait(2);
    wait(42, 'w');
    until(() => w.ground === 35, 'w');
    step('');
  } else {
    jump(8, { wind: true, land: 2820 });
    wait(12);
    jump(34, { from: 2756 });
    jump(35, { land: 2409, double: true });
  }
  wait(18);
  jump(8, { from: 2468 });
  jump(9);
  wait(10);
  if (explore) {
    jump(36, { from: 3170, stream: true, land: 3310 });
    wait(14);
    jump(10);
  } else jump(10, { stream: true });
  wait(13);

  reflect(1);
  jump(11, { land: 3998 });
  wait(7);
  jump(12, { from: 4010, land: 4350 });
  wait(13);

  // Dive for the underwater blossom or stay dry on the overhead shortcut.
  if (explore) {
    walk(4604);
    until(() => w.swim, 'd');
    until(() => w.y > -413, 'ds');
    walk(4921, 's');
    wait(15);
    walk(5260, 'j');
    until(
      () => w.ground >= 0,
      () => (w.x < 5460 ? 'dw' : 'w'),
    );
    settled(15);
    step('');
  } else {
    jump(37, { stream: true, land: 4780 });
    jump(38, { fire: true, double: true });
    jump(15, { fire: true });
    wait(14);
  }
  jump(16, { from: 5500, stream: true, fire: true, land: 5860 });
  wait(10);
  jump(17, { stream: true, fire: true });
  jump(18);

  // Break the vent and ride the column. Catch our own lantern at the apex.
  walk(6718, '', true);
  wait(10, 'w');
  wait(23, 's');
  wait(12);
  jump(19, { wind: true, land: 7080 });
  wait(10);
  if (explore) {
    wait(41, 'j');
    wait(19, 'w');
    wait(4);
    wait(9, 'e');
    wait(22, 'ew');
    step('');
    wait(28);
    wait(26, 'w');
    until(() => w.ground >= 0);
    settled(39);
    wait(14);
  }
  jump(20, { land: 7370 });
  wait(9);

  // Stay ahead of the tide and chain both drops at the lip.
  jump(21, { stream: true });
  jump(22, { double: true });
  jump(23, { stream: true });
  jump(24, { stream: true });
  jump(25, { stream: true });
  wait(16);

  jump(26);
  jump(27, { wind: true, from: 9650, land: 10160 });
  wait(40, 'j');
  wait(18);
  jump(28, { fire: true, land: 10526 });
  wait(7);
  jump(29, { from: 10545, fire: true, wind: true, land: 10968 });
  wait(11);
  if (explore) {
    jump(40, {
      from: 10923,
      double: true,
      land: 10571,
      press: 0.36,
      hold: 1.23,
    });
    walk(10584, '', true);
    wait(19);
    jump(29);
  }
  jump(30, { fire: true, land: 11340 });
  wait(14);
  jump(31, { from: 11365, fire: true, stream: true, land: 11796 });
  wait(6);

  reflect(6);
  jump(32, { stream: true, land: 12381 });
  walk(goal.x);

  if (!w.won) fail('goal');
  return actions;
}
