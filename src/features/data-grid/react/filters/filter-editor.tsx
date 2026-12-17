'use client';

import { RiCheckLine } from '@remixicon/react';
import { useQuery } from '@tanstack/react-query';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { match, P } from 'ts-pattern';

import { getEtypes } from '@/api/entitycore/queries/annotations/etype';
import { getMtypes } from '@/api/entitycore/queries/annotations/mtype';
import {
  DEFAULT_FILTER_COMMIT_MODE,
  FilterCommitMode,
  FilterOptionsKind,
  FilterValueKind,
  filterKeepsSelection,
  freeEntryKind,
  GridActionType,
  isEmptyFilterValue,
  OperatorId,
  OperatorUiKind,
} from '@/features/data-grid/core';
import { dateRangeToFilterValue } from '@/features/data-grid/react/filters/date-range-value';
import { splitIdTokens } from '@/features/data-grid/react/filters/id-tokens';
import {
  FREE_ENTRY_SEPARATOR_HINT,
  resolveFilterPlaceholder,
} from '@/features/data-grid/react/filters/placeholder';
import { useSetOptions } from '@/features/data-grid/react/filters/use-set-options';
import {
  GRID_INPUT_CLASS,
  GRID_NESTED_OVERLAY_Z_CLASS,
  GRID_SELECT_CONTENT_MATCH_TRIGGER_CLASS,
  GRID_SELECT_ITEM_CLASS,
  GRID_SELECT_TRIGGER_CLASS,
} from '@/features/data-grid/react/molecules-theme';
import { useGridState } from '@/features/data-grid/react/use-grid-state';
import { useDebouncedCallback } from '@/hooks/hooks';
import { SafeSubSupHtml } from '@/ui/atoms/safe-sub-sup-html';
import { Checkbox } from '@/ui/molecules/checkbox';
import { DateRangePicker } from '@/ui/molecules/date-picker';
import { isIconName } from '@/ui/molecules/icon';
import { IconBadge } from '@/ui/molecules/icon-badge';
import { isIconBadgeTone } from '@/ui/molecules/icon-badge/helpers';
import { Input } from '@/ui/molecules/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/molecules/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { keyBuilder } from '@/ui/use-query-keys/data';
import { cn } from '@/utils/css-class';
import { fetchAllPaginatedData } from '@/utils/pagination';
import { hasSubSupMarkup, stripHtmlTags } from '@/utils/safe-html-markup';

import type { ReactNode } from 'react';
import type { DateRange } from 'react-day-picker';
import type { IFilterEditorContext } from '@/features/data-grid/react/filters/context';
import type { IIdTokenSplit } from '@/features/data-grid/react/filters/id-tokens';
import type { ISetOption } from '@/features/data-grid/react/filters/use-set-options';
import type {
  IFilterTarget,
  TFilterDescription,
  TFilterOptionsSource,
  TFilterValue,
} from '../../core';

const COMMIT_DEBOUNCE_MS = 250;

const INPUT_CLASS = GRID_INPUT_CLASS;

type TStaticOptions = Extract<TFilterOptionsSource, { kind: typeof FilterOptionsKind.Static }>;

const isExhaustive = (source?: TFilterOptionsSource): source is TStaticOptions =>
  source?.kind === FilterOptionsKind.Static && source.exhaustive === true;

export interface IFilterEditorProps {
  ctx: IFilterEditorContext;
  /** slot in `GridState.filters`: a column id, or an advanced filter's `adv:<group>:<filter>` key */
  filterKey: string;
  /** heading shown above the controls (the column header, or the filter's label) */
  label: string;
  /** replaces the plain heading, keeping the target's description beneath it */
  titleSlot?: ReactNode;
  /** fields this filter can be matched by; the "match by" switch shows only when >1 */
  targets: ReadonlyArray<IFilterTarget>;
  /** close the popover (Apply / done) */
  onClose: () => void;
}

function emptyForUiKind(kind: string): TFilterValue {
  switch (kind) {
    case 'number':
      return { kind: FilterValueKind.Number, value: null };
    case 'range':
      return { kind: FilterValueKind.Range, min: null, max: null };
    case 'dateRange':
      return { kind: FilterValueKind.DateRange, from: null, to: null };
    case 'set':
      return { kind: FilterValueKind.Set, values: [] };
    case 'boolean':
      return { kind: FilterValueKind.Boolean, value: null };
    default:
      return { kind: FilterValueKind.Text, text: '' };
  }
}

function toNumber(v: string): number | null {
  if (v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function toDateOrUndefined(iso: string | null): Date | undefined {
  return iso ? new Date(iso) : undefined;
}

/**
 * The single filter editor behind both surfaces — the column header popover and the
 * toolbar's advanced-filter menubar. Drives the headless store directly (no AG Grid
 * filter model) and only ever reads/writes one {@link IFilterEditorProps.filterKey} slot.
 */
export function FilterEditor({
  ctx,
  filterKey,
  label,
  titleSlot,
  targets,
  onClose,
}: IFilterEditorProps) {
  const state = useGridState(ctx.controller);
  const current = state.filters[filterKey];

  // An entry naming a target that is no longer offered falls back to the first target.
  const [targetId, setTargetId] = useState<string>(() =>
    current?.targetId && targets.some((t) => t.id === current.targetId)
      ? current.targetId
      : targets[0].id
  );
  const target = targets.find((t) => t.id === targetId) ?? targets[0];
  const operatorIds = target.operators;
  const facetKey = target.facetKey ?? target.field;
  const optionsSource = target.options;
  const description = target.description;
  // A target with no option source collects pasted values instead of facet checkboxes.
  const freeKind = freeEntryKind(target);
  const freeEntry = freeKind !== null;

  // The current entry's operator only applies while its target is the active one.
  const [operator, setOperator] = useState<string>(() =>
    current && (current.targetId ?? targets[0].id) === target.id ? current.operator : operatorIds[0]
  );
  const operatorDef = ctx.operators.get(operator);
  const uiKind = operatorDef.uiKind;
  const commitMode = operatorDef.commitMode ?? DEFAULT_FILTER_COMMIT_MODE;
  // An exhaustive list has every option ticked when no filter is set.
  const allValues = isExhaustive(optionsSource) ? optionsSource.items.map((i) => i.id) : null;
  const emptyDraft = (): TFilterValue =>
    allValues ? { kind: FilterValueKind.Set, values: allValues } : emptyForUiKind(uiKind);

  // Working value. In `apply` mode nothing reaches the grid until Apply.
  const [pending, setPending] = useState<TFilterValue>(() =>
    current && current.operator === operator ? current.value : emptyDraft()
  );

  // Chips and committed value are derived from this raw draft, so a malformed token
  // stays visible (and blocks Apply) instead of being silently dropped.
  const [idDraft, setIdDraft] = useState<string>(() =>
    current?.value.kind === FilterValueKind.Set &&
    (current.targetId ?? targets[0].id) === target.id &&
    freeEntry
      ? current.value.values.join('\n')
      : ''
  );
  const idTokens = useMemo(
    () => splitIdTokens(idDraft, freeKind ?? undefined),
    [idDraft, freeKind]
  );
  const placeholder = resolveFilterPlaceholder(target, operatorDef);
  const keepSelection = filterKeepsSelection(ctx.controller.schema, filterKey);

  const commit = (v: TFilterValue | null) => {
    if (v === null || isEmptyFilterValue(v)) {
      ctx.controller.store.dispatch({
        type: GridActionType.SetFilter,
        columnId: filterKey,
        keepSelection,
        entry: null,
      });
    } else {
      ctx.controller.store.dispatch({
        type: GridActionType.SetFilter,
        columnId: filterKey,
        keepSelection,
        entry: { columnId: filterKey, operator, targetId: target.id, value: v },
      });
    }
  };
  const debouncedCommit = useDebouncedCallback(
    commit,
    [filterKey, operator, target.id],
    COMMIT_DEBOUNCE_MS
  );

  // Typed inputs debounce so we don't refetch on every keystroke.
  const change = (v: TFilterValue, opts?: { debounce?: boolean }) => {
    setPending(v);
    if (commitMode === FilterCommitMode.Immediate) {
      if (opts?.debounce) debouncedCommit(v);
      else commit(v);
    }
  };

  const onOperatorChange = (op: string) => {
    debouncedCommit.cancel();
    setOperator(op);
    setPending(emptyForUiKind(ctx.operators.get(op).uiKind));
    setIdDraft('');
    ctx.controller.store.dispatch({
      type: GridActionType.SetFilter,
      columnId: filterKey,
      entry: null,
      keepSelection,
    });
  };

  /** Switching the matched field starts over: a UUID is meaningless as a name chip. */
  const onTargetChange = (id: string) => {
    if (id === target.id) return;
    const next = targets.find((t) => t.id === id) ?? targets[0];
    const nextOperator = next.operators[0];
    debouncedCommit.cancel();
    setTargetId(next.id);
    setOperator(nextOperator);
    setPending(emptyForUiKind(ctx.operators.get(nextOperator).uiKind));
    setIdDraft('');
    ctx.controller.store.dispatch({
      type: GridActionType.SetFilter,
      columnId: filterKey,
      entry: null,
      keepSelection,
    });
  };

  const ticked = pending.kind === FilterValueKind.Set ? pending.values : [];
  // A malformed id must never reach the API; an exhaustive list with nothing ticked matches no row.
  const applyBlocked =
    (freeEntry && idTokens.invalid.length > 0) || (allValues !== null && ticked.length === 0);
  const tickedSet = new Set(ticked);
  const ticksEveryOption = allValues?.every((v) => tickedSet.has(v)) ?? false;

  const onApply = () => {
    if (applyBlocked) return;
    debouncedCommit.cancel();
    commit(isEmptyFilterValue(pending) || ticksEveryOption ? null : pending);
    onClose();
  };

  const onReset = () => {
    debouncedCommit.cancel();
    setPending(emptyDraft());
    setIdDraft('');
    commit(null);
  };

  // One value from a list: a click applies it and closes, so there is nothing to Apply.
  // `pickExact` facets pick from the list for `eq` only; other text operators keep the input.
  const pickedFromList =
    optionsSource?.kind === FilterOptionsKind.Static ||
    (optionsSource?.kind === FilterOptionsKind.Facets &&
      optionsSource.pickExact === true &&
      operator === OperatorId.Eq);
  const singleChoice =
    uiKind === OperatorUiKind.Boolean || (uiKind === OperatorUiKind.Text && pickedFromList);

  const pick = (v: TFilterValue) => {
    debouncedCommit.cancel();
    setPending(v);
    commit(v);
    onClose();
  };

  const pendingDateRange: DateRange | undefined =
    pending.kind === FilterValueKind.DateRange
      ? { from: toDateOrUndefined(pending.from), to: toDateOrUndefined(pending.to) }
      : undefined;

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        {titleSlot ?? (
          <span className="text-[13px] font-semibold text-primary-8">{label || 'Filter'}</span>
        )}
        {description ? <FilterDescription description={description} /> : null}
      </div>

      {targets.length > 1 && (
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium tracking-wide text-gray-400 uppercase">
            Match by
          </span>
          <div className="flex items-center gap-0.5 rounded-xl bg-gray-100 p-0.5">
            {targets.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.id === target.id}
                onClick={() => onTargetChange(t.id)}
                className={cn(
                  'flex-1 rounded-[10px] px-2 py-1 text-xs font-medium transition-colors',
                  t.id === target.id
                    ? 'bg-white text-primary-8 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {operatorIds.length > 1 && (
        <Select value={operator} onValueChange={onOperatorChange}>
          <SelectTrigger
            data-testid="column-filter-operator"
            className={cn('h-9 w-full', GRID_SELECT_TRIGGER_CLASS)}
          >
            <SelectValue>{ctx.operators.get(operator).label}</SelectValue>
          </SelectTrigger>
          <SelectContent className={GRID_SELECT_CONTENT_MATCH_TRIGGER_CLASS}>
            {operatorIds.map((id) => (
              <SelectItem key={id} value={id} className={GRID_SELECT_ITEM_CLASS}>
                {ctx.operators.get(id).label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {/*
        A text operator with a STATIC option list, or facets marked `pickExact`, is an
        exact-match enum, not free text, so it picks from the list. The committed value is
        still a plain text value.
      */}
      {uiKind === OperatorUiKind.Text &&
        (pickedFromList && optionsSource ? (
          <OptionList
            facetKey={facetKey}
            optionsSource={optionsSource}
            ctx={ctx}
            value={pending.kind === FilterValueKind.Text ? pending.text : null}
            onPick={(text) => pick({ kind: FilterValueKind.Text, text })}
          />
        ) : (
          <Input
            autoFocus
            data-testid="column-filter-value"
            className={INPUT_CLASS}
            placeholder={placeholder}
            value={pending.kind === FilterValueKind.Text ? pending.text : ''}
            onChange={(e) =>
              change({ kind: FilterValueKind.Text, text: e.target.value }, { debounce: true })
            }
          />
        ))}

      {uiKind === OperatorUiKind.Number && (
        <Input
          type="number"
          data-testid="column-filter-value"
          className={INPUT_CLASS}
          placeholder={placeholder}
          value={
            pending.kind === FilterValueKind.Number && pending.value != null
              ? String(pending.value)
              : ''
          }
          onChange={(e) =>
            change(
              { kind: FilterValueKind.Number, value: toNumber(e.target.value) },
              { debounce: true }
            )
          }
        />
      )}

      {uiKind === OperatorUiKind.Range && (
        <div className="flex items-center gap-2">
          <Input
            type="number"
            data-testid="column-filter-min"
            className={INPUT_CLASS}
            placeholder="Min"
            value={
              pending.kind === FilterValueKind.Range && pending.min != null
                ? String(pending.min)
                : ''
            }
            onChange={(e) =>
              change(
                {
                  kind: FilterValueKind.Range,
                  min: toNumber(e.target.value),
                  max: pending.kind === FilterValueKind.Range ? pending.max : null,
                },
                { debounce: true }
              )
            }
          />
          <span className="text-gray-300">–</span>
          <Input
            type="number"
            data-testid="column-filter-max"
            className={INPUT_CLASS}
            placeholder="Max"
            value={
              pending.kind === FilterValueKind.Range && pending.max != null
                ? String(pending.max)
                : ''
            }
            onChange={(e) =>
              change(
                {
                  kind: FilterValueKind.Range,
                  min: pending.kind === FilterValueKind.Range ? pending.min : null,
                  max: toNumber(e.target.value),
                },
                { debounce: true }
              )
            }
          />
        </div>
      )}

      {uiKind === OperatorUiKind.DateRange && (
        <DateRangePicker
          value={pendingDateRange}
          onChange={(dr) => change(dateRangeToFilterValue(dr))}
          // the calendar portals to the body: it has to clear the popover that opened it
          contentClassName={GRID_NESTED_OVERLAY_Z_CLASS}
        />
      )}

      {uiKind === OperatorUiKind.Boolean && (
        <SingleChoiceList
          options={BOOLEAN_CHOICES}
          value={
            pending.kind === FilterValueKind.Boolean && pending.value != null
              ? String(pending.value)
              : null
          }
          onPick={(v) => pick({ kind: FilterValueKind.Boolean, value: v === 'true' })}
        />
      )}

      {uiKind === OperatorUiKind.Set &&
        (freeEntry ? (
          <IdTokenEditor
            draft={idDraft}
            tokens={idTokens}
            placeholder={placeholder}
            onDraftChange={(text) => {
              setIdDraft(text);
              change({
                kind: FilterValueKind.Set,
                values: splitIdTokens(text, freeKind ?? undefined).valid,
              });
            }}
          />
        ) : (
          <SetEditor
            facetKey={facetKey}
            optionsSource={optionsSource}
            ctx={ctx}
            selected={pending.kind === FilterValueKind.Set ? pending.values : []}
            onChange={(values) => change({ kind: FilterValueKind.Set, values })}
          />
        ))}

      <div className="mt-0.5 flex items-center justify-between border-t border-gray-100 pt-3">
        <button
          type="button"
          data-testid="column-filter-reset"
          className="text-[13px] font-medium text-gray-500 underline-offset-2 hover:text-gray-800 hover:underline"
          onClick={onReset}
        >
          Reset
        </button>
        {singleChoice ? null : (
          <button
            type="button"
            data-testid="column-filter-apply"
            disabled={applyBlocked}
            className={cn(
              'rounded-xl px-4 py-1.5 text-[13px] font-semibold text-white shadow-sm transition-colors',
              applyBlocked ? 'cursor-not-allowed bg-gray-300' : 'bg-primary-8 hover:bg-primary-9'
            )}
            onClick={onApply}
          >
            Apply
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Free-entry value editor for id targets: ids pasted in any shape (whitespace / comma /
 * newline separated) become chips. Malformed tokens get a danger chip and block Apply.
 */
function IdTokenEditor({
  draft,
  tokens,
  placeholder,
  onDraftChange,
}: {
  draft: string;
  tokens: IIdTokenSplit;
  placeholder: string;
  onDraftChange: (text: string) => void;
}) {
  const remove = (token: string) =>
    onDraftChange(tokens.tokens.filter((t) => t !== token).join('\n'));

  return (
    <div className="flex flex-col gap-2">
      <textarea
        rows={3}
        // mirrors the `Input` molecule's base classes, which a raw <textarea> does not get
        className={cn(
          'placeholder:text-muted-foreground selection:bg-primary-0 selection:text-primary-9',
          'flex w-full min-w-0 border bg-transparent text-base shadow-xs outline-none md:text-sm',
          'transition-[color,box-shadow] disabled:cursor-not-allowed disabled:opacity-50',
          INPUT_CLASS,
          'h-auto min-h-16 resize-y px-3 py-2 leading-5'
        )}
        placeholder={placeholder}
        value={draft}
        onChange={(e) => onDraftChange(e.target.value)}
      />
      <span className="text-[11px] text-gray-400">{FREE_ENTRY_SEPARATOR_HINT}</span>

      {tokens.tokens.length > 0 && (
        <div className="flex max-h-32 flex-wrap gap-1 overflow-auto">
          {tokens.tokens.map((token) => {
            const invalid = tokens.invalid.includes(token);
            return (
              <span
                key={token}
                title={token}
                className={cn(
                  'flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[11px]',
                  invalid ? 'bg-red-50 text-red-600' : 'bg-gray-100 text-primary-8'
                )}
              >
                <span className="truncate font-mono">{token}</span>
                <button
                  type="button"
                  aria-label={`Remove ${token}`}
                  className="shrink-0 text-gray-400 hover:text-gray-700"
                  onClick={() => remove(token)}
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>
      )}

      {tokens.invalid.length > 0 && (
        <span className="text-[11px] text-red-600">
          {tokens.invalid.length} invalid id{tokens.invalid.length > 1 ? 's' : ''} — remove them to
          apply.
        </span>
      )}
    </div>
  );
}

const BOOLEAN_CHOICES = [
  { id: 'true', value: 'true', label: 'Yes' },
  { id: 'false', value: 'false', label: 'No' },
];

/** Picks exactly one option, from a static list or from the facet buckets. */
function OptionList({
  facetKey,
  optionsSource,
  ctx,
  value,
  onPick,
}: {
  facetKey: string;
  optionsSource: TFilterOptionsSource;
  ctx: IFilterEditorContext;
  value: string | null;
  onPick: (value: string) => void;
}) {
  const { options, loading } = useSetOptions(optionsSource, facetKey, ctx);
  // facet buckets arrive with the first page; until then the list is not empty, just unknown
  const noFacets = optionsSource.kind === FilterOptionsKind.Facets && !ctx.facets;
  if (noFacets && ctx.facetsUnavailable) {
    return (
      <div
        data-testid="column-filter-options-error"
        className="py-3 text-center text-xs text-gray-400"
      >
        Couldn't load the options
      </div>
    );
  }
  if (loading || noFacets) {
    return <div className="py-3 text-center text-xs text-gray-400">Loading…</div>;
  }
  return <SingleChoiceList options={options} value={value} onPick={onPick} />;
}

/** A list where one click picks a value; the picked one is ticked. */
function SingleChoiceList({
  options,
  value,
  onPick,
}: {
  options: ReadonlyArray<{ id: string; value: string; label: string; count?: number }>;
  value: string | null;
  onPick: (value: string) => void;
}) {
  if (options.length === 0) {
    return (
      <div
        data-testid="column-filter-no-options"
        className="py-3 text-center text-xs text-gray-400"
      >
        No options
      </div>
    );
  }
  return (
    <div className="-mx-1.5 flex max-h-72 flex-col overflow-auto">
      {options.map((o) => {
        const picked = o.value === value;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={picked}
            data-testid="column-filter-choice"
            title={stripHtmlTags(o.label)}
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-left text-sm hover:bg-gray-50',
              picked && 'bg-gray-50 font-semibold'
            )}
            onClick={() => onPick(o.value)}
          >
            <RiCheckLine
              aria-hidden
              size={14}
              className={cn('shrink-0 text-primary-8', !picked && 'invisible')}
            />
            {hasSubSupMarkup(o.label) ? (
              <SafeSubSupHtml html={o.label} className="flex-1 truncate text-primary-8" />
            ) : (
              <span className="flex-1 truncate text-primary-8">{o.label}</span>
            )}
            {o.count != null && (
              <span className="shrink-0 rounded-full bg-gray-100 px-1.5 text-[11px] text-gray-500">
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function SetEditor({
  facetKey,
  optionsSource,
  ctx,
  selected,
  onChange,
}: {
  facetKey: string;
  optionsSource?: TFilterOptionsSource;
  ctx: IFilterEditorContext;
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  const { options, loading } = useSetOptions(optionsSource, facetKey, ctx);
  const [query, setQuery] = useState('');
  const exhaustive = isExhaustive(optionsSource);
  const searchable =
    optionsSource?.kind !== FilterOptionsKind.Static || optionsSource.searchable !== false;
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const toggle = (id: string, checked: boolean) => {
    const next = new Set(selectedSet);
    if (checked) next.add(id);
    else next.delete(id);
    onChange([...next]);
  };

  return (
    <div className="flex max-h-72 w-full flex-col gap-2">
      {searchable && (
        <Input
          data-testid="column-filter-search"
          className={INPUT_CLASS}
          placeholder="Search…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      <div className="flex justify-between text-xs font-medium">
        <button
          type="button"
          className="text-primary-6 hover:text-primary-7"
          // Accumulates like `toggle`: adds the visible matches to the current selection.
          data-testid="column-filter-select-all"
          onClick={() => onChange([...new Set([...selectedSet, ...visible.map((o) => o.value)])])}
        >
          Select all
        </button>
        {!exhaustive && (
          <button
            type="button"
            className="text-gray-400 hover:text-gray-600"
            data-testid="column-filter-clear"
            onClick={() => onChange([])}
          >
            Clear
          </button>
        )}
      </div>
      <div className="-mx-1.5 flex flex-col overflow-auto">
        {loading ? (
          <div className="py-3 text-center text-xs text-gray-400">Loading…</div>
        ) : visible.length === 0 ? (
          <div
            data-testid="column-filter-no-options"
            className="py-3 text-center text-xs text-gray-400"
          >
            No options
          </div>
        ) : (
          visible.map((o) => (
            <div
              key={o.id}
              data-testid="column-filter-option"
              className="rounded-lg px-1.5 py-1 hover:bg-gray-50"
            >
              {/* biome-ignore lint/a11y/noLabelWithoutControl: the checkbox is nested as the control */}
              <label
                className={cn('flex cursor-pointer items-center gap-2 text-sm')}
                title={o.hint ? undefined : stripHtmlTags(o.label)}
              >
                <Checkbox
                  data-testid="column-filter-option-checkbox"
                  checked={selectedSet.has(o.value)}
                  onCheckedChange={(checked) => toggle(o.value, checked === true)}
                  className="shrink-0 **:data-[slot=checkbox-indicator]:text-white!"
                />
                <OptionLabel option={o} />
                {o.count != null && (
                  <span
                    data-testid="column-filter-option-count"
                    className="shrink-0 rounded-full bg-gray-100 px-1.5 text-[11px] text-gray-500"
                  >
                    {o.count}
                  </span>
                )}
              </label>
              {(o.type === 'mtype' || o.type === 'etype') && (
                <div className="pl-6 text-[11px] text-gray-400">
                  <CheckListDescription id={o.id} type={o.type} />
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/** `children`, with `hint` in a tooltip to its right while hovered. */
function OptionHint({ hint, children }: { hint?: string; children: ReactNode }) {
  if (!hint) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">{children}</span>
      </TooltipTrigger>
      <TooltipContent
        side="right"
        sideOffset={6}
        data-testid="column-filter-option-hint"
        className={cn(GRID_NESTED_OVERLAY_Z_CLASS, 'max-w-48 px-2.5 py-1.5 text-xs text-wrap')}
      >
        {hint}
      </TooltipContent>
    </Tooltip>
  );
}

/** A sentence, or one line per term with the term in bold. */
function FilterDescription({ description }: { description: TFilterDescription }) {
  if (typeof description === 'string') {
    return <span className="text-xs text-gray-400">{description}</span>;
  }
  return (
    <dl
      data-testid="column-filter-description"
      className="flex flex-col gap-0.5 text-xs text-gray-400"
    >
      {description.map(({ term, text }) => (
        <div key={term}>
          <dt className="inline font-semibold text-primary-8">{term}:</dt>{' '}
          <dd className="inline">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The option's badge when it names a known icon and tone, otherwise its label. */
function OptionLabel({ option }: { option: ISetOption }) {
  const { badge, label, hint } = option;
  const shownBadge =
    badge && isIconName(badge.icon) && isIconBadgeTone(badge.tone)
      ? { icon: badge.icon, tone: badge.tone }
      : null;
  return match({ shownBadge, markup: hasSubSupMarkup(label) })
    .with({ shownBadge: P.nonNullable }, ({ shownBadge: { icon, tone } }) => (
      <span className="flex min-w-0 flex-1">
        <OptionHint hint={hint}>
          <IconBadge icon={icon} tone={tone}>
            {label}
          </IconBadge>
        </OptionHint>
      </span>
    ))
    .with({ markup: true }, () => (
      <SafeSubSupHtml html={label} className="flex-1 truncate text-primary-8" />
    ))
    .otherwise(() => <span className="flex-1 truncate text-primary-8">{label}</span>);
}

/** All definitions of one type, read once. Fetching per option was one request per option. */
function useAnnotationDefinitions(type: 'mtype' | 'etype') {
  const { data } = useQuery({
    queryKey: keyBuilder.annotationDefinitions({ type }),
    queryFn: async () => {
      const entries = await fetchAllPaginatedData({
        fn: (page, pageSize) => {
          const filters = { page, page_size: pageSize };
          return type === 'mtype' ? getMtypes({ filters }) : getEtypes({ filters });
        },
      });
      return new Map(entries.map((entry) => [entry.id, entry.definition]));
    },
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  return data;
}

/** An m-type/e-type definition, clamped to two lines behind a See more/See less toggle. */
export function CheckListDescription({ id, type }: { id: string; type: 'mtype' | 'etype' }) {
  const definition = useAnnotationDefinitions(type)?.get(id) ?? '';
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const textRef = useRef<HTMLSpanElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the ref is null until the definition arrives
  useLayoutEffect(() => {
    const element = textRef.current;
    if (!element || expanded) {
      return undefined;
    }
    const measure = () => setOverflows(element.scrollHeight - element.clientHeight > 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [definition, expanded]);

  if (!definition) {
    return null;
  }

  return (
    <>
      <span
        ref={textRef}
        className={cn(
          'block text-left text-gray-600 hyphens-auto wrap-break-word',
          !expanded && 'line-clamp-2'
        )}
      >
        {definition}
      </span>
      {(overflows || expanded) && (
        <button
          type="button"
          aria-expanded={expanded}
          className="mt-0.5 font-medium text-primary-6 hover:text-primary-7"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? 'See less' : 'See more'}
        </button>
      )}
    </>
  );
}
