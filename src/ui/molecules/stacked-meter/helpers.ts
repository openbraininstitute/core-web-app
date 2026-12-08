import type { TMeterPart } from './types';

/** Keeps the `keep` largest parts and sums the rest into one part. */
export function foldSmallest(parts: TMeterPart[], keep: number, other: Omit<TMeterPart, 'value'>) {
  if (parts.length <= keep + 1) return parts;
  const sorted = [...parts].sort((a, b) => b.value - a.value);
  const rest = sorted.slice(keep).reduce((sum, part) => sum + part.value, 0);
  return [...sorted.slice(0, keep), { ...other, value: rest }];
}
