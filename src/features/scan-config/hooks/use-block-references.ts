'use client';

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
