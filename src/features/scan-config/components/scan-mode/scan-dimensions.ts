import { isPlainObject } from '@/features/scan-config/components/utils';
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

type TPath = IScanDimension['path'];
type TSchemaNode = { title?: unknown; ui_element?: unknown; anyOf?: unknown };

/** Fields that hold their lists inside an object or a list of objects. */
const HOLDERS: ReadonlySet<unknown> = new Set([
  ScanConfigUIElementDict.VoltageDuration,
  ScanConfigUIElementDict.IonChannelVariableModificationByNeuron,
  ScanConfigUIElementDict.ionChannelVariableModificationBySectionList,
]);

const isNumberOrBlank = (value: unknown) => value === null || typeof value === 'number';

function takesOneOrSeveral(paramSchema: TSchemaNode): boolean {
  if (!Array.isArray(paramSchema.anyOf)) return false;
  const types = paramSchema.anyOf.map((branch) => (branch as { type?: unknown } | null)?.type);
  return types.includes('array') && types.some((type) => type !== 'array' && type !== 'null');
}

function blockSchemaOf(rootSchema: unknown, block: Record<string, unknown>) {
  const root = rootSchema as {
    properties?: Record<string, TSchemaNode>;
    oneOf?: unknown[];
    additionalProperties?: { oneOf?: unknown[] };
  };
  const variants = root.additionalProperties?.oneOf ?? root.oneOf;
  if (!variants) return root;
  return variants.find(
    (variant) =>
      (variant as { properties?: { type?: { const?: unknown } } }).properties?.type?.const ===
      block.type
  ) as { properties?: Record<string, TSchemaNode> } | undefined;
}

function titleOf(schema: unknown, fallback: string): string {
  const title = (schema as TSchemaNode | undefined)?.title;
  return typeof title === 'string' && title ? title : fallback;
}

function nestedLists(value: unknown, path: TPath): { path: TPath; values: unknown[] }[] {
  if (Array.isArray(value)) {
    if (value.length > 0 && value.every(isNumberOrBlank)) return [{ path, values: value }];
    return value.flatMap((item, i) => nestedLists(item, [...path, i]));
  }
  if (!isPlainObject(value)) return [];
  return Object.entries(value).flatMap(([key, item]) => nestedLists(item, [...path, key]));
}

function blockDimensions(
  block: unknown,
  rootSchema: unknown,
  at: Pick<IScanDimension, 'root' | 'entry' | 'owner'>
): IScanDimension[] {
  if (!isPlainObject(block)) return [];
  const properties = blockSchemaOf(rootSchema, block)?.properties;
  if (!properties) return [];
  const base: TPath = at.entry ? [at.root, at.entry] : [at.root];

  return Object.entries(block).flatMap(([field, value]): IScanDimension[] => {
    const paramSchema = properties[field];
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

    if (!Array.isArray(value) || !takesOneOrSeveral(paramSchema)) return [];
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

/** The configurations a coupled scan makes, once every scanned field is as long as the longest. */
export function coupledSize(dimensions: readonly IScanDimension[]): number {
  return dimensions.reduce((size, dimension) => Math.max(size, dimension.values.length), 0);
}

export function hasScanType(schema: ConfigSchema): boolean {
  return SCAN_TYPE_KEY in schema.properties;
}

/** The config's scan type; unset reads as grid, as obi-one runs it. */
export function scanTypeOf(config: Config): TScanType {
  return config[SCAN_TYPE_KEY] === ScanType.Coupled ? ScanType.Coupled : ScanType.Grid;
}

/** The number of configurations a coupled config makes, or `undefined` for a grid. */
export function coupledCoordinateCount(config: Config, schema: ConfigSchema): number | undefined {
  if (scanTypeOf(config) !== ScanType.Coupled) return undefined;
  return Math.max(1, coupledSize(scanDimensions(config, schema)));
}
