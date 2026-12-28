import Fuse, { type FuseResultMatch, type RangeTuple } from 'fuse.js';
import { match, P } from 'ts-pattern';

import type {
  IRegionMatch,
  IRegionsFound,
  ITreeRegion,
} from '@/features/brain-region-hierarchy/types';

const SHORTEST_QUERY = 2;

const Rank = { Same: 0, StartsWith: 1, StartsWord: 2, Inside: 3, Mistyped: 4 } as const;

const indexes = new WeakMap<ITreeRegion, Fuse<ITreeRegion>>();

const flatten = (region: ITreeRegion): ITreeRegion[] => [
  region,
  ...region.children.flatMap(flatten),
];

function indexOf(root: ITreeRegion) {
  const found = indexes.get(root);
  if (found) return found;
  const made = new Fuse(flatten(root), {
    keys: [
      { name: 'name', weight: 3 },
      { name: 'acronym', weight: 1 },
    ],
    useTokenSearch: true,
    tokenMatch: 'all',
    ignoreLocation: true,
    ignoreDiacritics: true,
    threshold: 0.3,
    includeMatches: true,
    includeScore: true,
  });
  indexes.set(root, made);
  return made;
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

function rankOf({ name, acronym }: ITreeRegion, query: string, marked: readonly RangeTuple[]) {
  const texts = [name.toLowerCase(), acronym.toLowerCase()];
  if (texts.includes(query)) return Rank.Same;
  const isTyped = query.split(/\s+/).every((word) => texts.some((text) => text.includes(word)));
  const start = marked[0]?.[0] ?? -1;
  const place = match(start)
    .with(0, () => Rank.StartsWith)
    .with(P.number.positive(), () =>
      /[\p{L}\p{N}]/u.test(name[start - 1]) ? Rank.Inside : Rank.StartsWord
    )
    .otherwise(() => Rank.Inside);
  return isTyped ? place : place + Rank.Mistyped;
}

export function searchRegions(root: ITreeRegion, text: string): IRegionsFound | null {
  const query = text.trim().toLowerCase();
  if (query.length < SHORTEST_QUERY) return null;
  const found = indexOf(root)
    .search(query)
    .map(({ item, matches = [], score = 0 }) => {
      const name = rangesOf(matches, 'name');
      return {
        id: item.id,
        marks: { name, acronym: rangesOf(matches, 'acronym') } satisfies IRegionMatch,
        rank: rankOf(item, query, name),
        score,
        length: item.name.length,
      };
    })
    .sort((a, b) => a.rank - b.rank || a.length - b.length || a.score - b.score);

  const matches = new Map(found.map(({ id, marks }) => [id, marks]));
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
  const best = found[0]?.id;
  for (const { id } of pathTo(root, best)?.slice(0, -1) ?? []) open.add(id);
  return { best, matches, parents, open };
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
