import { createWorld, platforms, saveWorld, type World } from './world.ts';

export const key = 'chengye:ascent:solo:v1';
const archive = 'chengye:ascent:v1';

export function loadAdventure() {
  let saved:
    | { game?: unknown; sound?: unknown; furthest?: unknown }
    | undefined;
  try {
    saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!saved) {
      // The old ledge IDs and pickups no longer describe this map. Carry
      // chapter access and sound forward without overwriting the old run.
      const old = JSON.parse(localStorage.getItem(archive) ?? 'null');
      if (old) {
        const n = old.furthest ?? old.game?.checkpoint;
        const visited =
          Number.isInteger(n) && n >= 0 && n < 28
            ? [0, 5, 10, 16, 22].flatMap((start, i) => (start <= n ? [i] : []))
            : [0];
        saved = { game: { visited }, sound: old.sound };
      }
    }
  } catch {
    // Local storage can be disabled. The current tab still holds the world.
  }
  const world = createWorld(saved?.game);
  const furthest = saved?.furthest;
  const reached =
    typeof furthest === 'number' &&
    Number.isInteger(furthest) &&
    platforms[furthest]
      ? Math.max(world.checkpoint, furthest)
      : world.checkpoint;
  return { world, reached, sound: saved?.sound !== false };
}

export function saveAdventure(world: World, reached: number, sound: boolean) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ game: saveWorld(world), furthest: reached, sound }),
    );
    return true;
  } catch {
    return false;
  }
}
