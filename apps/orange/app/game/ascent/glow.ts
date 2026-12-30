import type { Sprite, View } from '../renderer';

export function visible(view: View, x: number, y: number, slack: number) {
  return (
    x + view.x > -slack &&
    x + view.x < view.width + slack &&
    y + view.y > -slack &&
    y + view.y < view.height + slack
  );
}

export function light(
  items: Sprite[],
  x: number,
  y: number,
  size: number,
  alpha: number,
  cool = false,
  front = false,
) {
  items.push({
    image: cool ? 'aqua' : 'firefly',
    x,
    y,
    w: size,
    h: size,
    alpha,
    front,
  });
}
