import { levels } from './levels.ts';

type RecordEntry = { score: number; stars: number };
export type RecordBook = RecordEntry[];
const key = 'chengye:harvest:v1';

function best(a: RecordEntry | undefined, b: RecordEntry): RecordEntry {
  return {
    score: Math.max(a?.score ?? 0, b.score),
    stars: Math.max(a?.stars ?? 0, b.stars),
  };
}

// Slots are sequential. Ignore incomplete or malformed trailing records,
// including saves from a longer edition of the game.
export function readBook(current: RecordBook = []): RecordBook {
  const book = current.slice();
  try {
    const entries = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(entries)) {
      for (const [level, row] of entries.slice(0, levels.length).entries()) {
        if (
          !Number.isSafeInteger(row?.score) ||
          row.score < 0 ||
          ![1, 2, 3].includes(row.stars)
        )
          break;
        book[level] = best(book[level], row);
      }
    }
  } catch {
    // Private browsing and disabled storage still allow a full run.
  }
  return book;
}

export function recordWin(
  book: RecordBook,
  round: RecordEntry & { level: number },
) {
  // Another tab may have reached later levels while this round was active.
  const updated = readBook(book);
  updated[round.level] = best(updated[round.level], round);
  try {
    localStorage.setItem(key, JSON.stringify(updated));
  } catch {
    // Keep the new records in this tab when persistence is unavailable.
  }
  return updated;
}
