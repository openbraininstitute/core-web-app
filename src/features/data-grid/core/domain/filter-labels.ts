import {
  advancedFilterDefsByKey,
  isAdvancedFilterKey,
} from '@/features/data-grid/core/domain/advanced-filters';
import { FilterOptionsKind } from '@/features/data-grid/core/domain/column-model';
import { summarizeFilter } from '@/features/data-grid/core/domain/filter-model';
import {
  activeFilterTarget,
  isFreeEntryTarget,
  resolveFilterTargets,
} from '@/features/data-grid/core/domain/filter-targets';

import type {
  IFilterTarget,
  TFilterDescription,
} from '@/features/data-grid/core/domain/column-model';
import type {
  IFilterEntry,
  TFilterValueLabeler,
} from '@/features/data-grid/core/domain/filter-model';
import type { TFacets } from '@/features/data-grid/core/domain/query';
import type { IGridSchema } from '@/features/data-grid/core/domain/schema';

// as `stripHtmlTags` (@/utils/safe-html-markup) does for the wire value; core imports no app code
const TAG = /<\/?[^>]+>/g;

/**
 * Wire value → display label for one target, or `undefined` when the target has no
 * synchronously resolvable options (free-entry ids, async option lists — their
 * summary keeps the raw value).
 *
 * Facet targets resolve through the buckets the grid holds, by bucket label (what a
 * facet filter stores) AND by bucket id, so either persisted convention reads back.
 */
export function filterOptionLabeler(
  target: IFilterTarget | undefined,
  facets?: TFacets
): TFilterValueLabeler | undefined {
  if (!target) return undefined;
  const source = target.options;

  if (source?.kind === FilterOptionsKind.Static) {
    const byId = new Map(source.items.map((i) => [i.id, i.label] as const));
    return (raw) => byId.get(raw);
  }

  // An async list is loaded by the editor; a summary must never suspend or fetch.
  if (source?.kind === FilterOptionsKind.Async) return undefined;

  // No source means the grid's facets for a picker, but free-entry has no labels.
  if (!source && isFreeEntryTarget(target)) return undefined;

  const formatLabel = source?.kind === FilterOptionsKind.Facets ? source.formatLabel : undefined;
  const buckets = facets?.[target.facetKey ?? target.field];
  if (!buckets?.length) {
    // before the facets arrive, a stored value is taken as the bucket label it was picked as
    return formatLabel ? (raw) => formatLabel(raw).replace(TAG, '') : undefined;
  }
  // a stored value is the bucket label (tag-stripped on the wire) or, in old state, its id;
  // a value that is no bucket, such as typed text, keeps its raw form. A chip is plain text,
  // so a formatted name drops the markup, and reads the same before and after facets load.
  const byValue = new Map<string, string>();
  for (const b of buckets) {
    const label = formatLabel ? formatLabel(b.label).replace(TAG, '') : b.label;
    byValue.set(b.label, label);
    byValue.set(b.id, label);
    // without formatLabel a tag-stripped value already reads as itself; mapping it to the
    // raw label would print the markup (`K<SUB>v</SUB>10.1`) in a plain-text chip
    if (formatLabel) byValue.set(b.label.replace(TAG, ''), label);
  }
  return (raw) => byValue.get(raw);
}

/**
 * The target an entry filters by, found from its state key: an advanced filter's
 * def for an `adv:…` key, else the named (or default) target of that column.
 * Deliberately context-free: an applied entry must summarize even when its target is
 * contextually unavailable in the current view.
 */
export function filterTargetForEntry<Row>(
  schema: IGridSchema<Row>,
  entry: IFilterEntry
): IFilterTarget | undefined {
  const key = entry.columnId;
  if (isAdvancedFilterKey(key)) return advancedFilterDefsByKey(schema).get(key);
  const column = schema.columns.find((c) => c.id === key);
  if (!column) return undefined;
  return activeFilterTarget(resolveFilterTargets(column), entry.targetId);
}

/**
 * {@link summarizeFilter} with labels resolved — the form UI surfaces holding the
 * schema (and ideally the current facets) should use, for column and advanced filters
 * alike.
 */
export function summarizeFilterEntry<Row>(
  entry: IFilterEntry,
  schema: IGridSchema<Row>,
  facets?: TFacets
): string {
  return summarizeFilter(entry, filterOptionLabeler(filterTargetForEntry(schema, entry), facets));
}

/** A description as one line of text: the sentence, or the terms joined by commas. */
export function filterDescriptionText(description: TFilterDescription): string {
  return typeof description === 'string' ? description : description.map((t) => t.term).join(', ');
}
