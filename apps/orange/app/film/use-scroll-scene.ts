import { useEffect, useRef, useState } from 'react';
import { clamp, follow } from '../camera';
import { duration, shots } from '../film-shots';

type Draw = (time: number, moving: boolean) => void;

export function useScrollScene() {
  const track = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(0);
  const [live, setLive] = useState(false);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const section = track.current;
    const surface = canvas.current;
    const stage = surface?.parentElement;
    if (!section || !surface || !stage) return;
    const bars = stage.querySelectorAll<HTMLElement>('[data-fill]');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const saving = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection?.saveData;
    let request: Draw | undefined;
    let controller: AbortController | undefined;
    let near = false;
    let raf = 0,
      last = 0,
      position = 0,
      chapter = -1;
    let end = false;
    let pinned: number | null = null;
    let previousWidth = 0,
      previousTravel = 0;
    let redraw = true;

    function update() {
      if (near && !raf && !document.hidden) raf = requestAnimationFrame(paint);
    }
    function refresh() {
      redraw = true;
      last = 0;
      update();
    }
    function paint(now: number) {
      raf = 0;
      if (document.hidden || !section || !stage) return;
      const rect = section.getBoundingClientRect();
      const height = stage.clientHeight;
      const travel = section.clientHeight - height;
      let y = -rect.top;
      // Orientation changes alter both this track and the journey above it.
      // Restore the requested fraction even if the camera is still catching up.
      if (
        pinned !== null &&
        travel > 0 &&
        (previousWidth !== rect.width || previousTravel !== travel)
      ) {
        window.scrollBy({ top: travel * pinned - y, behavior: 'instant' });
        y = -section.getBoundingClientRect().top;
      }
      previousWidth = rect.width;
      previousTravel = travel;
      const goal = clamp(y / Math.max(1, travel));
      pinned = travel > 0 && y >= -1 && y <= travel + 1 ? goal : null;
      if (y <= -height || y >= section.clientHeight) {
        last = 0;
        redraw = true;
        return;
      }
      if (travel <= 0) return;

      const before = position;
      position =
        !last || !request
          ? goal
          : follow(position * shots.length, goal * shots.length, now - last) /
            shots.length;
      const moving = position !== goal;
      if (moving) update();
      if (!redraw && last && before === position && !moving) return;
      redraw = false;
      last = now;
      const time = duration * position;
      const reachedEnd = position >= 0.965;
      if (end !== reachedEnd) {
        end = reachedEnd;
        setAtEnd(end);
      }
      const next = shots.findLastIndex((shot) => time >= shot.start);
      if (next !== chapter) {
        chapter = next;
        setActive(next);
      }
      for (const [i, bar] of bars.entries()) {
        const start = shots[i].start;
        const end = shots[i + 1]?.start ?? duration;
        const fill = request
          ? clamp((time - start) / (end - start))
          : Number(i <= chapter);
        bar.style.transform = `scaleX(${fill})`;
      }
      request?.(time, moving);
    }
    function reset() {
      controller?.abort();
      controller = undefined;
      request = undefined;
      delete surface?.dataset.rendered;
      chapter = -1;
      for (const bar of bars) bar.style.removeProperty('transform');
      setLive(false);
    }
    function load() {
      if (!near || controller || !surface || !section) return;
      controller = new AbortController();
      const { signal } = controller;
      function stills() {
        if (signal.aborted) return;
        reset();
        section?.setAttribute('data-renderer', 'stills');
        refresh();
      }
      if (reduce.matches || saving || !navigator.gpu) {
        stills();
        return;
      }
      function ready() {
        if (signal.aborted) return;
        section?.setAttribute('data-renderer', 'webgpu');
        setLive(true);
      }
      section.dataset.renderer = 'loading';
      import('./browser')
        .then(({ openScene }) => openScene(surface, signal, ready, stills))
        .then((draw) => {
          if (signal.aborted) return;
          request = draw;
          refresh();
        })
        .catch(stills);
    }
    function preference() {
      reset();
      load();
      refresh();
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        if (near) {
          load();
          refresh();
        } else {
          pinned = null;
        }
      },
      { rootMargin: '80% 0px' },
    );
    const resize = new ResizeObserver(refresh);
    observer.observe(section);
    resize.observe(stage);
    if (location.hash === '#film' && window.scrollY === 0)
      section.scrollIntoView({ behavior: 'instant' });
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', refresh);
    document.addEventListener('visibilitychange', refresh);
    reduce.addEventListener('change', preference);
    refresh();
    return () => {
      controller?.abort();
      delete surface.dataset.rendered;
      observer.disconnect();
      resize.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', refresh);
      document.removeEventListener('visibilitychange', refresh);
      reduce.removeEventListener('change', preference);
    };
  }, []);

  function select(index: number) {
    const section = track.current;
    const stage = canvas.current?.parentElement;
    if (!section || !stage) return;
    const distance = section.clientHeight - stage.clientHeight;
    if (distance <= 0) {
      setActive(index);
      return;
    }
    window.scrollBy({
      top:
        section.getBoundingClientRect().top +
        (distance * shots[index].still) / duration,
      behavior: 'instant',
    });
  }
  return { track, canvas, active, select, live, atEnd };
}
