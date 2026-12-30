import type { Renderer, Sprite, View } from './renderer';

// Let the simulation and camera run at display cadence even on a busy GPU.
// Keep at most two command buffers in flight and one *unencoded* snapshot.
// A last paused frame must still be shown if there are no more RAF callbacks.
export function submissions(
  signal: AbortSignal,
  render: (
    sprites: readonly Sprite[],
    view: View,
    scale: number,
  ) => Promise<void> | undefined,
  lost: () => void,
): Renderer['draw'] {
  // React to actual skipped images rather than to RAF frequency. A slow
  // display or our deliberate idle cap alone must never blur the scene.
  // One bad window can lower resolution. Six clear windows are needed to
  // try a higher one, and only when most frames finish before the next.
  const scales = [1, 0.84, 0.7, 0.6];
  let level = 0;
  let samples = 0;
  let skipped = 0;
  let clear = 0;
  let stable = 0;
  let pending = 0;
  let latest: { sprites: readonly Sprite[]; view: View } | undefined;
  function complete() {
    pending--;
    if (!latest || signal.aborted) return;
    const { sprites, view } = latest;
    latest = undefined;
    submit(sprites, view);
  }
  function submit(sprites: readonly Sprite[], view: View) {
    try {
      const done = render(sprites, view, scales[level]);
      if (!done) return;
      pending++;
      void done.then(complete, lost);
    } catch {
      lost();
    }
  }
  return (sprites, view) => {
    if (signal.aborted) return;
    if (!pending) clear++;
    if (latest) skipped++;
    if (++samples === 60) {
      if (skipped >= 8) level = Math.min(scales.length - 1, level + 1);
      stable = !skipped && clear >= 48 ? stable + 1 : 0;
      if (stable === 6) {
        level = Math.max(0, level - 1);
        stable = 0;
      }
      samples = skipped = clear = 0;
    }
    if (pending >= 2) latest = { sprites, view };
    else submit(sprites, view);
  };
}
