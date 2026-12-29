import Fuse, { type FuseResultMatch, type RangeTuple } from 'fuse.js';
import { match, P } from 'ts-pattern';

import type {
  IRegionMatch,
  IRegionsFound,
  ITreeRegion,
} from '@/features/brain-region-hierarchy/types';

const SHORT_WORD = 4;
const FEW_TYPOS = 0.18;
const MORE_TYPOS = 0.3;
const ROWS_AT_FIRST = 40;

const Rank = { Same: 0, StartsWith: 1, StartsWord: 2, Inside: 3 } as const;

const indexes = new WeakMap<ITreeRegion, Map<number, Fuse<ITreeRegion>>>();

const flatten = (region: ITreeRegion): ITreeRegion[] => [
  region,
  ...region.children.flatMap(flatten),
];

function indexOf(root: ITreeRegion, typos: number) {
  const made = indexes.get(root) ?? new Map<number, Fuse<ITreeRegion>>();
  indexes.set(root, made);
  const found = made.get(typos);
  if (found) return found;
  const index = new Fuse(flatten(root), {
    keys: [
      { name: 'name', weight: 3 },
      { name: 'acronym', weight: 1 },
    ],
    useTokenSearch: true,
    tokenMatch: 'all',
    ignoreLocation: true,
    ignoreDiacritics: true,
    threshold: typos,
    includeMatches: true,
  });
  made.set(typos, index);
  return index;
}

function joined(ranges: readonly RangeTuple[]): RangeTuple[] {
  const wide: RangeTuple[] = [];
  for (const [from, to] of [...ranges].sort((a, b) => a[0] - b[0])) {
    const last = wide.at(-1);
    if (last && from <= last[1] + 2) last[1] = Math.max(last[1], to);
    else wide.push([from, to]);
  }
  return wide;
}

const rangesOf = (matches: readonly FuseResultMatch[], key: keyof ITreeRegion) =>
  joined(matches.filter((one) => one.key === key).flatMap(({ indices }) => indices));

const startsWord = (text: string, at: number) => at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1]);

function placesOf(text: string, word: string): RangeTuple[] {
  const places: RangeTuple[] = [];
  const lower = text.toLowerCase();
  for (let at = lower.indexOf(word); at >= 0; at = lower.indexOf(word, at + word.length)) {
    if (word.length > 1 || startsWord(lower, at)) places.push([at, at + word.length - 1]);
  }
  return places;
}

const holds = ({ name, acronym }: ITreeRegion, word: string) =>
  placesOf(name, word).length + placesOf(acronym, word).length > 0;

function asTyped(root: ITreeRegion, words: string[]) {
  return flatten(root)
    .filter((region) => words.every((word) => holds(region, word)))
    .map((region) => ({
      region,
      name: joined(words.flatMap((word) => placesOf(region.name, word))),
      acronym: joined(words.flatMap((word) => placesOf(region.acronym, word))),
    }));
}

function withTypos(root: ITreeRegion, words: string[], typos: number) {
  return indexOf(root, typos)
    .search(words.join(' '))
    .map(({ item, matches = [] }) => ({
      region: item,
      name: rangesOf(matches, 'name'),
      acronym: rangesOf(matches, 'acronym'),
    }))
    .filter(
      ({ region, name }) =>
        name.length > 0 &&
        startsWord(region.name, name[0][0]) &&
        words.every((word) => word.length > SHORT_WORD || holds(region, word))
    );
}

function rankOf({ name, acronym }: ITreeRegion, query: string, marked: readonly RangeTuple[]) {
  if ([name.toLowerCase(), acronym.toLowerCase()].includes(query)) return Rank.Same;
  return match(marked[0]?.[0])
    .with(0, () => Rank.StartsWith)
    .with(P.number, (start) => (startsWord(name, start) ? Rank.StartsWord : Rank.Inside))
    .otherwise(() => Rank.Inside);
}

/** The regions that hold every word typed. Typing mistakes count only when no region holds the words as typed. */
export function searchRegions(root: ITreeRegion, text: string): IRegionsFound | null {
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const query = words.join(' ');
  const hits = [
    () => asTyped(root, words),
    () => withTypos(root, words, FEW_TYPOS),
    () => withTypos(root, words, MORE_TYPOS),
  ].reduce<ReturnType<typeof asTyped>>((some, search) => (some.length > 0 ? some : search()), []);

  const matches = new Map<string, IRegionMatch>(
    hits.map(({ region, name, acronym }) => [region.id, { name, acronym }])
  );
  const [first] = hits
    .map(({ region, name }) => ({ region, rank: rankOf(region, query, name) }))
    .sort((a, b) => a.rank - b.rank || a.region.name.length - b.region.name.length);
  const best = first?.region.id;

  const parents = new Set<string>();
  const open = new Set<string>();
  const visit = (region: ITreeRegion): boolean => {
    const holding = region.children.filter(visit);
    const isMatch = matches.has(region.id);
    if (holding.length === 0) return isMatch;
    parents.add(region.id);
    if (!isMatch || holding.some(({ name }) => !name.startsWith(region.name))) open.add(region.id);
    return true;
  };
  visit(root);
  for (const { id } of pathTo(root, best)?.slice(0, -1) ?? []) open.add(id);
  return { best, matches, parents, open };
}

/** The first levels of the tree, as many as stay easy to look over. */
export function openAtFirst(root: ITreeRegion): Set<string> {
  const open = new Set<string>([root.id]);
  let level = root.children;
  let rows = 1 + level.length;
  while (level.length > 0) {
    const below = level.flatMap(({ children }) => children);
    rows += below.length;
    if (rows > ROWS_AT_FIRST) break;
    for (const { id } of level) open.add(id);
    level = below;
  }
  return open;
}

export function childrenShown(region: ITreeRegion, found: IRegionsFound | null): ITreeRegion[] {
  if (!found?.parents.has(region.id)) return region.children;
  return region.children.filter(({ id }) => found.matches.has(id) || found.parents.has(id));
}

export function regionsShown(
  region: ITreeRegion,
  found: IRegionsFound | null,
  isOpen: (id: string) => boolean
): ITreeRegion[] {
  if (!isOpen(region.id)) return [region];
  return [
    region,
    ...childrenShown(region, found).flatMap((child) => regionsShown(child, found, isOpen)),
  ];
}

export function pathTo(region: ITreeRegion, id?: string): ITreeRegion[] | null {
  if (region.id === id) return [region];
  for (const child of region.children) {
    const path = pathTo(child, id);
    if (path) return [region, ...path];
  }
  return null;
}

export const regionRowId = (treeId: string, regionId: string) => `${treeId}-${regionId}`;
