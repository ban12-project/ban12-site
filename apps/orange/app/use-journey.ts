import { useEffect, useRef, useState } from 'react';
import { camera, clamp, ease, follow } from './camera';
import { startInk } from './ink';

export const chapters = [
  ['intro', '夔门初见'],
  ['poetry', '诗里橙园'],
  ['taste', '枝头风味'],
  ['film', '果肉到装箱'],
];

export function useJourney() {
  const stage = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  useEffect(() => {
    const root = stage.current;
    if (!root?.parentElement) return;
    const track = root.parentElement;
    const art = root.querySelector<HTMLElement>('.river-art');
    if (!art) return;
    // Keep per-frame properties out of the navigation, poem and shop controls.
    const css = art.style;
    const tree = art.querySelector<HTMLElement>('[data-pine]');
    const progress = root.querySelector<HTMLElement>('[data-progress]');
    const canvas = root.querySelector('canvas');
    const panels = root.querySelectorAll<HTMLElement>('[data-panel]');
    const passage = root.querySelector<HTMLButtonElement>('[data-passage]');
    const signature = passage?.querySelector<HTMLElement>('.seal');
    const lines = Array.from(
      root.querySelectorAll<HTMLElement>('[data-ink-line]'),
      (line) => ({ line, start: Number(line.dataset.inkLine) }),
    );
    const planes = root.querySelectorAll<HTMLElement>('[data-plane]');
    const hit = root.querySelector<HTMLButtonElement>('[data-fruit-target]');
    const questions = document.getElementById('questions');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const tall = matchMedia('(max-aspect-ratio: 1/1)');
    const state = {
      view: camera(0, 1, false, false),
      portrait: tall.matches,
      visible: true,
    };
    let dispose: (() => void) | undefined;
    let previousTravel = 0;
    let pinned: number | null = null;
    let raf = 0,
      position = 0,
      last = 0;
    // Stay in Li Bai's chapter while the boat crosses the gorge.
    const chapter = () =>
      !reduced.matches && position < 0.65 ? 0 : Math.round(position);
    const draw = (now: number) => {
      raf = 0;
      const height = root.clientHeight,
        width = root.clientWidth;
      if (!height || !width) return;
      const travel = track.clientHeight - height;
      let scroll = -track.getBoundingClientRect().top;
      // Preserve the scroll target, not the lagging camera, only while pinned.
      if (pinned !== null && travel > 0 && travel !== previousTravel) {
        window.scrollBy({ top: pinned * travel - scroll, behavior: 'instant' });
        scroll = -track.getBoundingClientRect().top;
      }
      previousTravel = travel;
      const fraction = clamp(scroll / Math.max(1, travel));
      pinned =
        travel > 0 && scroll >= -1 && scroll <= travel + 1 ? fraction : null;
      const goal = 2 * fraction;
      if (goal > 0.01 && !root.hasAttribute('data-orchard'))
        root.setAttribute('data-orchard', '');
      if (goal >= 0.65 && !root.hasAttribute('data-fruit'))
        root.setAttribute('data-fruit', '');
      const atGuide =
        questions && questions.getBoundingClientRect().top < height * 0.55;
      position =
        !last || reduced.matches || scroll > travel
          ? goal
          : follow(position, goal, now - last);
      last = now;
      if (position !== goal) raf = requestAnimationFrame(draw);
      const active = atGuide
        ? 4
        : scroll > travel + 0.45 * height
          ? 3
          : chapter();
      setPage(active);
      state.visible = scroll < track.clientHeight;
      if (!state.visible) return;
      const view = camera(
        position,
        width / height,
        tall.matches,
        reduced.matches,
      );
      state.view = view;
      const { gate, fruit, focus, pine, subject } = view;
      css.setProperty('--gate', String(gate));
      css.setProperty('--sail', String(view.sail));
      css.setProperty('--fruit', String(fruit));
      css.setProperty('--focus', String(focus));
      progress?.style.setProperty('--track', String((1 + position) / 3));
      if (tree)
        tree.style.transform = `translate(${(pine.tip - pine.width) * width}px, ${-pine.bottom * height}px) scale(${pine.zoom})`;
      css.setProperty(
        '--pine-alpha',
        String(reduced.matches ? 1 - gate : 1 - ease(0.32, 0.57, position)),
      );
      css.setProperty('--fruit-x', `${subject.x * 100}%`);
      css.setProperty('--fruit-y', `${subject.y * 100}%`);
      css.setProperty('--diameter', `${subject.diameter * height}px`);
      // Even a zero-radius filter can allocate a full-screen offscreen layer.
      art.toggleAttribute('data-focusing', focus > 0);
      css.setProperty('--blur', `${Math.min(height * 0.009, 9) * focus}px`);
      css.setProperty('--haze', String((1 - gate) * (0.16 + 0.84 * view.sail)));
      const disabled = active !== 2 || focus < 0.47;
      if (hit && hit.disabled !== disabled) hit.disabled = disabled;
      planes.forEach((plane, i) => {
        const [w, h, x, y] = view.frames[i];
        plane.style.transform = `scale(${1 / w},${1 / h}) translate(${-100 * x}%,${-100 * y}%)`;
      });
      // A soft edge moves with the same camera as the sail and painted hills.
      // Reversing the scroll retraces the writing without restarting a timer.
      if (passage) {
        const opacity = reduced.matches
          ? 0
          : ease(0.29, 0.36, position) * (1 - ease(0.55, 0.67, position));
        passage.style.visibility = opacity ? 'visible' : 'hidden';
        passage.style.opacity = String(opacity);
        const inert = opacity < 0.25;
        if (passage.inert !== inert) passage.inert = inert;
        if (signature)
          signature.style.opacity = String(ease(0.46, 0.51, position));
      }
      for (const { line, start } of lines) {
        const edge = 112 * ease(start, start + 0.11, position);
        line.style.maskImage =
          reduced.matches || edge === 112
            ? 'none'
            : `linear-gradient(90deg, black ${edge - 12}%, transparent ${edge}%)`;
      }
      panels.forEach((panel, i) => {
        const distance = position - i;
        // Hold back the next caption until the camera passes through the mist.
        const opacity = reduced.matches
          ? Number(i === Math.round(position))
          : (1 - ease(0.14, i === 0 ? 0.29 : 0.425, distance)) *
            ease(-0.35, -0.15, distance);
        const inert = active !== i || opacity < 0.1;
        if (panel.inert !== inert) panel.inert = inert;
        panel.style.opacity = String(opacity);
        panel.style.transform = reduced.matches
          ? 'none'
          : `translateY(${-distance * 12}svh) scale(${1 + clamp(distance) * 0.14})`;
      });
    };
    function update() {
      if (!raf) raf = requestAnimationFrame(draw);
    }
    function restart() {
      dispose?.();
      cancelAnimationFrame(raf);
      last = 0;
      state.portrait = tall.matches;
      draw(performance.now());
      if (canvas) dispose = startInk(canvas, state, reduced);
    }
    let touch: Touch | undefined;
    function begin(e: TouchEvent) {
      touch = e.touches.length === 1 ? e.touches[0] : undefined;
    }
    function swipe(e: TouchEvent) {
      if (!touch || e.touches.length) return;
      const dx = e.changedTouches[0].clientX - touch.clientX;
      const dy = e.changedTouches[0].clientY - touch.clientY;
      touch = undefined;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      const target = chapters[chapter() - Math.sign(dx)];
      if (target) document.getElementById(target[0])?.scrollIntoView();
    }
    restart();
    root.addEventListener('touchstart', begin, { passive: true });
    root.addEventListener('touchend', swipe, { passive: true });
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    reduced.addEventListener('change', restart);
    tall.addEventListener('change', restart);
    return () => {
      root.removeEventListener('touchstart', begin);
      root.removeEventListener('touchend', swipe);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      reduced.removeEventListener('change', restart);
      tall.removeEventListener('change', restart);
      cancelAnimationFrame(raf);
      dispose?.();
    };
  }, []);
  return { stage, page };
}
