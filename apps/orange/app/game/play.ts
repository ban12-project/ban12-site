import { type Stage, WIN_TIME } from './depth';
import {
  createGame,
  type Game,
  type GameEvent,
  HEIGHT,
  LAUNCH,
  type Point,
  shoot,
  step,
  WIDTH,
} from './engine';
import { createRenderer, type Progress, type Renderer } from './renderer';
import { createScene } from './scene';
import { createSounds } from './sound';

export function scoreboard({
  level,
  phase,
  shots,
  remaining,
  total,
  score,
  combo,
  bestCombo,
  stars,
  bonus,
}: Game) {
  return {
    level,
    phase,
    shots,
    remaining,
    total,
    score,
    combo,
    bestCombo,
    stars,
    bonus,
  };
}
export type Scoreboard = ReturnType<typeof scoreboard>;
export type BoardStatus = 'loading' | 'ready' | 'failed' | 'lost';

type Hooks = {
  status(state: BoardStatus): void;
  progress: Progress;
  change(score: Scoreboard): void;
  win(score: Scoreboard): void;
  panel(name: 'pause' | 'result'): void;
};

// This is the only clock driving the game. Menus, tab changes and a Next.js
// Activity hide stop time, including the moving targets used by predict().
export function mountBoard(
  field: HTMLButtonElement,
  initial: Game,
  sound: boolean,
  hooks: Hooks,
) {
  const gpu = field.querySelector('canvas')!;
  const labels = field.querySelector<HTMLElement>('[data-points]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sounds = createSounds();
  const controller = new AbortController();
  const { signal } = controller;
  let game = initial;
  let renderer: Renderer | undefined;
  let loading = false;
  let scene = createScene(initial.time === 0);
  let aim: Point = { x: LAUNCH.x, y: 420 };
  let preview: Point | null = null;
  let pointer: number | null = null;
  let target = -1;
  let paused = false;
  let last = 0;
  let frame = 0;
  let settled = 0;
  let stage: Stage | undefined;
  const harvest = field.parentElement!.querySelector<HTMLElement>(
    'dl [data-icon="orange"]',
  )!;

  function measure(): Stage {
    const board = field.getBoundingClientRect();
    const surface = gpu.getBoundingClientRect();
    const icon = harvest.getBoundingClientRect();
    const sx = WIDTH / board.width;
    const sy = HEIGHT / board.height;
    return {
      x: (board.left - surface.left) * sx,
      y: (board.top - surface.top) * sy,
      width: surface.width * sx,
      height: surface.height * sy,
      harvest: {
        x: (icon.left + icon.width / 2 - board.left) * sx,
        y: (icon.top + icon.height / 2 - board.top) * sy,
      },
    };
  }
  const resize = new ResizeObserver(() => {
    stage = undefined;
  });
  for (const element of [field, gpu, harvest, harvest.closest('dl')!])
    resize.observe(element);

  function float(event: GameEvent) {
    const caught = event.kind === 'catch';
    if (!caught && event.kind !== 'orange') return;
    const span = document.createElement('span');
    span.textContent = caught ? '接住了 +1' : `+${event.points}`;
    span.dataset.kind = event.kind;
    const margin = caught ? 92 : 46;
    span.style.left = `${(Math.min(WIDTH - margin, Math.max(margin, event.x)) / WIDTH) * 100}%`;
    span.style.top = `${((event.y - (caught ? 46 : 18)) / HEIGHT) * 100}%`;
    labels.append(span);
    const animation = span.animate(
      reduced.matches
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { opacity: 0, transform: 'translate(-50%,-20%) scale(.65)' },
            {
              offset: 0.14,
              opacity: 1,
              transform: 'translate(-50%,-75%) scale(1.12)',
            },
            { offset: 0.62, opacity: 1, transform: 'translate(-50%,-120%)' },
            { opacity: 0, transform: 'translate(-50%,-180%) scale(.93)' },
          ],
      { duration: 860, easing: 'ease-out' },
    );
    animation.onfinish = () => span.remove();
  }

  function finished() {
    return game.phase === 'won' || game.phase === 'lost';
  }

  function request() {
    if (!frame && renderer && !document.hidden && !paused && !signal.aborted)
      frame = requestAnimationFrame(tick);
  }

  function paint(dt: number, events: GameEvent[]) {
    stage ??= measure();
    renderer?.draw(
      scene.paint(
        game,
        aim,
        dt,
        events,
        reduced.matches,
        stage,
        pointer !== null,
      ),
      stage,
    );
  }

  function tick(now: number) {
    frame = 0;
    if (!renderer || paused || document.hidden) return;
    // Conserve power while the player is thinking. A drag, a live shot or
    // moving gates always follow the display refresh.
    const delta = last ? (now - last) / 1000 : 0;
    if (
      last &&
      delta < 0.031 &&
      !scene.active &&
      pointer === null &&
      game.phase === 'aim' &&
      !game.pegs.some((p) => p.moving)
    )
      return request();
    last = now;
    const dt = Math.min(0.08, delta);
    const events = step(game, dt);
    for (const event of events) {
      float(event);
      if (sound) sounds.play(event.kind, event.combo);
      if (event.kind === 'won') hooks.win(scoreboard(game));
    }
    if (events.length) hooks.change(scoreboard(game));
    paint(dt, events);
    if (!renderer) return;
    if (pointer !== null) preview = aim;
    if (finished()) {
      settled += dt;
      const delay = game.phase === 'won' ? WIN_TIME : 0.83;
      if (settled > (reduced.matches ? 0.18 : delay)) {
        hooks.panel('result');
        return;
      }
    }
    request();
  }

  function canShoot() {
    return renderer && !paused && game.phase === 'aim';
  }

  function launch() {
    if (!canShoot() || !shoot(game, aim)) return;
    if (sound) {
      sounds.unlock();
      sounds.play('throw');
    }
    target = -1;
    hooks.change(scoreboard(game));
    request();
  }

  function point(e: PointerEvent, releasing = false) {
    const rect = field.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * WIDTH) / rect.width;
    const y = ((e.clientY - rect.top) * HEIGHT) / rect.height;
    if (x < 0 || x > WIDTH || y < 0 || y > HEIGHT) return false;
    aim = { x, y: Math.max(LAUNCH.y + 15, y) };
    // Ignore the tiny shift from lifting a finger if the drag was already
    // drawn. A tap with no rendered preview always uses the release point.
    if (releasing && preview) {
      const distance = Math.hypot(aim.x - preview.x, aim.y - preview.y);
      if ((distance * rect.width) / WIDTH <= 2) aim = preview;
    }
    target = -1;
    return true;
  }

  field.addEventListener(
    'pointerdown',
    (e) => {
      if (!canShoot() || !e.isPrimary || e.button !== 0 || pointer !== null)
        return;
      if (sound) sounds.unlock();
      preview = null;
      pointer = e.pointerId;
      field.setPointerCapture(pointer);
      point(e);
    },
    { signal },
  );
  field.addEventListener(
    'pointermove',
    (e) => {
      if (
        canShoot() &&
        (pointer === e.pointerId ||
          (pointer === null && e.pointerType === 'mouse'))
      )
        point(e);
    },
    { signal },
  );
  field.addEventListener(
    'pointerup',
    (e) => {
      if (pointer !== e.pointerId) return;
      pointer = null;
      if (point(e, true)) launch();
    },
    { signal },
  );
  field.addEventListener(
    'lostpointercapture',
    (e) => {
      if (pointer === e.pointerId) pointer = null;
    },
    { signal },
  );
  field.addEventListener(
    'click',
    (e) => {
      // Keyboard or assistive technology activation has no pointer sequence.
      if (!e.detail) launch();
    },
    { signal },
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        !renderer ||
        paused ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.defaultPrevented
      )
        return;
      if (e.key === 'Escape' && !finished()) {
        // Otherwise the native dialog can receive the same Escape that opened it.
        e.preventDefault();
        if (pointer !== null) pointer = null;
        else if (!e.repeat) hooks.panel('pause');
        return;
      }
      if (!canShoot() || pointer !== null) return;
      if (e.key === ' ' || e.key === 'Enter') {
        if (
          e.target instanceof Element &&
          e.target.closest('button,a') &&
          e.target !== field
        )
          return;
        e.preventDefault();
        if (!e.repeat) launch();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const move = (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 2 : 10);
        aim = { x: Math.max(0, Math.min(WIDTH, aim.x + move)), y: aim.y };
        field.focus({ preventScroll: true });
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const fruit = game.pegs.filter((p) => p.kind === 'orange');
        const dir = e.key === 'ArrowUp' ? -1 : 1;
        target =
          target < 0
            ? dir === 1
              ? 0
              : fruit.length - 1
            : (target + dir + fruit.length) % fruit.length;
        const { x, y } = fruit[target];
        aim = { x, y };
        field.focus({ preventScroll: true });
      }
    },
    { signal },
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      last = 0;
      pointer = null;
      if (document.hidden) {
        if (renderer && !paused && game.phase === 'flying')
          hooks.panel('pause');
      } else request();
    },
    { signal },
  );

  // Keep the round, aim and scene clock intact. A retry can even resume a
  // ball in flight without consuming another shot or replaying a harvest.
  function release() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    stage = undefined;
    if (pointer !== null && field.hasPointerCapture(pointer))
      field.releasePointerCapture(pointer);
    pointer = null;
    preview = null;
    labels.replaceChildren();
    sounds.close();
    renderer?.dispose();
    renderer = undefined;
  }

  function load() {
    if (loading || renderer || signal.aborted) return;
    loading = true;
    hooks.status('loading');
    let active = true;
    function fail(reason: 'failed' | 'lost') {
      if (!active || signal.aborted) return;
      active = false;
      loading = false;
      release();
      hooks.status(reason);
    }
    void createRenderer(
      gpu,
      'basket',
      () => fail('lost'),
      signal,
      hooks.progress,
    ).then(
      (r) => {
        if (!active || signal.aborted) return r.dispose();
        renderer = r;
        loading = false;
        hooks.status('ready');
        if (paused && !document.hidden) paint(0, []);
        request();
      },
      () => fail('failed'),
    );
  }

  hooks.change(scoreboard(game));
  queueMicrotask(load);
  return {
    retry() {
      if (sound && game.phase === 'flying') sounds.unlock();
      load();
    },
    pause(stop: boolean) {
      paused = stop;
      stage = undefined;
      pointer = null;
      last = 0;
      if (!stop) request();
    },
    audio(enabled: boolean) {
      sound = enabled;
      if (sound) sounds.unlock();
      else sounds.close();
    },
    start(level: number) {
      game = createGame(level);
      scene = createScene(false);
      stage = undefined;
      labels.replaceChildren();
      target = -1;
      aim = { x: LAUNCH.x, y: 420 };
      settled = 0;
      last = 0;
      hooks.change(scoreboard(game));
      request();
    },
    dispose() {
      controller.abort();
      resize.disconnect();
      release();
      return { game, sound };
    },
  };
}
