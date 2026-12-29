import type { RangeTuple } from 'fuse.js';

/** `text` cut at `ranges`, each piece marked if it is in one, with where it starts in `text`. */
export function markRanges(text: string, ranges: ReadonlyArray<RangeTuple>) {
  const pieces: { part: string; at: number; hit: boolean }[] = [];
  let at = 0;
  for (const [from, to] of [...ranges].sort((a, b) => a[0] - b[0])) {
    const start = Math.max(from, at);
    if (to < start) continue;
    if (start > at) pieces.push({ part: text.slice(at, start), at, hit: false });
    pieces.push({ part: text.slice(start, to + 1), at: start, hit: true });
    at = to + 1;
  }
  if (at < text.length) pieces.push({ part: text.slice(at), at, hit: false });
  return pieces;
}
