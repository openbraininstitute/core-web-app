import { describe, expect, it } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { ScanConfigUIElementDict, SchemaNameDict } from '@/features/scan-config/types';
import { ScanConfigFromIdType } from '@/features/scan-config/workflow/scan-config-from-id-type';
import {
  parseWorkflowSchemaSelection,
  resolvePrimaryEntityIdFromConfigForm,
  resolveWorkflowEntityRefs,
  scanConfigFromIdTypeForEntityType,
  WorkflowSchemaSelectionMode,
} from '@/features/scan-config/workflow/workflow-schema-selection';
import {
  applyWorkflowSessionSelectionPatch,
  readWorkflowSessionSelection,
  resolvePrimarySessionEntityId,
  saveWorkflowSessionSelection,
  WorkflowSessionSelectionMode,
} from '@/features/scan-config/workflow/workflow-session-selection';

import type { Config, ConfigSchema } from '@/features/scan-config/types';
import type { TWorkflowSessionSelectionPayload } from '@/features/scan-config/workflow/workflow-session-selection';

const { ModelIdentifier, ModelIdentifierMultiple, ModelIdentifierGrouped } =
  ScanConfigUIElementDict;
const { CircuitFromID, MEModelFromID, CellMorphologyFromID } = ScanConfigFromIdType;
const { Circuit, Memodel, UniversalCellMorphology } = ExtendedEntitiesTypeDict;

const A = '0198f7f5-3bd0-7a2a-9c6f-1f6f2b1c9a11';
const B = '0198f7f5-3bd0-7a2a-9c6f-1f6f2b1c9a22';

const schemaWith = (properties: object, ui_element: string = ScanConfigUIElementDict.BlockSingle) =>
  ({
    properties: {
      initialize: { ui_element, properties: { type: { const: 'Initialize' }, ...properties } },
    },
  }) as unknown as ConfigSchema;
const pick = (ui_element: string, extra: object = {}) =>
  schemaWith({ duration: { ui_element: 'float_input' }, model: { ui_element, ...extra } });
const ref = (type: string, id_str: string) => ({ type, id_str });

describe('parseWorkflowSchemaSelection', () => {
  const parse = (schema: ConfigSchema) =>
    parseWorkflowSchemaSelection({ schema, schemaName: SchemaNameDict.BuildSynaptomeScanConfig });
  const accepted_input_types = [CircuitFromID, MEModelFromID, CircuitFromID, 'NotKnownFromID'];

  it.each([
    [ModelIdentifier, WorkflowSchemaSelectionMode.Single],
    [ModelIdentifierMultiple, WorkflowSchemaSelectionMode.Multiple],
    [ModelIdentifierGrouped, WorkflowSchemaSelectionMode.Grouped],
  ])('%s selects in %s mode', (uiElement, selectionMode) => {
    expect(parse(pick(uiElement))).toMatchObject({ uiElement, selectionMode });
  });

  it('lists each entity type it knows once and caps the selection at maxItems', () => {
    expect(
      parse(pick(ModelIdentifierMultiple, { accepted_input_types, maxItems: 4 }))
    ).toMatchObject({ acceptedEntityTypes: [Circuit, Memodel], maxSelections: 4 });
  });

  it('finds the accepted types inside the field when the schema does not list them', () => {
    const items = {
      anyOf: [
        { properties: { type: { type: 'string', const: CellMorphologyFromID } } },
        { properties: { type: { type: 'string', const: CellMorphologyFromID } } },
        { properties: { type: { type: 'string', const: 'NamedTuple' } } },
      ],
    };

    expect(parse(pick(ModelIdentifierGrouped, { items }))).toMatchObject({
      acceptedFromIdTypes: [CellMorphologyFromID],
      acceptedEntityTypes: [UniversalCellMorphology],
    });
  });

  it.each([
    ['has no entity field', schemaWith({ duration: { ui_element: 'float_input' } })],
    [
      'is not a single block',
      schemaWith({ model: { ui_element: ModelIdentifier } }, 'block_dictionary'),
    ],
    ['is missing', { properties: {} } as ConfigSchema],
  ])('selects nothing when initialize %s', (_, schema) => {
    expect(parse(schema)).toMatchObject({
      selectionMode: WorkflowSchemaSelectionMode.None,
      acceptedFromIdTypes: [],
    });
  });
});

describe('the entities of a saved config', () => {
  const schema = pick(ModelIdentifierGrouped);
  const saved = (model: unknown) => ({ initialize: { model } }) as unknown as Config;
  const ids = (config: Config | undefined, of = schema) =>
    resolveWorkflowEntityRefs(of, config).map(({ id_str }) => id_str);

  it.each([
    ['one entity', ref(CircuitFromID, A), [A]],
    ['a list', [ref(CircuitFromID, A), ref(CircuitFromID, B)], [A, B]],
    [
      'named groups',
      [
        { name: 'one', elements: [ref(MEModelFromID, A), 'broken'] },
        { name: 'two', elements: [ref(MEModelFromID, B)] },
      ],
      [A, B],
    ],
    ['nothing', null, []],
  ])('are read from %s, in order', (_, model, expected) => {
    expect(ids(saved(model))).toEqual(expected);
    expect(resolvePrimaryEntityIdFromConfigForm(schema, saved(model))).toBe(expected.at(0));
  });

  it('are none for a config that is missing or has no initialize block', () => {
    expect(ids(undefined)).toEqual([]);
    expect(ids({})).toEqual([]);
  });

  it('are found anywhere, once each, when the schema has no entity field', () => {
    const config = {
      models: { first: { model: ref(MEModelFromID, A) }, again: { model: ref(MEModelFromID, A) } },
      other: [ref('SomethingFromID', B)],
    } as unknown as Config;

    expect(ids(config, schemaWith({}))).toEqual([A]);
  });
});

describe('applyWorkflowSessionSelectionPatch', () => {
  const config = { initialize: { duration: 10, model: null }, info: { name: 'mine' } } as Config;
  const { Single, List, Grouped } = WorkflowSessionSelectionMode;
  const first = { type: Circuit, id: A };
  const second = { type: Memodel, id: B };
  const patch = (
    uiElement: string,
    sessionSelection: TWorkflowSessionSelectionPayload,
    to = config
  ) =>
    applyWorkflowSessionSelectionPatch({
      config: to,
      schema: pick(uiElement),
      sessionSelection,
      resolveFromIdType: scanConfigFromIdTypeForEntityType,
    });

  it('sets the entity field and leaves the rest of the config alone', () => {
    expect(patch(ModelIdentifier, { mode: Single, item: first })).toEqual({
      initialize: { duration: 10, model: ref(CircuitFromID, A) },
      info: { name: 'mine' },
    });
  });

  it.each<[string, string, TWorkflowSessionSelectionPayload, unknown]>([
    [
      'a list',
      ModelIdentifierMultiple,
      { mode: List, items: [first, second] },
      [ref(CircuitFromID, A), ref(MEModelFromID, B)],
    ],
    [
      'one entity, as a list for a field that takes several',
      ModelIdentifierMultiple,
      { mode: Single, item: first },
      [ref(CircuitFromID, A)],
    ],
    [
      'groups, naming the one without a name',
      ModelIdentifierGrouped,
      { mode: Grouped, groups: [{ name: 'mine', items: [first] }, { items: [second] }] },
      [
        { name: 'mine', elements: [ref(CircuitFromID, A)] },
        { name: 'Default name', elements: [ref(MEModelFromID, B)] },
      ],
    ],
  ])('writes %s', (_, uiElement, selection, expected) => {
    expect(patch(uiElement, selection)).toHaveProperty('initialize.model', expected);
  });

  it('returns the same config when there is nowhere to write', () => {
    const selection = { mode: Single, item: first };
    const empty = {} as Config;

    expect(patch('float_input', selection)).toBe(config);
    expect(patch(ModelIdentifier, selection, empty)).toBe(empty);
  });

  it('refuses an entity type ObiOne has no reference for', () => {
    const item = { type: ExtendedEntitiesTypeDict.EFeatureExtractionResult, id: A };

    expect(() => patch(ModelIdentifier, { mode: Single, item })).toThrow(
      'No scan-config FromID type'
    );
  });
});

describe('the stored selection of a session', () => {
  const list: TWorkflowSessionSelectionPayload = {
    mode: WorkflowSessionSelectionMode.List,
    items: [
      { type: Circuit, id: A, name: 'circuit' },
      { type: Memodel, id: B },
    ],
  };

  it('comes back as it was saved', () => {
    expect(readWorkflowSessionSelection(saveWorkflowSessionSelection(list))).toEqual(list);
  });

  it.each([
    ['is not there', null],
    ['is not JSON', '{'],
    ['has an unknown shape', '{"json":{"mode":"list","items":[]}}'],
  ])('is null when it %s', (_, stored) => {
    sessionStorage.clear();
    if (stored) sessionStorage.setItem('wf_broken', stored);

    expect(readWorkflowSessionSelection('wf_broken')).toBeNull();
  });

  it('opens on the entity of the browsed type, or else the first', () => {
    expect(resolvePrimarySessionEntityId(list, Memodel)).toBe(B);
    expect(resolvePrimarySessionEntityId(list, UniversalCellMorphology)).toBe(A);
  });
});
