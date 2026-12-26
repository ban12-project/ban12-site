import { useLayoutEffect, useRef, useState } from 'react';
import { clamp } from '../camera';
import { useHydrated } from '../use-hydrated';
import { verseFrame } from './verse';

type Reading = {
  position: number;
  input: 'scroll' | 'pointer' | 'key';
  seen: number[];
};

export function useReading(count: number) {
  const ready = useHydrated();
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState<'lazy' | 'eager'>('lazy');
  const [reading, setReading] = useState<Reading>({
    position: 0,
    input: 'scroll',
    seen: [0],
  });
  const sought = useRef<number | null>(null);
  const pinned = useRef<number | null>(null);
  const landing = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const rail = track.current;
    const page = stage.current;
    if (!rail || !page) return;
    if (!ready) {
      // The browser may already have followed a fragment in the static text.
      // Only restore that exact landing, never a reader's later scroll position.
      const target = document.getElementById(location.hash.slice(1));
      if (
        target &&
        rail.contains(target) &&
        Math.abs(target.getBoundingClientRect().top) <= 1
      )
        landing.current = target;
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let travel = 0;
    let width = innerWidth;
    let lastFraction: number | undefined;
    function draw() {
      frame = 0;
      if (!rail || reduced.matches || travel <= 0) return;
      const bounds = rail.getBoundingClientRect();
      const fraction = clamp(-bounds.top / travel);
      pinned.current =
        bounds.height && bounds.top <= 1 && bounds.top >= -travel - 1
          ? fraction
          : null;
      // A fast jump can cross the entire picture between frames. Settle
      // on its boundary once, even when it has just gone out of view.
      if (
        !bounds.height ||
        (lastFraction === fraction && sought.current === null)
      )
        return;
      if (sought.current !== null && Math.abs(scrollY - sought.current) < 1)
        return;
      sought.current = null;
      lastFraction = fraction;
      const position = fraction * (count - 1);
      setReading((previous) => {
        if (position === previous.position) return previous;
        const active = Math.round(position);
        return {
          position,
          input: 'scroll',
          seen:
            previous.input === 'scroll' &&
            Math.round(previous.position) === active
              ? previous.seen
              : Array.from({ length: active + 1 }, (_, i) => i),
        };
      });
    }
    function update() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function measure() {
      if (!rail || !page) return;
      // Never pin a layout that cannot fit, e.g. enlarged system text.
      rail.toggleAttribute('data-flow', page.offsetHeight > innerHeight + 1);
      const previous = travel;
      travel = rail.clientHeight - page.offsetHeight;
      // Rotating the phone changes both the chapter's offset and the length
      // of each verse. Preserve the fraction only for the pinned picture.
      if (travel <= 0) {
        pinned.current = null;
        lastFraction = undefined;
      }
      if (
        pinned.current !== null &&
        previous > 0 &&
        (previous !== travel || width !== innerWidth)
      ) {
        window.scrollBy({
          top: rail.getBoundingClientRect().top + pinned.current * travel,
          behavior: 'instant',
        });
        if (sought.current !== null) sought.current = scrollY;
      }
      width = innerWidth;
      update();
    }
    function readAnchor() {
      if (!rail) return;
      const target = document.getElementById(location.hash.slice(1));
      if (!target || !rail.contains(target)) return;
      // A poem link brings this painting above the fold, even on a pinned track.
      setLoading('eager');
      if (travel > 0) return;
      const position = Number(target.dataset.step ?? 0);
      setReading({ position, seen: [position], input: 'key' });
    }
    // Start both layers before a scroll or history restoration reveals the painting.
    const nearby = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setLoading('eager');
        nearby.disconnect();
      },
      { rootMargin: '320px 0px' },
    );
    nearby.observe(page);
    const observer = new ResizeObserver(measure);
    observer.observe(page);
    measure();
    landing.current?.scrollIntoView({ behavior: 'instant' });
    landing.current = null;
    readAnchor();
    window.addEventListener('hashchange', readAnchor);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', measure);
    reduced.addEventListener('change', measure);
    return () => {
      cancelAnimationFrame(frame);
      nearby.disconnect();
      observer.disconnect();
      window.removeEventListener('hashchange', readAnchor);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', measure);
      reduced.removeEventListener('change', measure);
    };
  }, [count, ready]);

  function pick(index: number, pointer: boolean, restart = false) {
    const rail = track.current;
    const page = stage.current;
    if (rail && page) {
      const travel = rail.clientHeight - page.offsetHeight;
      const top = rail.getBoundingClientRect().top;
      // Only seek inside an already pinned scene. Never pull a partly visible
      // picture into view when the reader just wants to inspect it.
      if (travel > 0 && top <= 12 && top >= -travel - 12) {
        pinned.current = index / (count - 1);
        window.scrollBy({
          top: top + pinned.current * travel,
          behavior: 'instant',
        });
      }
      sought.current = window.scrollY;
    }
    setReading((last) => ({
      position: index,
      input: pointer ? 'pointer' : 'key',
      seen: restart
        ? [0]
        : last.seen.includes(index)
          ? last.seen
          : [...last.seen, index],
    }));
  }

  return {
    ready,
    track,
    stage,
    loading,
    ...reading,
    ...verseFrame(reading.position, count),
    pick,
  };
}
