/**
 * Counts the single-character inserts, deletes and changes that turn one string into the other
 * (the Levenshtein distance). The comparison is case-sensitive.
 *
 * @param a - The first string.
 * @param b - The second string.
 * @returns The number of edits, from 0 for equal strings up to the longer string's length.
 * @example
 * editDistance('kitten', 'sitting'); // 3
 */
export function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + cost);
    }
    row = next;
  }
  return row[b.length];
}

/**
 * Finds the options nearest to a word, for a "did you mean" list. The comparison ignores case and
 * extra spaces. An option that contains the word, or is contained in it, is the best match;
 * the others are ranked by edit distance divided by the longer length, and dropped above 0.5.
 *
 * @param word - The word that matched nothing.
 * @param options - The words that exist; duplicates count once.
 * @param count - The most options to return.
 * @returns Up to `count` options, nearest first, or an empty list when none is close.
 * @example
 * closest('Sav', ['Save', 'Cancel']); // ['Save']
 */
export function closest(word: string, options: Iterable<string>, count = 5): string[] {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const want = norm(word);
  const scored = [...new Set(options)]
    .map((option) => {
      const have = norm(option);
      const contains = have.includes(want) || want.includes(have);
      const distance = editDistance(want, have);
      const score = contains ? 0 : distance / Math.max(want.length, have.length, 1);
      return { option, score };
    })
    .filter(({ score }) => score <= 0.5)
    .sort((a, b) => a.score - b.score);
  return scored.slice(0, count).map(({ option }) => option);
}

/** The word for one item of a list key, used by `placeOf`. */
const ITEM: Record<string, string> = { steps: 'step', actions: 'action' };

/**
 * Writes a schema error's path in the words of the spec file, with lists counted from 1.
 *
 * @param path - The path of a schema issue, such as `['steps', 1, 'actions', 0, 'target']`.
 * @returns The place, such as `step 2 › action 1 › target`, or `the file` for an empty path.
 * @example
 * placeOf(['steps', 1, 'actions', 0, 'target']); // 'step 2 › action 1 › target'
 */
export function placeOf(path: readonly PropertyKey[]): string {
  const parts: string[] = [];
  path.forEach((key, i) => {
    if (typeof key !== 'number') {
      parts.push(String(key));
      return;
    }
    const list = String(path[i - 1]);
    parts[parts.length - 1] = `${ITEM[list] ?? list} ${key + 1}`;
  });
  return parts.join(' › ') || 'the file';
}

/**
 * Joins words for a message: commas between them and "or" before the last one.
 *
 * @param words - The words to join.
 * @returns The joined words; one word as it is, or an empty string for none.
 * @example
 * orList(['"a"', '"b"', '"c"']); // '"a", "b" or "c"'
 */
export function orList(words: readonly string[]): string {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`;
}
