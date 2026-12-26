import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  droplets,
  pose,
  sampleDrop,
  type Vector,
  writeDrops,
} from '../app/film/motion.ts';
import { duration, shots } from '../app/film-shots.ts';

function close(a: number, b: number, tolerance = 1e-6) {
  assert.ok(
    Math.abs(a - b) < tolerance,
    `${a} should be within ${tolerance} of ${b}`,
  );
}
function dot(a: Vector, b: Vector) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
test('The two cut faces meet without crossing and share a rigid skin at contact', () => {
  for (let frame = 0; frame <= 900; frame++) {
    const t = frame / 120;
    const {
      cutX,
      cutY,
      cutZ,
      centres: [right, left, depth],
    } = pose(t);
    for (const v of [cutX, cutY, cutZ]) close(dot(v, v), 1);
    close(dot(cutX, cutY), 0);
    close(dot(cutY, cutZ), 0);
    close(dot(cutZ, cutX), 0);
    if (t >= 5.24 && t < 6.59 && depth > -2) {
      // Projection of the two unit discs on the axis between their centres.
      assert.ok(right - left >= 2 * Math.hypot(cutZ[1], cutZ[2]));
    }
    if (t >= 6.59) assert.deepEqual([right, left, Math.abs(depth)], [0, 0, 0]);
  }
  const { cutX, cutY, cutZ } = pose(6.59);
  close(cutX[0], 0);
  close(cutY[0], 0);
  close(cutZ[0], -1);
  const final = pose(shots[2].start);
  close(final.cutX[1], 1);
  close(final.cutY[0], 1);
  close(final.cutZ[2], -1);
});

test('A juice droplet starts under the pulp and detaches without a position or velocity jump', () => {
  const h = 0.0001;
  for (const drop of droplets) {
    const { release, slide, origin, velocity } = drop;
    const begin = release - slide;
    assert.equal(sampleDrop(drop, begin - h), undefined);
    const wet = sampleDrop(drop, begin + h);
    const before = sampleDrop(drop, release - h);
    const after = sampleDrop(drop, release + h);
    assert.ok(wet && before && after);
    const { cutX, cutY, cutZ } = pose(begin + h);
    close(dot(wet.centre, cutZ), -drop.radius);
    close(Math.hypot(dot(wet.centre, cutX), dot(wet.centre, cutY)), 0.79);
    close(dot(origin, pose(release).cutZ), drop.lift);
    for (const i of [0, 1, 2]) {
      close((origin[i] - before.centre[i]) / h, velocity[i], 0.002);
      close((after.centre[i] - origin[i]) / h, velocity[i], 0.002);
    }
  }
});

test('After release drag and gravity turn the trajectories down without re-entering the fruit', () => {
  for (const drop of droplets) {
    let previousVelocity = Number.POSITIVE_INFINITY;
    let previousY = drop.origin[1];
    for (let i = 1; i <= 270; i++) {
      const t = drop.release + i / 60;
      const sample = sampleDrop(drop, t);
      assert.ok(sample);
      const { centre, radius, axis, stretch } = sample;
      const vy = (centre[1] - previousY) * 60;
      assert.ok(vy < previousVelocity);
      previousVelocity = vy;
      previousY = centre[1];
      close(dot(axis, axis), 1);
      close(
        (radius / Math.sqrt(stretch)) ** 2 * radius * stretch,
        drop.radius ** 3,
        1e-10,
      );
      if (i > 5) {
        const [right, left, depth] = pose(t).centres;
        const [x, y, z] = centre;
        const extent = radius * Math.max(stretch, 1 / Math.sqrt(stretch));
        assert.ok(Math.hypot(x - right, y, z) > 1 + extent);
        if (t >= 5.24 && t < 6.59)
          assert.ok(Math.hypot(x - left, y, z - depth) > 1 + extent);
      }
    }
    assert.ok(previousVelocity < 0);
  }
});

test('Reverse scroll and chapter jumps yield the same geometry and droplet buffer', () => {
  const state = (time: number) => {
    const floats = new Float32Array(8 * droplets.length);
    const count = writeDrops(floats, time);
    return [pose(time), count, ...floats.slice(0, 8 * count)];
  };
  const times = [
    0,
    4.77,
    5.03,
    5.45,
    6.27,
    6.59,
    7.12,
    7.5,
    ...shots.map((s) => s.still),
    duration,
  ];
  const first = times.map(state);
  for (let i = times.length - 1; i >= 0; i--)
    assert.deepEqual(state(times[i]), first[i]);
  assert.equal(first[0][1], 0);
  assert.equal(first[4][1], droplets.length);
});
