import type { Sprite, View } from '../renderer';
import { stalk } from './sling.ts';
import {
  catchTarget,
  clearBark,
  flowers,
  goal,
  grounds,
  type Input,
  type Point,
  type Pull,
  platforms,
  thorns,
  type World,
} from './world.ts';

type Action = 'left' | 'right' | 'jump' | 'action' | 'fire' | 'down';
const codes: Record<string, Action> = {
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
  ArrowDown: 'down',
  KeyS: 'down',
  KeyJ: 'fire',
  KeyX: 'fire',
  KeyE: 'action',
  ShiftLeft: 'action',
  ShiftRight: 'action',
};

// A tap gives a destination for one hop. It supplies the very same move
// and jump inputs as the keys. Mid-air timing still belongs to the player.
export function createHop() {
  let mark: number | undefined;
  let lip: number | undefined;
  let pressed = false;
  function stop() {
    mark = lip = undefined;
    pressed = false;
  }

  function point(w: World, tap: Point) {
    if (w.fall || w.won) return;
    if (w.ground < 0) {
      pressed = true;
      return;
    }
    stop();
    const root = grounds[w.ground];
    const dir = tap.x < w.x ? -1 : 1;
    const edge = root.x + (dir > 0 ? root.w : 0);
    const close = grounds.find(
      (p) =>
        p !== root &&
        tap.x > p.x - 32 &&
        tap.x < p.x + p.w + 32 &&
        Math.abs(p.y - tap.y) < 96,
    );
    const next =
      close ??
      grounds
        .filter(
          (p) =>
            p !== root &&
            (p.x + p.w / 2 - edge) * dir > 0 &&
            Math.abs(root.y - p.y) < 480,
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x + a.w / 2 - edge, (a.y - root.y) * 0.74) -
            Math.hypot(b.x + b.w / 2 - edge, (b.y - root.y) * 0.74),
        )[0];
    if (
      next &&
      ((tap.x - edge) * dir > 0 || (close && close.y < root.y - 90))
    ) {
      // A deliberate tap on a blossom should land under that blossom, not
      // stop at the midpoint just outside collection or stream range.
      const flower =
        close &&
        flowers.find(
          (f) =>
            !w.collected.includes(f.id) &&
            Math.abs(f.y - close.y) < 54 &&
            Math.hypot(f.x - tap.x, f.y - tap.y) < 60,
        );
      mark = flower?.x ?? clearBark(next, next.x + next.w / 2, dir > 0);
      lip = (tap.x - edge) * dir > 0 ? edge - dir * 23 : w.x;
    } else {
      mark = Math.max(root.x + 9, Math.min(root.x + root.w - 9, tap.x));
      if (root.id === platforms.length - 1 && tap.x >= goal.x - 48) {
        mark = goal.x + 10;
        return;
      }
      const vertical = Math.abs(w.x - tap.x) < 65 && tap.y < w.y - 88;
      if (vertical || Math.abs(tap.x - w.x) < 20) {
        pressed = true;
        if (!vertical) mark = w.x;
      }
    }
    for (const thorn of thorns) {
      if (thorn.y !== root.y) continue;
      const danger = dir === 1 ? thorn.x : thorn.x + thorn.w;
      if ((danger - w.x) * dir < 0 || (mark - danger) * dir < 0) continue;
      const takeoff = danger - dir * 36;
      if (lip === undefined || (lip - takeoff) * dir > 0) lip = takeoff;
    }
  }

  function read(w: World): Input {
    if (w.fall || w.won) stop();
    const dx = mark === undefined ? 0 : mark - w.x;
    const stopping =
      (w.vx * Math.abs(w.vx)) / (2 * (w.ground >= 0 ? 3560 : 2100));
    const move =
      Math.abs(dx) > 6 && Math.abs(dx) - Math.sign(dx) * stopping > 6
        ? Math.sign(dx)
        : 0;
    if (
      lip !== undefined &&
      ((w.x - lip) * Math.sign(dx) >= 0 || w.ground < 0)
    ) {
      pressed = true;
      lip = undefined;
    }
    const fire = pressed;
    pressed = false;
    const jumping =
      fire ||
      (mark !== undefined && (w.ground < 0 || (w.held && w.buffer > 0)));
    if (!move && !jumping && w.ground >= 0) mark = undefined;
    return {
      move,
      jump: jumping,
      pressed: fire,
    };
  }
  return { read, point, stop };
}

export function bindInputs(
  root: HTMLElement,
  signal: AbortSignal,
  access: () => { world: World; view: View; player?: Sprite } | undefined,
  engage: () => void,
  pause: () => void,
  chart: () => void,
) {
  const hop = createHop();
  type Id = string | number;
  const held = new Map<Id, Action>();
  const taps = new Set<Action>();
  let nudge = 0;
  let jumpHeld = false;
  let grip: { id: Id; x: number; y: number; pull: Pull } | undefined;
  let release: Pull | undefined;
  let drag: { id: number; x: number; y: number } | undefined;
  let aim: Point | undefined;
  let keyedAim = false;
  const has = (key: string) => {
    for (const k of held.values()) if (k === key) return true;
    return false;
  };
  function update() {
    for (const el of root.querySelectorAll<HTMLButtonElement>('[data-control]'))
      el.dataset.held = String(
        has(el.dataset.control!) || (!!grip && el.dataset.control === 'down'),
      );
  }
  function reset() {
    held.clear();
    taps.clear();
    drag = grip = release = aim = undefined;
    keyedAim = jumpHeld = false;
    nudge = 0;
    hop.stop();
    update();
  }
  function hold(id: Id, x: number, y: number) {
    if (grip || has('jump')) return;
    hop.stop();
    taps.clear();
    release = undefined;
    nudge = 0;
    grip = { id, x, y, pull: { aim: 0, power: 0 } };
    engage();
    update();
  }
  function releaseGrip(id: Id, fire: boolean) {
    if (grip?.id !== id) return;
    if (fire) release = { ...grip.pull, release: true };
    grip = undefined;
    update();
  }
  function down(id: Id, action: Action, x = 0, y = 0) {
    const game = access();
    if (!game || held.has(id)) return;
    engage();
    hop.stop();
    if (
      action === 'down' &&
      !has('action') &&
      !game.world.focus &&
      game.world.ground >= 0 &&
      !has('jump')
    ) {
      hold(id, x, y);
      return;
    }
    if (action === 'action') {
      aim = undefined;
      keyedAim = false;
      if (typeof id === 'number') drag = { id, x, y };
    } else if (has('action') || game.world.focus) {
      if (action !== 'fire') keyedAim = true;
    } else if (action === 'jump' && grip) {
      releaseGrip(grip.id, true);
      held.set(id, action);
      update();
      return;
    }
    if (!has(action)) taps.add(action);
    if ((action === 'left' || action === 'right') && typeof id === 'number')
      nudge = action === 'right' ? 1 : -1;
    held.set(id, action);
    update();
  }
  function up(id: Id, valid = true) {
    if (!valid && held.get(id)) taps.delete(held.get(id)!);
    if (drag?.id === id) drag = undefined;
    releaseGrip(id, valid);
    if (held.delete(id)) update();
  }
  for (const name of [
    'lostpointercapture',
    'pointercancel',
    'pointerup',
  ] as const)
    root.addEventListener(name, (e) => up(e.pointerId, name === 'pointerup'), {
      signal,
    });
  root.addEventListener(
    'pointermove',
    (e) => {
      if (drag?.id === e.pointerId) {
        const x = e.clientX - drag.x,
          y = e.clientY - drag.y;
        if (Math.hypot(x, y) > 9) aim = { x, y };
        return;
      }
      if (!grip || grip.id !== e.pointerId) return;
      const dx = grip.x - e.clientX,
        dy = e.clientY - grip.y;
      const span = Math.max(48, Math.min(root.clientWidth * 0.16, 84));
      grip.pull = {
        aim: (Math.sign(dx) * Math.max(0, Math.abs(dx) - 7)) / (span - 7),
        power: Math.hypot(dx, Math.max(0, dy)) / span,
      };
    },
    { signal },
  );
  root.addEventListener(
    'click',
    (e) => {
      if (e.detail || !(e.target instanceof Element)) return;
      const action =
        e.target.closest<HTMLButtonElement>('[data-control]')?.dataset.control;
      if (action) {
        down(-1, action as Action);
        up(-1);
      }
    },
    { signal },
  );
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button || !(e.target instanceof Element)) return;
      const key = e.target.closest<HTMLButtonElement>('[data-control]');
      if (key) {
        e.preventDefault();
        key.setPointerCapture(e.pointerId);
        down(e.pointerId, key.dataset.control as Action, e.clientX, e.clientY);
        return;
      }
      if (grip || e.target.closest('button,a,dialog')) return;
      const game = access();
      if (!game) return;
      e.preventDefault();
      const box = root.getBoundingClientRect();
      const point = {
        x: ((e.clientX - box.left) / box.width) * game.view.width - game.view.x,
        y:
          ((e.clientY - box.top) / box.height) * game.view.height - game.view.y,
      };
      const w = game.world;
      const radius = Math.max(w.r * 2.1, (27 * game.view.width) / box.width);
      // Use the last displayed tip, including elastic lag and perspective.
      // A touch on the hair should pull the sac like a touch on its belly.
      const tip = w.ground >= 0 && game.player ? stalk(game.player) : undefined;
      const target = catchTarget(w);
      if (
        target &&
        Math.hypot(point.x - target.x, point.y - target.y) <= radius * 1.3
      ) {
        root.setPointerCapture(e.pointerId);
        down(e.pointerId, 'action', e.clientX, e.clientY);
      } else if (held.size || w.swim) {
        root.setPointerCapture(e.pointerId);
        down(e.pointerId, 'jump');
      } else if (
        w.ground >= 0 &&
        (Math.hypot(point.x - w.x, point.y - w.y + w.r) <= radius ||
          (tip &&
            Math.hypot(point.x - tip.x, point.y - tip.y) <= radius * 0.67))
      ) {
        root.setPointerCapture(e.pointerId);
        hold(e.pointerId, e.clientX, e.clientY);
      } else {
        engage();
        hop.point(w, point);
      }
    },
    { signal },
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (!access() || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented)
        return;
      if (e.key === 'Escape' || e.code === 'KeyM') {
        e.preventDefault();
        if (!e.repeat) (e.key === 'Escape' ? pause : chart)();
        return;
      }
      const action = codes[e.code];
      if (!action) return;
      if (
        e.code === 'Space' &&
        e.target instanceof Element &&
        e.target.closest('button:focus-visible,a:focus-visible')
      )
        return;
      e.preventDefault();
      if (!e.repeat) down(e.code, action);
    },
    { signal },
  );
  window.addEventListener('keyup', (e) => up(e.code), { signal });
  return {
    read(w: World): Input {
      const move = Number(has('right')) - Number(has('left'));
      const jump = has('jump');
      if (grip || release) {
        const shot = release;
        release = undefined;
        nudge = 0;
        jumpHeld = jump;
        taps.clear();
        if (shot && !w.grip) {
          if (w.ground >= 0) hop.point(w, { x: w.x, y: w.y });
          return hop.read(w);
        }
        if (grip && (typeof grip.id === 'string' || move)) grip.pull.aim = move;
        return { move: 0, jump, pull: shot ?? grip?.pull };
      }
      if (
        nudge &&
        !held.size &&
        !taps.has('jump') &&
        !taps.has('action') &&
        w.ground >= 0
      )
        hop.point(w, { x: w.x + nudge * 45, y: w.y });
      nudge = 0;
      const pressed = taps.has('jump') && (!jumpHeld || !jump);
      jumpHeld = jump;
      const down = has('down');
      if (keyedAim && (move || jump || down))
        aim = { x: move, y: Number(down) - Number(jump) };
      const manual =
        held.size ||
        pressed ||
        taps.has('down') ||
        taps.has('fire') ||
        taps.has('action') ||
        w.focus;
      const result = manual
        ? {
            move,
            jump,
            pressed,
            down,
            downPressed: taps.has('down'),
            action: has('action'),
            actionPressed: taps.has('action'),
            aim,
            fire: has('fire'),
            firePressed: taps.has('fire'),
          }
        : hop.read(w);
      taps.clear();
      if (!has('action')) {
        keyedAim = false;
        aim = undefined;
      }
      return result;
    },
    reset,
  };
}
