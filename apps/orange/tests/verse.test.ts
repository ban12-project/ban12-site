import assert from 'node:assert/strict';
import { test } from 'node:test';
import { focusAt, riverFrame, verseFrame } from '../app/fengjie/verse.ts';

test('each couplet has a reading pause, a moving interval and a new brush stroke', () => {
  const points = [
    { x: 25, y: 20, zoom: 1.5 },
    { x: 55, y: 70, zoom: 2 },
    { x: 75, y: 55, zoom: 1.25 },
    { x: 85, y: 85, zoom: 2 },
  ];
  for (const [i, point] of points.entries()) {
    assert.deepEqual(focusAt(points, i), point);
    assert.deepEqual(focusAt(points, i - 0.1), point);
    assert.deepEqual(focusAt(points, i + 0.1), point);
    assert.equal(verseFrame(i, points.length).ink, 1);
    if (i === 0) continue;
    const halfway = i - 0.5;
    const previous = points[i - 1];
    const spot = focusAt(points, halfway);
    assert.ok(Math.abs(spot.x - (previous.x + point.x) / 2) < 1e-6);
    assert.ok(spot.y < (previous.y + point.y) / 2);
    assert.equal(verseFrame(halfway - 0.01, points.length).active, i - 1);
    assert.equal(verseFrame(halfway, points.length).active, i);
    assert.equal(verseFrame(halfway, points.length).ink, 0);
  }
});

test('the panorama and boat move independently and retrace the same river on rewind', () => {
  const frames = Array.from({ length: 501 }, (_, i) => riverFrame(i / 100));
  assert.deepEqual(riverFrame(-1), frames[0]);
  assert.deepEqual(riverFrame(6), frames[500]);
  assert.equal(frames[0].pan, 0);
  assert.equal(frames[500].pan, 1);
  for (let i = 500; i > 0; i--) {
    const frame = riverFrame(i / 100);
    assert.deepEqual(frame, frames[i]);
    assert.ok(frame.pan >= frames[i - 1].pan);
    assert.ok(frame.boat > frames[i - 1].boat);
    assert.ok(frame.boat > 0.07 && frame.boat < 0.93);
    assert.ok(Math.abs(frame.lift) <= 1);
  }
});

test('the skiff crosses the gorge before the red sail takes over', () => {
  const beginning = riverFrame(0);
  assert.equal(beginning.descent, 0);
  const departure = riverFrame(1);
  assert.ok(departure.descent > 0.9);
  assert.equal(departure.reveal, 0);
  assert.equal(departure.sail, 0);
  const crossing = riverFrame(1.5);
  assert.equal(crossing.descent, 1);
  assert.ok(Math.abs(crossing.reveal - 0.5) < 1e-6);
  assert.equal(crossing.sail, 0);
  const grove = riverFrame(2);
  assert.equal(grove.reveal, 1);
  assert.equal(grove.sail, 1);
});
