import assert from 'node:assert/strict';
import { test } from 'node:test';
import { camera, follow } from '../app/camera.ts';

const closeTo = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-6, `${a} should be close to ${b}`);
for (const [width, height] of [
  [320, 568],
  [360, 800],
  [390, 844],
  [430, 932],
  [768, 1024],
  [980, 980],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1080],
]) {
  const portrait = width <= height;
  const view = (p: number, reduced = false) =>
    camera(p, width / height, portrait, reduced);
  test(`Travel, layering and reverse path at ${width}x${height}`, () => {
    assert.deepEqual(view(0).frames[0], [1, 1, 0, 0]);
    assert.equal(view(0).cliffZoom, 1);
    assert.equal(view(0).farZoom, 1);
    assert.equal(view(0).gate, 0);
    assert.equal(view(1).gate, 1);
    assert.equal(view(1).fruit, 0);
    assert.equal(view(2).fruit, 1);
    assert.equal(view(2).focus, 1);
    const frames = Array.from({ length: 201 }, (_, i) => view(i / 100));
    for (let i = 200; i > 0; i--) {
      const f = view(i / 100),
        previous = frames[i - 1];
      assert.deepEqual(f, frames[i]);
      assert.ok(
        f.gate >= previous.gate &&
          f.focus >= previous.focus &&
          f.fruit >= previous.fruit,
      );
      assert.ok(f.subject.diameter >= previous.subject.diameter);
      assert.ok(f.frames.every((frame) => frame.every(Number.isFinite)));
      assert.ok(f.frames[0][0] <= previous.frames[0][0]);
      assert.ok(f.cliffZoom >= f.farZoom);
      assert.ok(f.pine.tip <= previous.pine.tip + 1e-6);
    }
    assert.ok(view(0.4).pine.width / view(0).pine.width > view(0.4).cliffZoom);
    assert.ok(view(0.4).cliffZoom > view(0.4).farZoom);
    assert.ok(view(1.5).fruit > view(1.5).focus);
    assert.deepEqual(view(0.38, true), view(0, true));
    assert.deepEqual(view(1.83, true), view(2, true));
  });
  test(`Fruit framing and hit area at ${width}x${height}`, () => {
    for (let i = 128; i <= 200; i++) {
      const { subject, frames } = view(i / 100);
      const [w, h, x, y] = frames[2];
      // Visible peel bounds measured on the 1254px square isolated fruit.
      const left = (0.166 - x) / w,
        right = (0.867 - x) / w;
      const top = (0.28 - y) / h,
        bottom = (0.977 - y) / h;
      assert.ok(
        left > 0 && right < 1 && top > 0 && bottom < 0.865,
        'peel clears frame and bottom controls',
      );
      assert.ok(
        portrait ? top > 0.47 : left > 0.51,
        'copy and peel stay separate',
      );
      closeTo((0.516 - x) / w, subject.x);
      closeTo((0.626 - y) / h, subject.y);
      closeTo((0.7 / w) * width, subject.diameter * height);
      closeTo((0.7 / h) * height, subject.diameter * height);
    }
    assert.ok(view(2).subject.diameter > view(1.4).subject.diameter * 2.5);
    closeTo(view(2).subject.x, portrait ? 0.5 : 0.739);
  });
}
test('Wheel easing is frame-rate independent, reversible and snaps to anchors', () => {
  function seek(hz: number) {
    let position = 0;
    for (let i = 0; i < hz / 5; i++)
      position = follow(position, 0.65, 1000 / hz);
    return position;
  }
  closeTo(seek(60), seek(120));
  let position = seek(60);
  assert.ok(position > 0.6 && position < 0.65);
  for (let i = 0; i < 90; i++) position = follow(position, 0, 1000 / 60);
  assert.equal(position, 0);
  assert.equal(follow(0, 2, 16), 2);
  closeTo(follow(1, 1.2, 400), follow(1, 1.2, 1000 / 60));
});
