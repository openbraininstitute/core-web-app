import {
  blockSchemaFor,
  isPlainObject,
  isSweepArray,
} from '@/features/scan-config/components/utils';
import {
  type Config,
  type ConfigSchema,
  type IScanDimension,
  isRootBlockElement,
  SCAN_TYPE_KEY,
  ScanConfigUIElementDict,
  ScanType,
  type TScanType,
} from '@/features/scan-config/types';

/** Fields that hold their lists inside an object or a list of objects. */
const HOLDERS: ReadonlySet<unknown> = new Set([
  ScanConfigUIElementDict.VoltageDuration,
  ScanConfigUIElementDict.IonChannelVariableModificationByNeuron,
  ScanConfigUIElementDict.ionChannelVariableModificationBySectionList,
]);

/** A field whose one value is a tuple is scanned as a list of tuples. */
function isScanned(paramSchema: { anyOf?: unknown }, value: unknown[]): boolean {
  if (!Array.isArray(paramSchema.anyOf)) return false;
  const branches = paramSchema.anyOf as ({ type?: unknown; items?: { type?: unknown } } | null)[];
  const types = branches.map((branch) => branch?.type);
  if (types.includes('array') && types.some((type) => type !== 'array' && type !== 'null')) {
    return true;
  }
  return (
    value.length > 0 &&
    value.every(Array.isArray) &&
    branches.some((branch) => branch?.type === 'array' && branch.items?.type === 'array')
  );
}

function titleOf(schema: { title?: unknown }, fallback: string): string {
  return typeof schema.title === 'string' && schema.title ? schema.title : fallback;
}

function nestedLists(
  value: unknown,
  path: IScanDimension['path']
): Pick<IScanDimension, 'path' | 'values'>[] {
  if (isSweepArray(value)) return [{ path, values: value }];
  if (Array.isArray(value)) return value.flatMap((item, i) => nestedLists(item, [...path, i]));
  if (!isPlainObject(value)) return [];
  return Object.entries(value).flatMap(([key, item]) => nestedLists(item, [...path, key]));
}

function blockDimensions(
  block: unknown,
  rootSchema: ConfigSchema['properties'][string],
  at: Pick<IScanDimension, 'root' | 'entry' | 'owner'>
): IScanDimension[] {
  if (!isPlainObject(block)) return [];
  const properties: Record<string, unknown> | undefined = blockSchemaFor(
    rootSchema,
    block
  )?.properties;
  if (!properties) return [];
  const base = at.entry ? [at.root, at.entry] : [at.root];

  return Object.entries(block).flatMap(([field, value]): IScanDimension[] => {
    const paramSchema = properties[field] as
      | { title?: unknown; ui_element?: unknown; anyOf?: unknown }
      | undefined;
    if (!paramSchema || field === 'type') return [];
    const label = titleOf(paramSchema, field);

    if (HOLDERS.has(paramSchema.ui_element)) {
      return nestedLists(value, [...base, field]).map((list) => ({
        ...at,
        path: list.path,
        // positions counted from one: "Voltage levels · 1 · voltage"
        label: [label, ...list.path.slice(base.length + 1)]
          .map((part) => (typeof part === 'number' ? part + 1 : part))
          .join(' · '),
        values: list.values,
      }));
    }

    if (!Array.isArray(value) || !isScanned(paramSchema, value)) return [];
    return [{ ...at, path: [...base, field], label, values: value }];
  });
}

/** Every scanned field of a config, in the order of the schema's root elements. */
export function scanDimensions(config: Config, schema: ConfigSchema): IScanDimension[] {
  return Object.entries(schema.properties).flatMap(([root, rootSchema]) => {
    if (!isRootBlockElement(rootSchema)) return [];
    const value = config[root];

    if (rootSchema.ui_element === ScanConfigUIElementDict.BlockDictionary) {
      if (!isPlainObject(value)) return [];
      return Object.entries(value).flatMap(([entry, block]) =>
        blockDimensions(block, rootSchema, { root, entry, owner: entry })
      );
    }
    return blockDimensions(value, rootSchema, {
      root,
      entry: '',
      owner: titleOf(rootSchema, root),
    });
  });
}

/** The configurations a grid scan makes: one per combination of the scanned values. */
export function gridSize(dimensions: readonly IScanDimension[]): number {
  return dimensions.reduce((size, dimension) => size * dimension.values.length, 1);
}

/** The configurations a coupled scan makes, as obi-one counts them: one when nothing is scanned. */
export function coupledSize(dimensions: readonly IScanDimension[]): number {
  return dimensions.reduce((size, dimension) => Math.max(size, dimension.values.length), 1);
}

/** The config's scan type; unset reads as grid, as obi-one runs it. */
export function scanTypeOf(config: Config): TScanType {
  return config[SCAN_TYPE_KEY] === ScanType.Coupled ? ScanType.Coupled : ScanType.Grid;
}
