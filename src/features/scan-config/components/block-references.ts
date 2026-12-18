import {
  collectBlockReferences,
  referencesBlock,
} from '@/features/scan-config/components/rewrite-block-references';
import { isPlainObject } from '@/features/scan-config/components/utils';
import { ScanConfigUIElementDict } from '@/features/scan-config/types';

import type { TBlockTarget } from '@/features/scan-config/components/rewrite-block-references';
import type {
  Config,
  TBlockReferenceIndex,
  TConfigSchemaProperties,
} from '@/features/scan-config/types';

const NO_BLOCKS: TBlockTarget[] = [];

const cache = new WeakMap<Config, WeakMap<object, TBlockReferenceIndex>>();

const blockKey = ({ dictionary, name }: TBlockTarget) => `${dictionary}\n${name}`;

const isDictionary = (schema: TConfigSchemaProperties, root: string) =>
  schema.properties?.[root]?.ui_element === ScanConfigUIElementDict.BlockDictionary;

function buildIndex(config: Config, schema: TConfigSchemaProperties): TBlockReferenceIndex {
  const targetsByName = new Map<string, TBlockTarget[]>();
  const sources: { block: TBlockTarget; value: unknown }[] = [];
  for (const [root, section] of Object.entries(config)) {
    if (!isPlainObject(section)) continue;
    if (!isDictionary(schema, root)) {
      sources.push({ block: { dictionary: root, name: '' }, value: section });
      continue;
    }
    for (const [name, value] of Object.entries(section)) {
      const block = { dictionary: root, name };
      targetsByName.set(name, [...(targetsByName.get(name) ?? []), block]);
      sources.push({ block, value });
    }
  }

  const usedBy = new Map<string, TBlockTarget[]>();
  const dependsOn = new Map<string, TBlockTarget[]>();
  for (const { block: source, value } of sources) {
    const sourceKey = blockKey(source);
    const seen = new Set<string>();
    for (const ref of collectBlockReferences(value)) {
      for (const target of targetsByName.get(ref.block_name) ?? NO_BLOCKS) {
        const targetKey = blockKey(target);
        if (targetKey === sourceKey || seen.has(targetKey) || !referencesBlock(ref, target)) {
          continue;
        }
        seen.add(targetKey);
        dependsOn.set(sourceKey, [...(dependsOn.get(sourceKey) ?? []), target]);
        usedBy.set(targetKey, [...(usedBy.get(targetKey) ?? []), source]);
      }
    }
  }
  return { usedBy, dependsOn };
}

/** The reference index of a config snapshot, built once per snapshot and schema. */
export function blockReferenceIndex(
  config: Config,
  schema: TConfigSchemaProperties
): TBlockReferenceIndex {
  let bySchema = cache.get(config);
  if (!bySchema) {
    bySchema = new WeakMap();
    cache.set(config, bySchema);
  }
  let index = bySchema.get(schema);
  if (!index) {
    index = buildIndex(config, schema);
    bySchema.set(schema, index);
  }
  return index;
}

/** The blocks whose references resolve to `target`, in config order. */
export function blocksReferencing(
  config: Config,
  schema: TConfigSchemaProperties,
  target: TBlockTarget
): TBlockTarget[] {
  return blockReferenceIndex(config, schema).usedBy.get(blockKey(target)) ?? NO_BLOCKS;
}

/** The dictionary entries `source` references, in the order they first appear. */
export function referencedBlocks(
  config: Config,
  schema: TConfigSchemaProperties,
  source: TBlockTarget
): TBlockTarget[] {
  return blockReferenceIndex(config, schema).dependsOn.get(blockKey(source)) ?? NO_BLOCKS;
}

/** An entry's name; for a single block, its root's title, else its key. */
export function blockLabel(schema: TConfigSchemaProperties, { dictionary, name }: TBlockTarget) {
  if (name) return name;
  const title = (schema.properties?.[dictionary] as { title?: unknown } | undefined)?.title;
  return typeof title === 'string' && title ? title : dictionary;
}

export const sameBlockTargets = (previous: TBlockTarget[], next: TBlockTarget[]) =>
  previous.length === next.length &&
  previous.every(
    (block, i) => block.dictionary === next[i].dictionary && block.name === next[i].name
  );
