import { describe, expect, it } from 'vitest';

import { WorkspaceScope, WorkspaceSection } from '@/constants';
import {
  isRowInOwnershipFilters,
  shownVisibilities,
  toggledVisibility,
  VisibilityHint,
  visibilityFilterEntry,
  withoutOwnershipColumns,
} from '@/features/data-grid/bindings/entitycore/columns/ownership';
import { serializeQuery } from '@/features/data-grid/bindings/entitycore/query-serializer';
import { getEntityGridDefinition } from '@/features/data-grid/bindings/entitycore/registry';
import {
  defaultHiddenColumnIds,
  FilterValueKind,
  OperatorId,
  resolveColumns,
  resolveFilterPanelGroups,
} from '@/features/data-grid/core';
import { DATA_BROWSE_ALLOWED_ENTITIES } from '@/features/views/listing/data-browse-entities';

import type { TFilterModel } from '@/features/data-grid/core';

const combinedData = { section: WorkspaceSection.Data, scope: WorkspaceScope.Combined };

describe('ownership columns', () => {
  it.each(
    DATA_BROWSE_ALLOWED_ENTITIES
  )('%s: Visibility is the first column, with a checkbox filter and a hint per option', (dataType) => {
    const definition = getEntityGridDefinition(dataType);
    if (!definition) throw new Error(`no grid definition for ${dataType}`);
    const [first] = resolveColumns(definition.schema, { dataType, ...combinedData });
    expect(first).toMatchObject({
      id: 'visibility',
      header: 'Visibility',
      headerRenderer: 'visibilityHeader',
      filterAvailable: true,
      hiddenByDefaultResolved: false,
      filter: { operators: [OperatorId.In] },
    });
    expect(first.filter?.options).toEqual({
      kind: 'static',
      searchable: false,
      exhaustive: true,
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
    });
  });

  it.each(
    DATA_BROWSE_ALLOWED_ENTITIES
  )('%s: Project is second, hidden by default and offered in Filters', (dataType) => {
    const definition = getEntityGridDefinition(dataType);
    if (!definition) throw new Error(`no grid definition for ${dataType}`);
    const context = { dataType, ...combinedData };
    const [, second] = resolveColumns(definition.schema, context);
    expect(second).toMatchObject({
      id: 'projectOwnership',
      header: 'Project',
      filterAvailable: true,
      hiddenByDefaultResolved: true,
      filter: { operators: [OperatorId.In] },
    });
    const hidden = defaultHiddenColumnIds(definition.schema, context);
    expect(hidden).toContain('projectOwnership');
    const entry = resolveFilterPanelGroups(definition.schema, context, hidden)
      .flatMap((group) => group.filters)
      .find((e) => e.key === 'projectOwnership');
    expect(entry?.def.options).toEqual({
      kind: 'static',
      searchable: false,
      exhaustive: true,
      items: [
        { id: 'current', label: 'This project', badge: { icon: 'people', tone: 'project' } },
        { id: 'other', label: 'Other project' },
      ],
    });
  });

  it('explains each Project option on its own line', () => {
    const definition = getEntityGridDefinition(DATA_BROWSE_ALLOWED_ENTITIES[0]);
    const project = definition?.schema.columns.find((c) => c.id === 'projectOwnership');
    expect(project?.filter?.description).toEqual([
      { term: 'This project', text: 'its data, private or public.' },
      { term: 'Other project', text: 'only the public data of other projects.' },
    ]);
  });

  it('is dropped from a listing of one scope, the same object every time', () => {
    const definition = getEntityGridDefinition(DATA_BROWSE_ALLOWED_ENTITIES[0]);
    if (!definition) throw new Error('no grid definition');
    const reduced = withoutOwnershipColumns(definition);
    const ids = reduced.schema.columns.map((c) => c.id);
    expect(ids).not.toContain('projectOwnership');
    expect(ids).not.toContain('visibility');
    expect(withoutOwnershipColumns(definition)).toBe(reduced);
  });
});

const set = (values: string[]) => ({ kind: FilterValueKind.Set, values });
const filtersOf = (ownership: string[], visibility: string[]): TFilterModel => ({
  projectOwnership: {
    columnId: 'projectOwnership',
    operator: OperatorId.In,
    value: set(ownership),
  },
  visibility: { columnId: 'visibility', operator: OperatorId.In, value: set(visibility) },
});

describe('ownership filters', () => {
  const definition = getEntityGridDefinition(DATA_BROWSE_ALLOWED_ENTITIES[0]);
  if (!definition) throw new Error('no grid definition');
  const params = (ownership: string[], visibility: string[], projectId?: string) =>
    serializeQuery(
      { page: 1, pageSize: 20, sort: [], filters: filtersOf(ownership, visibility) },
      definition.schema,
      { workspace: { projectId } }
    );

  it('send only entitycore params, never a param named after the column', () => {
    expect(params(['current'], ['private'], 'p')).toEqual({
      page: 1,
      page_size: 20,
      authorized_project_id: 'p',
      authorized_public: false,
    });
    expect(params(['other'], ['public'], 'p')).toEqual({
      page: 1,
      page_size: 20,
      authorized_project_id__neq: 'p',
      authorized_public: true,
    });
  });

  it('filter nothing on the Project column without a project', () => {
    expect(params(['current'], [], undefined)).toEqual({ page: 1, page_size: 20 });
  });

  it.each([
    [{ authorized_project_id: 'p', authorized_public: false }, ['current'], [], true],
    [{ authorized_project_id: 'q', authorized_public: true }, ['current'], [], false],
    [{ authorized_project_id: 'q', authorized_public: true }, ['other'], ['public'], true],
    [{ authorized_project_id: 'p', authorized_public: true }, [], ['private'], false],
    [{ authorized_project_id: 'p', authorized_public: true }, ['current', 'other'], [], true],
  ])('tell whether %j is in view of %j and %j', (row, ownership, visibility, shown) => {
    expect(isRowInOwnershipFilters(row, filtersOf(ownership, visibility), 'p')).toBe(shown);
  });
});

describe('Visibility header toggles', () => {
  const set = (values: string[]) => ({ kind: FilterValueKind.Set, values }) as const;

  it('shows both visibilities with no filter, or the ticked ones', () => {
    expect(shownVisibilities(undefined)).toEqual(['public', 'private']);
    expect(shownVisibilities(set(['private']))).toEqual(['private']);
  });

  it('keeps only the clicked one, brings the other back, and never hides both', () => {
    expect(toggledVisibility(['public', 'private'], 'public')).toEqual(['public']);
    expect(toggledVisibility(['public', 'private'], 'private')).toEqual(['private']);
    expect(toggledVisibility(['private'], 'public')).toEqual(['public', 'private']);
    expect(toggledVisibility(['private'], 'private')).toBeNull();
  });

  it('clears the filter when both are shown, and sets the one shown otherwise', () => {
    expect(visibilityFilterEntry('visibility', ['public', 'private'])).toBeNull();
    expect(visibilityFilterEntry('visibility', ['public'])).toEqual({
      columnId: 'visibility',
      operator: OperatorId.In,
      value: set(['public']),
    });
  });
});
