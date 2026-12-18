'use client';

import { atom, useAtomValue } from 'jotai';
import { useCallback } from 'react';

import {
  blocksReferencing,
  referencedBlocks,
  sameBlockTargets,
} from '@/features/scan-config/components/block-references';
import { useConfigValue } from '@/features/scan-config/use-config-store';

import type { TBlockTarget } from '@/features/scan-config/components/rewrite-block-references';
import type { Config, TConfigSchemaProperties } from '@/features/scan-config/types';

/** The blocks that reference `target`; re-renders only when that list changes. */
export function useBlocksReferencing(
  schema: TConfigSchemaProperties,
  { dictionary, name }: TBlockTarget
): TBlockTarget[] {
  const select = useCallback(
    (config: Config) => blocksReferencing(config, schema, { dictionary, name }),
    [schema, dictionary, name]
  );
  return useConfigValue(select, sameBlockTargets);
}

/** The block-list pill under the pointer or keyboard focus. */
export const hoveredBlockAtom = atom<TBlockTarget | null>(null);

const NO_NAMES = new Set<string>();

const sameNames = (previous: Set<string>, next: Set<string>) =>
  previous.size === next.size && [...previous].every((name) => next.has(name));

/** The entries of `rootElement` the hovered block uses or is used by. */
export function useLinkedEntries(schema: TConfigSchemaProperties, rootElement: string) {
  const hovered = useAtomValue(hoveredBlockAtom);
  const select = useCallback(
    (config: Config) => {
      if (!hovered) return NO_NAMES;
      const linked = [
        ...blocksReferencing(config, schema, hovered),
        ...referencedBlocks(config, schema, hovered),
      ].filter((block) => block.dictionary === rootElement);
      return linked.length === 0 ? NO_NAMES : new Set(linked.map((block) => block.name));
    },
    [schema, rootElement, hovered]
  );
  return useConfigValue(select, sameNames);
}

/** The blocks `source` references; re-renders only when that list changes. */
export function useReferencedBlocks(
  schema: TConfigSchemaProperties,
  { dictionary, name }: TBlockTarget
): TBlockTarget[] {
  const select = useCallback(
    (config: Config) => referencedBlocks(config, schema, { dictionary, name }),
    [schema, dictionary, name]
  );
  return useConfigValue(select, sameBlockTargets);
}
