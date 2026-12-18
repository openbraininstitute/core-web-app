import { match } from 'ts-pattern';

import { NodePopulationType } from '@/api/entitycore/types/entities/circuit';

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
  return match(population.type)
    .with(NodePopulationType.Biophysical, () => 'Biophysical' as const)
    .with(NodePopulationType.Virtual, () => 'Virtual' as const)
    .otherwise(() => 'Point' as const);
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

/** The cells on show as a property neuron set where values say them, else by id up to `MAX_ID_SET_CELLS`; else null. */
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
  /** Whether rows are ticked: the cells are then the ticks, whatever the filter. */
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
  const asFiltered =
    byProperties && !ticked ? filterAsProperties(filterModel, columns, offered) : null;
  if (asFiltered) return { block: propertyBlock(population, asFiltered), by: 'property' };

  const byValues =
    byProperties && Object.keys(offered).length > 0 ? await propertyFilter(cells, offered) : null;
  if (byValues) return { block: propertyBlock(population, byValues), by: 'property' };
  return byId && cells.length <= MAX_ID_SET_CELLS
    ? { block: idBlock(population, cells), by: 'id' }
    : { block: null, by: null };
}
