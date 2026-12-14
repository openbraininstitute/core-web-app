import { capitalize } from 'es-toolkit';

import { ScanConfigUIElementDict } from '@/features/scan-config/types';

import type { ConfigSchema, TBlock, TIsEntryNameTaken } from '@/features/scan-config/types';

/**
 * Name for a new block: the first free number appended to a base name.
 *
 * The base name is the chosen child block's `default_name` when it declares one, otherwise the
 * root element's `singular_name`.
 *
 * Checked against every entry in the config, not just this root element's, because a rename
 * rewrites references by name across all of them, and against `isTaken` when given.
 */
export function nextEntryName(
  schema: ConfigSchema,
  rootElement: string,
  allEntries: Set<string>,
  block?: TBlock,
  isTaken?: TIsEntryNameTaken
): string {
  const element = schema.properties?.[rootElement];
  const singularName =
    element?.ui_element === ScanConfigUIElementDict.BlockDictionary
      ? capitalize(element.singular_name)
      : 'element';
  const baseName = block?.default_name ? capitalize(block.default_name) : singularName;

  const taken = (name: string) => allEntries.has(name) || !!isTaken?.(name);
  let counter = 0;
  while (taken(`${baseName} ${counter}`)) counter += 1;
  return `${baseName} ${counter}`;
}
