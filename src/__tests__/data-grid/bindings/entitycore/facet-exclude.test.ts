import { describe, expect, it } from 'vitest';

import {
  facetExcludeParams,
  serializeQuery,
} from '@/features/data-grid/bindings/entitycore/query-serializer';
import { FilterOptionsKind, FilterValueKind, OperatorId } from '@/features/data-grid/core';

import type {
  IFilterEntry,
  IGridQuery,
  IGridSchema,
  TFilterValue,
} from '@/features/data-grid/core';

type Row = { id: string };

const schema: IGridSchema<Row> = {
  id: 'test',
  getRowId: (r) => r.id,
  columns: [
    {
      id: 'mtype',
      header: 'M-type',
      filter: {
        operators: [OperatorId.In, OperatorId.Ilike, OperatorId.Eq],
        field: 'mtype__pref_label',
        facetKey: 'mtype',
      },
    },
    {
      id: 'type',
      header: 'Type',
      filter: {
        operators: [OperatorId.Eq, OperatorId.Ilike],
        field: 'workflow_type',
        options: { kind: FilterOptionsKind.Facets, pickExact: true },
      },
    },
    {
      id: 'subtype',
      header: 'Subtype',
      filter: {
        operators: [OperatorId.Eq],
        field: 'subtype',
        options: { kind: FilterOptionsKind.Facets },
      },
    },
    {
      id: 'project',
      header: 'Project',
      filter: {
        operators: [OperatorId.In],
        field: 'project__name',
        options: { kind: FilterOptionsKind.Async, load: async () => [] },
      },
    },
    {
      id: 'kind',
      header: 'Kind',
      filter: {
        operators: [OperatorId.Eq],
        field: 'kind',
        options: { kind: FilterOptionsKind.Static, items: [{ id: 'a', label: 'A' }] },
      },
    },
    {
      id: 'status',
      header: 'Status',
      filter: {
        operators: [OperatorId.In],
        field: 'status',
        options: { kind: FilterOptionsKind.Static, items: [{ id: 'a', label: 'A' }] },
      },
    },
    {
      id: 'species',
      header: 'Species',
      filter: { operators: [OperatorId.NotIn], field: 'species__name', facetKey: 'species' },
    },
    {
      id: 'ids',
      header: 'Ids',
      filter: {
        operators: [OperatorId.In],
        targets: [{ id: 'byId', label: 'Id', field: 'id', operators: [OperatorId.In] }],
      },
    },
    {
      id: 'date',
      header: 'Date',
      filter: { operators: [OperatorId.DateRange], field: 'creation_date' },
    },
  ],
  advancedFilters: [
    {
      id: 'more',
      label: 'More',
      filters: [
        {
          id: 'region',
          label: 'Region',
          field: 'brain_region__name',
          operators: [OperatorId.In],
          options: { kind: FilterOptionsKind.Facets },
          facetKey: 'brain_region',
        },
        {
          id: 'mtype',
          label: 'M-type',
          field: 'mtype__pref_label',
          operators: [OperatorId.In],
          options: { kind: FilterOptionsKind.Facets },
          facetKey: 'mtype',
        },
      ],
    },
  ],
};

const entry = (columnId: string, operator: string, value: TFilterValue): IFilterEntry => ({
  columnId,
  operator,
  value,
});
const set = (...values: string[]): TFilterValue => ({ kind: FilterValueKind.Set, values });
const text = (t: string): TFilterValue => ({ kind: FilterValueKind.Text, text: t });

function excluded(filters: Record<string, IFilterEntry>, params: IGridQuery['params'] = {}) {
  const query: IGridQuery = { page: 1, pageSize: 20, sort: [], filters, params };
  return facetExcludeParams(query, schema, serializeQuery(query, schema)).facet_exclude;
}

describe('facet_exclude of a facets request', () => {
  it('lists the params of a facet pick', () => {
    expect(excluded({ mtype: entry('mtype', OperatorId.In, set('L5_TPC:A')) })).toEqual([
      'mtype__pref_label__in',
    ]);
  });

  it('lists a one-click pick from a pickExact facet', () => {
    expect(excluded({ type: entry('type', OperatorId.Eq, text('a_type')) })).toEqual([
      'workflow_type',
    ]);
  });

  it('leaves out typed text, static options, pasted ids and ranges', () => {
    expect(
      excluded({
        mtype: entry('mtype', OperatorId.Ilike, text('L5')),
        kind: entry('kind', OperatorId.Eq, text('a')),
        ids: { ...entry('ids', OperatorId.In, set('u1')), targetId: 'byId' },
        date: entry('date', OperatorId.DateRange, {
          kind: FilterValueKind.DateRange,
          from: '2026-01-01',
          to: null,
        }),
      })
    ).toBeUndefined();
  });

  it('lists a not-in pick and an advanced facet filter', () => {
    expect(
      excluded({
        species: entry('species', OperatorId.NotIn, set('Mus musculus')),
        'adv:more:region': entry('adv:more:region', OperatorId.In, set('Isocortex')),
      })
    ).toEqual(['species__name__not_in', 'brain_region__name__in']);
  });

  it('leaves out a pick from a static or async list, and typed text on a facet without pickExact', () => {
    expect(
      excluded({
        status: entry('status', OperatorId.In, set('a')),
        project: entry('project', OperatorId.In, set('p')),
        mtype: entry('mtype', OperatorId.Eq, text('L5_TPC:A')),
        subtype: entry('subtype', OperatorId.Eq, text('a')),
      })
    ).toBeUndefined();
  });

  it('lists a param once when two picks send it', () => {
    expect(
      excluded({
        mtype: entry('mtype', OperatorId.In, set('L5_TPC:A')),
        'adv:more:mtype': entry('adv:more:mtype', OperatorId.In, set('L5_TPC:A')),
      })
    ).toEqual(['mtype__pref_label__in']);
  });

  it('leaves out a pick the host params also set, even to the same value', () => {
    expect(
      excluded(
        { mtype: entry('mtype', OperatorId.In, set('L5_TPC:A')) },
        { mtype__pref_label__in: ['L5_TPC:A'] }
      )
    ).toBeUndefined();
  });

  it('leaves out a pick the host params replace, so the host scope still narrows its facet', () => {
    expect(
      excluded(
        { mtype: entry('mtype', OperatorId.In, set('L5_TPC:A')) },
        { mtype__pref_label__in: ['L2_IPC'] }
      )
    ).toBeUndefined();
  });

  it('sends nothing without a filter', () => {
    expect(excluded({})).toBeUndefined();
  });
});
