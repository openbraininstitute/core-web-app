import type { TMeterPart } from './types';

/** Keeps the `keep` largest parts in their order and sums the rest into one part. */
export function foldSmallest(parts: TMeterPart[], keep: number, other: Omit<TMeterPart, 'value'>) {
  if (parts.length <= keep + 1) return parts;
  const kept = new Set([...parts].sort((a, b) => b.value - a.value).slice(0, keep));
  const rest = parts.filter((part) => !kept.has(part)).reduce((sum, part) => sum + part.value, 0);
  return [...parts.filter((part) => kept.has(part)), { ...other, value: rest }];
}
