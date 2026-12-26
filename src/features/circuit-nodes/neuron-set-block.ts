import { match } from 'ts-pattern';

import { NodePopulationType } from '@/api/entitycore/types/entities/circuit';

import { isBiophysical } from './population-utils';
import { canShow } from './property-filter';
import { ColumnKindDict } from './types';

import type {
  ColumnMeta,
  FilterModel,
  NodePopulation,
  TOfferedProperties,
  TPropertyFilter,
} from './types';

/** A block for a scan config's neuron sets, as obi-one's schema has it. */
export type NeuronSetBlock = Record<string, unknown>;

/**
 * The most cells an ID neuron set may hold: its ids go in the scan config, so the form, its
 * validation and the saved JSON all carry each one. The form stays responsive with this many.
 */
export const MAX_ID_SET_CELLS = 250_000;

/** obi-one's neuron set types come by the kind of population they select from. */
function populationKind(population: NodePopulation): 'Biophysical' | 'Virtual' | 'Point' {
  if (isBiophysical(population)) return 'Biophysical';
  return population.type === NodePopulationType.Virtual ? 'Virtual' : 'Point';
}

/** The neuron set types a population's cells make: by their property values, else by id. */
export function neuronSetTypesOf(population: NodePopulation) {
  const prefix = `${populationKind(population)}Population`;
  return { property: `${prefix}PropertyNeuronSet`, id: `${prefix}IDNeuronSet` };
}

/** Which sets of a population's cells a form taking `accepted` types allows; any while unknown. */
export function neuronSetSupport(
  population: NodePopulation,
  accepted: readonly string[] | undefined
): { refusal: string | null; byProperties: boolean; byId: boolean } {
  if (!accepted?.length) return { refusal: null, byProperties: true, byId: true };
  const types = neuronSetTypesOf(population);
  const byProperties = accepted.includes(types.property);
  const byId = accepted.includes(types.id);
  return {
    refusal:
      byProperties || byId
        ? null
        : `This workflow takes no sets of ${populationKind(population).toLowerCase()} neurons`,
    byProperties,
    byId,
  };
}

/** Why no set the form takes holds exactly the `count` neurons on show. */
export function noSetWarning(
  support: { byProperties: boolean; byId: boolean } | null,
  count: number
): { message: string; description: string } {
  const neurons = `${count.toLocaleString()} neurons`;
  const most = MAX_ID_SET_CELLS.toLocaleString();
  return match(support)
    .with({ byId: false }, () => ({
      message: 'No property values pick out these neurons',
      description: `This workflow takes sets of them by property values only, and none pick out exactly these ${neurons}. Filter by property values instead.`,
    }))
    .with({ byProperties: false }, () => ({
      message: 'Too many neurons for an ID neuron set',
      description: `This workflow takes sets of them by ID only, and an ID neuron set holds at most ${most}. Select fewer.`,
    }))
    .otherwise(() => ({
      message: 'Too many neurons for an ID neuron set',
      description: `Their property values don't pick out exactly these ${neurons}, and an ID neuron set holds at most ${most}. Select fewer, or filter by property values instead.`,
    }));
}

function propertyBlock(population: NodePopulation, filterDict: Record<string, string[]>) {
  return {
    type: neuronSetTypesOf(population).property,
    population: population.name,
    sample_percentage: 100,
    sample_seed: 1,
    property_filter: { type: 'NeuronPropertyFilter', filter_dict: filterDict },
  };
}

function idBlock(population: NodePopulation, cells: Uint32Array) {
  return {
    type: neuronSetTypesOf(population).id,
    population: population.name,
    sample_percentage: 100,
    sample_seed: 1,
    neuron_ids: {
      type: 'NamedTuple',
      name: `${cells.length}_selected_neurons`,
      elements: Array.from(cells),
    },
  };
}

/**
 * A filter made only of value lists on categorical columns the form can show, as a property
 * filter: the same cells by definition.
 */
function filterAsProperties(
  filterModel: FilterModel,
  columns: readonly ColumnMeta[],
  offered: TOfferedProperties
): Record<string, string[]> | null {
  const entries = Object.entries(filterModel);
  if (entries.length === 0) return null;
  const categorical = new Set(
    columns.filter((c) => c.kind === ColumnKindDict.Categorical).map((c) => c.name)
  );
  const dict: Record<string, string[]> = {};
  for (const [column, filter] of entries) {
    if (filter.filterType !== 'set' || !categorical.has(column)) return null;
    if (!canShow(offered, column, filter.values)) return null;
    dict[column] = [...filter.values];
  }
  return dict;
}

/** Ticked cells by id, filtered ones by the values that say them; each the other way where it can't, ids up to `MAX_ID_SET_CELLS`; else null. */
export async function neuronSetBlock({
  population,
  cells,
  ticked,
  filterModel,
  columns,
  offered,
  propertyFilter,
  byProperties = true,
  byId = true,
}: {
  population: NodePopulation;
  /** The cells on show, by node index, sorted. */
  cells: Uint32Array;
  /** Whether rows are ticked: the cells are then the ticks, whatever the filter, and go by id where they can. */
  ticked: boolean;
  filterModel: FilterModel;
  columns: readonly ColumnMeta[];
  offered: TOfferedProperties;
  propertyFilter: (
    cells: Uint32Array,
    offered: TOfferedProperties
  ) => Promise<TPropertyFilter | null>;
  /** Whether the form takes this population's sets by property values. */
  byProperties?: boolean;
  /** Whether the form takes this population's sets by id. */
  byId?: boolean;
}): Promise<{ block: NeuronSetBlock; by: 'property' | 'id' } | { block: null; by: null }> {
  const fitsIds = byId && cells.length <= MAX_ID_SET_CELLS;
  if (ticked && fitsIds) return { block: idBlock(population, cells), by: 'id' };

  const asFiltered =
    byProperties && !ticked ? filterAsProperties(filterModel, columns, offered) : null;
  if (asFiltered) return { block: propertyBlock(population, asFiltered), by: 'property' };

  const byValues =
    byProperties && Object.keys(offered).length > 0 ? await propertyFilter(cells, offered) : null;
  if (byValues) return { block: propertyBlock(population, byValues), by: 'property' };
  return fitsIds ? { block: idBlock(population, cells), by: 'id' } : { block: null, by: null };
}
