// One unit of progress is the distance between two chapter anchors.
// Coordinates are viewport fractions, with the origin at the top left.
export const clamp = (x: number) => Math.max(0, Math.min(x, 1));
export function ease(from: number, to: number, x: number) {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
}

// Perspective projection of a plane as the eye travels toward it.
function magnification(distance: number, travel: number) {
  return distance / (distance - travel);
}

export function camera(
  progress: number,
  aspect: number,
  portrait: boolean,
  reduced: boolean,
) {
  const p = reduced ? Math.round(progress) : progress;
  const sail = reduced ? 0 : ease(0, 0.84, p);
  const gate = reduced ? Number(p >= 1) : ease(0.375, 0.86, p);
  const bank = reduced ? 0 : ease(0.93, 1.87, p);
  const fruit = reduced ? Number(p === 2) : ease(1.28, 1.61, p);
  const focus = reduced ? fruit : ease(1.41, 1.91, p);
  const close = reduced ? fruit : ease(1.19, 1.98, p);
  const turn = ease(0.14, 0.82, p);
  // Forward motion clears the near pine first, followed by the two walls.
  // The far plane moves least, keeping the vanishing point in view.
  const pineZoom = magnification(1.15, Math.min(sail, 0.77));
  const cliffZoom = magnification(1.8, sail);
  const farZoom = magnification(3.7, sail);
  const gateZoom = magnification(2.18, sail);
  const pineWidth = portrait ? 0.43 : 0.33;
  const pineTip = 0.49 + (pineWidth - 0.49 - 0.055 * turn) * pineZoom;
  const riverX = 0.49 + 0.033 * turn;
  const riverY = portrait ? 0.765 : 0.72;
  const sceneHeight = portrait ? 0.64 : Math.max(1, aspect / 1.777);
  const groveZoom = magnification(1.49, bank);
  const groveW = Math.min(1, aspect / (1.777 * sceneHeight)) / groveZoom;
  const groveH = 1 / sceneHeight / groveZoom;
  const windowAt = (w: number, h: number, x: number, y: number) =>
    [w, h, (1 - w) * x, (1 - h) * y] as const;

  // The isolated fruit's center and diameter in the transparent artwork.
  // Limit diameter by both axes so the fruit clears the copy and lower rail.
  const diameter = portrait
    ? Math.min(0.8 * aspect, 0.355)
    : Math.min(0.414 * aspect, 0.615);
  const scale = 0.19 + 0.81 * close;
  const side = (diameter * scale) / 0.7;
  const targetX = portrait ? 0.5 : 0.739;
  const targetY = portrait ? 0.662 : 0.517;
  const x = targetX + (portrait ? 0.19 : 0.082) * (1 - close);
  const y = targetY + (portrait ? 0.055 : 0.102) * (1 - close);
  const orangeW = aspect / side;
  const orangeH = 1 / side;
  return {
    sail,
    gate,
    bank,
    fruit,
    focus,
    close,
    pine: {
      width: pineWidth * pineZoom,
      zoom: pineZoom,
      tip: pineTip,
      bottom: -0.018 - 0.1 * (pineZoom - 1),
    },
    cliffZoom,
    farZoom,
    riverX,
    riverY,
    subject: { x, y, diameter: diameter * scale },
    frames: [
      windowAt(1 / gateZoom, 1 / gateZoom, riverX, riverY),
      windowAt(groveW, groveH, 0.54 + 0.225 * bank, portrait ? 1 : 0.725),
      [orangeW, orangeH, 0.516 - x * orangeW, 0.626 - y * orangeH] as const,
    ],
  };
}
export type Camera = ReturnType<typeof camera>;

// Short, frame-rate independent catch-up for coarse wheel and trackpad input.
// On a deep link, an orientation change or a very long jump, land immediately.
export function follow(current: number, goal: number, dt: number) {
  const diff = goal - current;
  if (Math.abs(diff) > 0.75 || Math.abs(diff) < 0.00025) return goal;
  // A wheel notch after an idle period starts with one frame of travel.
  const elapsed = dt > 200 ? 1000 / 60 : Math.max(0, dt);
  return current + diff * (1 - Math.exp(-elapsed / 65));
}
