import {
  createRenderer,
  type Progress,
  type Renderer,
  type Sprite,
  type View,
} from '../renderer';
import { createAudio } from './audio';
import { BREACH_TIME, createCamera, type Frame, RETURN_TIME } from './camera';
import { bindInputs } from './controls';
import type { Strain } from './elastic';
import { advice } from './guide';
import { createHero, hanging } from './hero';
import { landscape, realm, vista } from './landscape';
import { loadAdventure, saveAdventure } from './memory';
import { aim, stalk } from './sling';
import {
  advance,
  catchTarget,
  chapterStarts,
  createWorld,
  onScreen,
  platforms,
  respawn,
  startChapter,
  targetDrop,
  type World,
  type WorldEvent,
} from './world';

export type Menu = 'pause' | 'help' | 'map' | 'restart' | 'detail';
export type Detail = {
  pitch: number;
  yaw: number;
  strain: Strain;
  combing: boolean;
};
type Session = ReturnType<typeof loadAdventure>;
export type Status = 'loading' | 'ready' | 'error' | 'lost' | 'unsupported';

export function hud(
  world: World,
  reached = 0,
  sound = true,
  started = false,
  final = false,
  storing = true,
) {
  return {
    chapter: realm(world),
    checkpoint: world.checkpoint,
    flowers: world.collected.length,
    health: world.health,
    world,
    hint: advice(world),
    swim: world.swim,
    breath: Math.ceil(world.breath * 4),
    aim: world.focus?.kind ?? null,
    catching: catchTarget(world)?.kind ?? null,
    escape: world.tide !== null,
    falls: world.falls,
    reached,
    sound,
    started,
    joined: world.won,
    final,
    storing,
  };
}
export type Hud = ReturnType<typeof hud>;

type Hooks = {
  update(status: Hud): void;
  loading(state: Status): void;
  progress: Progress;
  panel(menu: Menu): void;
};

export function mount(
  root: HTMLElement,
  previous: Session | undefined,
  hooks: Hooks,
) {
  const surface = root.querySelector('canvas')!;
  const scenery = root.querySelectorAll<HTMLElement>('[data-sky] span');
  const label = root.querySelector<HTMLElement>('[data-chapter-label]')!;
  const controller = new AbortController();
  const { signal } = controller;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const audio = createAudio();
  let { world: w, reached, sound } = previous ?? loadAdventure();
  let renderer: Renderer | undefined;
  let loading = false;
  let pendingInput = false;
  let paused = false;
  let storing = true;
  let started = !!(w.checkpoint || w.collected.length || w.falls || w.time);

  let breach = 1;
  let home = w.won ? 1 : 0;
  let animatedUntil = 0;
  let last: number | undefined;
  let frame = 0;
  let clock = 0;
  let aspect = 1;
  let view: View | undefined;
  let scene: Sprite[] = [];
  let player: Sprite | undefined;
  let camera = createCamera(w);
  let hero = createHero();
  let notice: WorldEvent[] = [];
  let finalAspect = 0;

  let previousHUD: Hud | undefined;
  const shown: Record<string, unknown> = {};
  function flag(name: string, value: string | number | boolean) {
    if (shown[name] === value) return;
    shown[name] = value;
    root.dataset[name] = String(value);
  }
  function update(force = true) {
    const status = hud(w, reached, sound, started, home >= 1, storing);
    const prev = previousHUD;
    if (
      !force &&
      prev &&
      status.hint === prev.hint &&
      status.health === prev.health &&
      status.swim === prev.swim &&
      status.breath === prev.breath &&
      status.catching === prev.catching &&
      status.aim === prev.aim &&
      status.escape === prev.escape &&
      status.final === prev.final &&
      status.chapter === prev.chapter
    )
      return;
    previousHUD = status;
    hooks.update(status);
  }
  function save() {
    reached = Math.max(reached, w.checkpoint);
    storing = saveAdventure(w, reached, sound);
    update();
  }
  function request() {
    if (!frame && renderer && !paused && !document.hidden && !signal.aborted)
      frame = requestAnimationFrame(tick);
  }
  function engage() {
    pendingInput = true;
    if (sound) audio.unlock();
    if (!started) {
      started = true;
      update();
    }
  }
  const inputs = bindInputs(
    root,
    signal,
    () =>
      view && renderer && !paused && !w.won && !document.hidden
        ? { view, world: w, player }
        : undefined,
    engage,
    () => hooks.panel('pause'),
    () => hooks.panel('map'),
  );

  // Effects share the simulation clock. The player keeps steering while the soil opens.
  function tick(now: number) {
    frame = 0;
    if (!renderer || paused || document.hidden || signal.aborted) return;
    const delta = last === undefined ? 0 : Math.max(0, (now - last) / 1000);
    const resting =
      w.ground >= 0 &&
      !w.grip &&
      !w.focus &&
      !w.orb &&
      !w.tide &&
      !w.combat.shots.length &&
      w.combat.foes.every((f) => !f.hp || f.phase === 'idle') &&
      !w.vx &&
      clock >= animatedUntil &&
      (!w.won || home >= 1) &&
      !notice.length;
    if (!pendingInput && resting && delta && delta < 0.031) return request();
    pendingInput = false;
    last = now;
    const dt = Math.min(0.08, delta);
    clock += dt;
    const reduced = calm.matches;
    const events = notice;
    notice = [];
    if (breach < 1) {
      breach = reduced ? 1 : Math.min(1, breach + dt / BREACH_TIME);
    }
    if (started && !w.won) events.push(...advance(w, inputs.read(w), dt));
    if (w.focus) clock -= dt;
    if (w.won) home = reduced ? 1 : Math.min(1, home + dt / RETURN_TIME);
    let changed = false;
    // Braking has no event. Keep drawing at the active rate until the
    // sweep and the pan have settled, not just until velocity reaches 0.
    if (events.length || (!reduced && (w.vx || w.grip)))
      animatedUntil = clock + 1.1;
    for (const event of events) {
      if (sound) audio.play(event);
      if (event.kind === 'break' && !reduced) breach = 0;
      if (event.kind === 'win') inputs.reset();
      if (
        [
          'collect',
          'checkpoint',
          'break',
          'fall',
          'win',
          'kill',
          'bell',
          'vent',
          'escape',
        ].includes(event.kind)
      )
        changed = true;
    }
    if (changed) save();
    else if (started) update(false);
    const pose = onScreen(w);
    view = camera(pose, w.focus ? 0 : dt, aspect, home, reduced);
    const shot: Frame = {
      view,
      time: reduced ? 0 : clock,
      dt: w.focus ? 0 : dt,
      breach,
      home,
      calm: reduced,
    };
    const items: Sprite[] = [];
    landscape(items, pose, shot);
    player = hero(items, pose, shot, events);
    if (!reduced)
      view.aura = {
        time: clock,
        chapter: realm(pose),
        heroX: player?.x ?? pose.x,
        heroY: player?.y ?? pose.y - pose.r,
        velocityX: pose.vx,
        home,
        power: w.grip?.power ?? (w.boosted || w.rush ? 1 : w.wallPower),
      };
    // Keep the camera steady on a high arc. Let the chapter name yield
    // to the tip and the gliding leaf, with room for one frame of travel.
    if (player && title) {
      const scale = height / view.height;
      const radius = (player.w / 2.56) * scale;
      const x = (view.x + player.x) * scale;
      const y = (view.y + player.y) * scale;
      const pad = radius * (w.glide ? 2.3 : 1.27) + (shown.high ? 17 : 7);
      flag(
        'high',
        y < title.bottom + pad && x + pad > title.left && x - pad < title.right,
      );
    }
    const landing = w.grip && player ? aim(items, w, player, shot) : undefined;
    flag('miss', landing === false);
    if (home >= 1 && finalAspect !== aspect) {
      finalAspect = aspect;
      root.style.setProperty(
        '--fruit-x',
        `${(100 * (view.x + hanging.x)) / view.width}%`,
      );
      root.style.setProperty(
        '--fruit-y',
        `${(100 * (view.y + hanging.y)) / view.height}%`,
      );
      root.style.setProperty(
        '--fruit-size',
        `${(220 * hanging.r) / view.width}vw`,
      );
    }
    scene = items;
    renderer.draw(scene, view);
    for (const [i, layer] of scenery.entries()) {
      const { alpha, x, y } = vista(i, w, shot);
      const opacity = String(Math.round(alpha * 1000) / 1000);
      if (layer.style.opacity !== opacity) layer.style.opacity = opacity;
      if (alpha) {
        const transform = `translate3d(${x.toFixed(3)}%,${y.toFixed(3)}%,0)`;
        if (layer.style.transform !== transform)
          layer.style.transform = transform;
      }
    }
    flag('stream', !!targetDrop(w));
    flag('wall', w.wall);
    flag('braced', w.wall >= 0 && w.wallPower === 1);
    flag('glide', w.glide);
    flag('orb', !!w.orb);
    flag('bell', w.bell);
    flag('vent', w.vent);
    if (shown.clearedCount !== w.combat.cleared.length) {
      shown.clearedCount = w.combat.cleared.length;
      flag('cleared', w.combat.cleared.join(','));
    }
    flag('lights', w.lit.length);
    flag('dive', w.dive);
    flag('grip', !!w.grip);
    flag('charged', w.grip?.power === 1);
    flag('slung', w.slung);
    flag('ground', w.ground);
    flag('breach', breach < 1);
    request();
  }

  let width = 0;
  let height = 0;
  let title: DOMRect;
  function resize() {
    width = root.clientWidth;
    height = root.clientHeight;
    title = label.getBoundingClientRect();
    aspect = Math.max(1, width) / Math.max(1, height);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  observer.observe(label);
  resize();
  // A menu, system gesture or lost GPU interrupts an input sequence. An old
  // release must not fire a lantern, launch a sling or reflect on resume.
  function cancelInput() {
    inputs.reset();
    w.grip = w.focus = null;
    w.charge = w.buffer = 0;
    w.held = w.fireHeld = w.actionHeld = w.downHeld = false;
    w.actionTap = w.downTap = w.fireTap = w.release = false;
  }
  function blur() {
    last = undefined;
    cancelInput();
    audio.pause();
    if (started && !w.won && !paused) hooks.panel('pause');
  }
  window.addEventListener('blur', blur, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      last = undefined;
      inputs.reset();
      if (document.hidden) blur();
      else {
        resize();
        request();
      }
    },
    { signal },
  );

  function lost(error?: unknown) {
    if (signal.aborted) return;
    const active = !!renderer;
    renderer = undefined;
    loading = false;
    cancelAnimationFrame(frame);
    frame = 0;
    last = undefined;
    cancelInput();
    if (started) save();
    audio.pause();
    const unavailable =
      !navigator.gpu ||
      (error instanceof Error &&
        'code' in error &&
        error.code === 'VGPU-RING1-UNSUPPORTED');
    hooks.loading(active ? 'lost' : unavailable ? 'unsupported' : 'error');
  }

  function load() {
    if (loading || renderer || signal.aborted) return;
    loading = true;
    hooks.loading('loading');
    void createRenderer(surface, 'ascent', lost, signal, hooks.progress).then(
      (r) => {
        if (signal.aborted) return r.dispose();
        renderer = r;
        hooks.loading('ready');
        if (view && scene.length) renderer.draw(scene, view);
        if (started && sound && !paused) audio.unlock();
        request();
      },
      lost,
    );
  }
  update();
  queueMicrotask(load);
  return {
    load,
    // Reuse the same device, mesh and shader. The paused world and its last
    // frame stay intact while the player turns the sac in the light.
    detail(sample?: Detail) {
      if (!renderer || !view) return;
      if (!sample) {
        renderer.draw(scene, view);
        return;
      }
      if (!width || !height) return;
      const r = Math.min(width * 0.33, height * 0.195, 285);
      const { yaw, strain } = sample;
      const rotation = strain.sway;
      const x = width / 2 + r * 0.55 * Math.sin(rotation);
      const y =
        height * 0.465 +
        r * (0.55 * (1 - Math.cos(rotation)) + 0.16 * (1 - strain.height));
      const size = r * 2.56;
      const grain: Sprite = {
        image: 'player',
        x,
        y,
        w: size,
        h: size,
        rotation,
        fruit: {
          yaw,
          pitch: sample.pitch,
          strain,
          vesicle: true,
          depth: 0.65,
          blink: 0,
        },
      };
      const tip = stalk(grain);
      const items: Sprite[] = [
        { image: 'firefly', x, y, w: r * 4, h: r * 3.8, alpha: 0.25 },
        grain,
      ];
      if (sample.combing)
        items.push({
          image: 'firefly',
          ...tip,
          w: r * 0.84,
          h: r * 0.84,
          alpha: 0.65,
        });
      renderer.draw(items, { x: 0, y: 0, width, height });
      return { ...tip, radius: r };
    },
    toggle() {
      sound = !sound;
      if (!sound) audio.pause();
      else if (!paused) audio.unlock();
      save();
    },
    pause(stop: boolean) {
      // Native dialogs restore focus to their opener. A jump after resuming
      // must not press the pause, map or sound button again.
      if (paused && !stop) root.focus({ preventScroll: true });
      paused = stop;
      cancelInput();
      last = undefined;
      if (paused) {
        audio.pause();
        update(false);
      } else {
        if (started && sound) audio.unlock();
        request();
      }
    },
    go(action: 'new' | 'retry' | number) {
      if (action === 'new') {
        w = createWorld({ visited: w.visited });
      } else if (action === 'retry') {
        notice = respawn(w);
      } else {
        const checkpoint = chapterStarts[action];
        if (!platforms[checkpoint] || !w.visited.includes(action)) return;
        w = startChapter(w, action);
      }
      started = action !== 'new';
      home = finalAspect = 0;
      delete shown.clearedCount;
      breach = 1;
      inputs.reset();
      camera = createCamera(w);
      hero = createHero();
      last = undefined;
      save();
      request();
    },
    dispose(): Session {
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      renderer?.dispose();
      audio.close();
      return { world: w, reached, sound };
    },
  };
}
