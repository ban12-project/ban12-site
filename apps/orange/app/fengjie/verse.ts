import { clamp, ease } from '../camera.ts';

// An integer is a resting place in the poem. Leave time on either side of
// each one to read, and move the lens in the middle of the interval.
export function verseFrame(position: number, count: number) {
  const step = Math.min(count - 1, Math.max(0, position));
  const from = Math.floor(step);
  const to = Math.min(from + 1, count - 1);
  const mix = ease(0.16, 0.84, step - from);
  const active = Math.round(step);
  return {
    active,
    from,
    to,
    mix,
    progress: step / (count - 1),
    ink: ease(-0.5, -0.04, step - active),
  };
}

// Follow the bend of the river rather than drawing straight lines between
// the birds, falling leaves, figure and wine cup.
export function focusAt(
  points: ReadonlyArray<{ x: number; y: number; zoom: number }>,
  position: number,
) {
  const { from, to, mix } = verseFrame(position, points.length);
  const a = points[from];
  const b = points[to];
  const arc = Math.sin(mix * Math.PI);
  return {
    x: a.x + (b.x - a.x) * mix,
    y: a.y + (b.y - a.y) * mix - arc * 5,
    zoom: a.zoom + (b.zoom - a.zoom) * mix - arc * 0.24,
  };
}

// Li Bai's painted skiff is part of the dawn scene. Follow the light from
// the citadel to the skiff, then uncover the next scroll from the right.
const shore = [0, 0.1, 0.41, 0.61, 0.9, 1];
export function riverFrame(position: number) {
  const progress = clamp(position / (shore.length - 1));
  const step = progress * (shore.length - 1);
  const i = Math.min(Math.floor(step), shore.length - 2);
  const pan = shore[i] + (shore[i + 1] - shore[i]) * ease(0, 1, step - i);
  return {
    descent: ease(0.06, 1.14, step),
    reveal: ease(1.16, 1.84, step),
    sail: ease(1.5, 1.86, step),
    pan,
    boat: 0.13 + progress * 0.71,
    lift: Math.sin(step * Math.PI * 2),
  };
}
