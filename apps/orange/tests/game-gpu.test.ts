import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { levels, readAtlas, sheets } from '../app/game/atlas.ts';
import { submissions } from '../app/game/submissions.ts';

test('atlas loading follows bytes even with a split WebP header and no usable content length', async () => {
  const file = readFileSync(
    new URL(`../public${sheets.basket.url}`, import.meta.url),
  );
  const half = Math.floor(file.length / 2);
  for (const headers of [
    new Headers({ 'content-length': String(file.length) }),
    new Headers(),
    new Headers({ 'content-encoding': 'br', 'content-length': '28' }),
  ]) {
    const fractions: number[] = [];
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(file.subarray(0, 5));
        controller.enqueue(file.subarray(5, half));
        controller.enqueue(file.subarray(half));
        controller.close();
      },
    });
    const atlas = await readAtlas(new Response(stream, { headers }), (p) =>
      fractions.push(p),
    );
    assert.deepEqual(fractions.slice(-2), [half / file.length, 1]);
    assert.ok(fractions.every((p, i) => p > (fractions[i - 1] ?? 0)));
    assert.deepEqual(Buffer.from(await atlas.arrayBuffer()), file);
  }
});

test('a dropped atlas stream never reports a completed download', async () => {
  let progress = 0;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(25));
    },
    pull(controller) {
      controller.error(new Error('disconnected'));
    },
  });
  const response = new Response(body, { headers: { 'content-length': '100' } });
  await assert.rejects(
    readAtlas(response, (p) => {
      progress = p;
    }),
    /disconnected/,
  );
  assert.equal(progress, 0.25);
});

test('WebP bundles have room for the full premultiplied texture pyramid', () => {
  for (const sheet of Object.values(sheets)) {
    const bytes = readFileSync(
      new URL(`../public${sheet.url}`, import.meta.url),
    );
    assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8X');
    const width = 1 + bytes.readUIntLE(24, 3),
      height = 1 + bytes.readUIntLE(27, 3);
    assert.ok(bytes[20] & 16, 'alpha channel');
    assert.equal(width, sheet.width * 1.5);
    assert.equal(height, sheet.height);
    const regions = levels(sheet);
    assert.equal(regions.length, 5);
    for (const [i, { x, y, w, h }] of regions.entries()) {
      assert.equal(w, sheet.width >> i);
      assert.equal(h, sheet.height >> i);
      assert.ok(x + w <= width && y + h <= height);
      for (const other of regions.slice(0, i))
        assert.ok(x >= other.x + other.w || y >= other.y + other.h);
    }
  }
});

test('GPU backpressure preserves the final view without blocking on intermediate frames', async () => {
  const controller = new AbortController();
  const queued: number[] = [];
  const complete: (() => void)[] = [];
  const draw = submissions(
    controller.signal,
    (_, v) => {
      queued.push(v.x);
      return new Promise((resolve) => complete.push(resolve));
    },
    () => assert.fail('unexpected loss'),
  );
  const post = (x: number) => draw([], { x, y: 0, width: 680, height: 844 });
  for (let i = 1; i <= 30; i++) post(i);
  assert.deepEqual(queued, [1, 2]);
  complete[0]();
  await Promise.resolve();
  assert.deepEqual(queued, [1, 2, 30]);
  post(31);
  controller.abort();
  complete[1]();
  complete[2]();
  await Promise.resolve();
  post(32);
  assert.deepEqual(queued, [1, 2, 30]);
});

test('A failed submission reports device loss and an unmounted surface never draws again', async () => {
  for (const immediate of [true, false]) {
    const controller = new AbortController();
    let attempts = 0;
    const draw = submissions(
      controller.signal,
      () => {
        attempts++;
        const error = new Error('device gone');
        if (immediate) throw error;
        return Promise.reject(error);
      },
      () => controller.abort(),
    );
    const view = { x: 0, y: 0, width: 640, height: 480 };
    draw([], view);
    await Promise.resolve();
    assert.equal(controller.signal.aborted, true);
    draw([], view);
    assert.equal(attempts, 1);
  }
});

test('Sustained dropped frames trim the GPU target and recovery waits for sustained headroom', async () => {
  const controller = new AbortController();
  const scales: number[] = [];
  const waiting: (() => void)[] = [];
  const draw = submissions(
    controller.signal,
    (_, view, scale) => {
      assert.equal(view.width, 1280);
      scales.push(scale);
      return new Promise((resolve) => waiting.push(resolve));
    },
    () => assert.fail('unexpected loss'),
  );
  const post = () => draw([], { x: 0, y: 0, width: 1280, height: 800 });
  const flush = async () => {
    while (waiting.length) {
      for (const resolve of waiting.splice(0)) resolve();
      await Promise.resolve();
    }
  };
  for (let n = 0; n < 60; n++) post();
  await flush();
  assert.deepEqual(scales, [1, 1, 0.84]);
  // Two occupied buffers with no dropped frames cannot trigger another
  // downshift. They also do not demonstrate headroom to increase quality.
  for (let i = 0; i < 240; i++) {
    post();
    post();
    await flush();
  }
  assert.equal(scales.at(-1), 0.84);
  for (let i = 0; i < 359; i++) {
    post();
    await flush();
  }
  assert.equal(scales.at(-1), 0.84);
  post();
  await flush();
  assert.equal(scales.at(-1), 1);
  controller.abort();
});
