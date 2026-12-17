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

/** The options nearest to a word, for a "did you mean" list. */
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

const ITEM: Record<string, string> = { steps: 'step', actions: 'action' };

/** A schema path in the words of the file, such as `step 2 › action 1 › target`. */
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

export function orList(words: readonly string[]): string {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`;
}
