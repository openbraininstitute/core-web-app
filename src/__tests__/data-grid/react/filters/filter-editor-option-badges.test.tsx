import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { WorkspaceScope, WorkspaceSection } from '@/constants';
import { VisibilityHint } from '@/features/data-grid/bindings/entitycore/columns/ownership';
import { getEntityGridDefinition } from '@/features/data-grid/bindings/entitycore/registry';
import {
  createDefaultOperatorRegistry,
  FilterOptionsKind,
  GridController,
  OperatorId,
  resolveFilterTargets,
} from '@/features/data-grid/core';
import { FilterEditor } from '@/features/data-grid/react/filters/filter-editor';

import type { IFilterTarget } from '@/features/data-grid/core';

const MORPHOLOGY = ExtendedEntitiesTypeDict.CellMorphology;
const definition = getEntityGridDefinition(MORPHOLOGY);
let controller: GridController<unknown> | undefined;

/** One grid per test, shared by every opening of its filters. */
function grid() {
  if (!definition) throw new Error('no morphology grid definition');
  controller ??= new GridController({
    schema: definition.schema as never,
    context: {
      dataType: MORPHOLOGY,
      section: WorkspaceSection.Data,
      scope: WorkspaceScope.Combined,
    },
    defaultPageSize: 30,
  });
  return controller;
}

/** A checkbox list with neither badges nor flags, as most fixed lists are. */
const PLAIN_TARGET: IFilterTarget = {
  id: 'plain',
  label: 'Plain',
  field: 'plain',
  operators: [OperatorId.In],
  options: {
    kind: FilterOptionsKind.Static,
    items: [
      { id: 'a', label: 'First' },
      { id: 'b', label: 'Second' },
    ],
  },
};

/** A checkbox list whose options are badges, each with a hint. */
const BADGED_TARGET: IFilterTarget = {
  id: 'badged',
  label: 'Badged',
  field: 'badged',
  operators: [OperatorId.In],
  options: {
    kind: FilterOptionsKind.Static,
    items: [
      {
        id: 'public',
        label: 'Public',
        badge: { icon: 'globe', tone: 'public' },
        hint: VisibilityHint.public,
      },
      {
        id: 'private',
        label: 'Private',
        badge: { icon: 'people', tone: 'project' },
        hint: VisibilityHint.private,
      },
    ],
  },
};
const LOCAL_TARGETS: Record<string, IFilterTarget> = {
  plain: PLAIN_TARGET,
  badged: BADGED_TARGET,
};

/** Opens a filter editor, as a column header popover does. */
function openFilter(columnId: string) {
  const column = definition?.schema.columns.find((c) => c.id === columnId);
  const local = LOCAL_TARGETS[columnId] ?? PLAIN_TARGET;
  const targets = column ? resolveFilterTargets(column) : [local];
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <FilterEditor
        ctx={{ controller: grid(), operators: createDefaultOperatorRegistry() }}
        filterKey={columnId}
        label={column?.header ?? local.label}
        targets={targets}
        onClose={() => {}}
      />
    </QueryClientProvider>
  );
  const options = screen.getAllByTestId('column-filter-option');
  const box = (label: string) => {
    const option = options.find((o) => o.textContent === label);
    if (!option) throw new Error(`no ${label} option`);
    return within(option).getByTestId('column-filter-option-checkbox');
  };
  return { view, options, box };
}

const appliedProjectFilter = () => controller?.store.getSnapshot().filters.projectOwnership;

afterEach(() => {
  controller?.dispose();
  controller = undefined;
});

describe('Project and Visibility filters', () => {
  it.each([
    ['projectOwnership', ['This project', 'Other project'], [true, false]],
    ['visibility', ['Public', 'Private'], [false, false]],
  ])('%s: shows the options as their cells do, all ticked, with no search box', (columnId, labels, badged) => {
    const { options } = openFilter(columnId);
    expect(options.map((o) => o.textContent)).toEqual(labels);
    expect(options.map((o) => Boolean(o.querySelector('[data-slot="badge"] svg')))).toEqual(badged);
    for (const option of options) {
      expect(
        within(option).getByTestId('column-filter-option-checkbox').getAttribute('data-state')
      ).toBe('checked');
    }
    expect(screen.queryByTestId('column-filter-search')).toBeNull();
    expect(screen.queryByTestId('column-filter-clear')).toBeNull();
  });

  it('explains each Project option on its own line, its name in bold', () => {
    openFilter('projectOwnership');
    const lines = within(screen.getByTestId('column-filter-description')).getAllByRole('term');
    expect(lines.map((term) => term.textContent)).toEqual(['This project:', 'Other project:']);
    expect(lines.every((term) => term.className.includes('font-semibold'))).toBe(true);
    expect(lines[0]?.parentElement?.textContent).toBe('This project: its data, private or public.');
  });

  it.each([
    ['Public', VisibilityHint.public],
    ['Private', VisibilityHint.private],
  ])('explains %s in a tooltip while its badge is hovered', async (label, hint) => {
    const { options } = openFilter('badged');
    const option = options.find((o) => o.textContent === label);
    if (!option) throw new Error(`no ${label} option`);
    const badge = option.querySelector('[data-slot="badge"]');
    if (!badge) throw new Error(`no ${label} badge`);
    fireEvent.pointerMove(badge, { pointerType: 'mouse' });
    expect((await screen.findByRole('tooltip')).textContent).toBe(hint);
  });

  it('keeps a change as a draft until Apply', () => {
    const { box } = openFilter('projectOwnership');
    fireEvent.click(box('Other project'));
    expect(appliedProjectFilter()).toBeUndefined();
    fireEvent.click(screen.getByTestId('column-filter-apply'));
    expect(appliedProjectFilter()?.value).toEqual({ kind: 'set', values: ['current'] });
  });

  it('switches from one option to the other in one visit', () => {
    const { box } = openFilter('projectOwnership');
    fireEvent.click(box('Other project'));
    fireEvent.click(screen.getByTestId('column-filter-apply'));
    fireEvent.click(box('This project'));
    fireEvent.click(box('Other project'));
    fireEvent.click(screen.getByTestId('column-filter-apply'));
    expect(appliedProjectFilter()?.value).toEqual({ kind: 'set', values: ['other'] });
  });

  it('turns Apply off while nothing is ticked', () => {
    const { box } = openFilter('projectOwnership');
    fireEvent.click(box('This project'));
    fireEvent.click(box('Other project'));
    expect(screen.getByTestId('column-filter-apply').hasAttribute('disabled')).toBe(true);
  });

  it('clears the filter when every option is applied', () => {
    const { box } = openFilter('projectOwnership');
    fireEvent.click(box('Other project'));
    fireEvent.click(screen.getByTestId('column-filter-apply'));
    fireEvent.click(box('Other project'));
    fireEvent.click(screen.getByTestId('column-filter-apply'));
    expect(appliedProjectFilter()).toBeUndefined();
  });

  it('shows the applied selection when the filter is opened again', () => {
    const first = openFilter('projectOwnership');
    fireEvent.click(first.box('Other project'));
    fireEvent.click(screen.getByTestId('column-filter-apply'));
    first.view.unmount();

    const { box } = openFilter('projectOwnership');
    expect(box('This project').getAttribute('data-state')).toBe('checked');
    expect(box('Other project').getAttribute('data-state')).toBe('unchecked');
  });

  it('ticks every option again on Reset', () => {
    const { box } = openFilter('projectOwnership');
    fireEvent.click(box('Other project'));
    fireEvent.click(screen.getByTestId('column-filter-apply'));
    fireEvent.click(screen.getByTestId('column-filter-reset'));
    expect(appliedProjectFilter()).toBeUndefined();
    expect(box('Other project').getAttribute('data-state')).toBe('checked');
  });
});

describe('other fixed option lists', () => {
  it('keep plain labels, the search box, and nothing ticked by default', () => {
    const { options } = openFilter('plain');
    expect(options.some((o) => o.querySelector('[data-slot="badge"]'))).toBe(false);
    expect(screen.getByTestId('column-filter-search')).toBeTruthy();
    for (const option of options) {
      expect(
        within(option).getByTestId('column-filter-option-checkbox').getAttribute('data-state')
      ).toBe('unchecked');
    }
  });
});
