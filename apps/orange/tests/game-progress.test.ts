import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { levels } from '../app/game/levels.ts';
import { readBook, recordWin } from '../app/game/progress.ts';

function mockBook(t: TestContext, data: string | null) {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = {
    getItem() {
      return data;
    },
    setItem(_key: string, updated: string) {
      data = updated;
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: store,
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return store;
}

test('A stale tab can improve a score without clearing later levels or better stars', (t) => {
  mockBook(t, null);
  const first = recordWin([], { level: 0, score: 2200, stars: 3 });
  recordWin(first, { level: 1, score: 1800, stars: 1 });
  const newer = recordWin([], { level: 0, score: 2500, stars: 2 });
  assert.deepEqual(newer, [
    { score: 2500, stars: 3 },
    { score: 1800, stars: 1 },
  ]);
  assert.deepEqual(readBook(first), newer);
  assert.deepEqual(readBook(), newer);
});

test('Malformed saves unlock only a valid consecutive prefix of real levels', (t) => {
  const store = mockBook(t, 'not json');
  assert.deepEqual(readBook(), []);
  const win = { score: 2600, stars: 3 };
  for (const invalid of [
    null,
    { stars: 4, score: 900 },
    { stars: 2, score: -1 },
  ]) {
    store.setItem('', JSON.stringify([win, invalid, win]));
    assert.deepEqual(readBook(), [win]);
  }
  store.setItem('', JSON.stringify(Array(levels.length + 1).fill(win)));
  assert.equal(readBook().length, levels.length);
});

test('If storage is full, progress stays usable in memory', (t) => {
  const store = mockBook(t, null);
  store.setItem = () => {
    throw new Error('quota');
  };
  const book = recordWin([], { level: 0, score: 2300, stars: 3 });
  const second = recordWin(book, { level: 1, score: 2100, stars: 2 });
  assert.equal(second.length, 2);
  assert.deepEqual(second[0], { score: 2300, stars: 3 });
});
