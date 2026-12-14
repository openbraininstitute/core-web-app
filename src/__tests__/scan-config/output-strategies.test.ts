import { describe, expect, it, vi } from 'vitest';

import { getTaskResult } from '@/api/entitycore/queries/task';
import { TaskResultType } from '@/api/entitycore/types/entities/task-result';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { retrieveEntity } from '@/entity-configuration/domain/requests';
import { resolveOutputStrategy } from '@/features/scan-config/outputs/registry';
import { ActivityCustomFileRenderer, isAssetBackedFile } from '@/features/scan-config/types';

import type { TOutputEntity, TResolvedOutput } from '@/features/scan-config/outputs/types';

vi.mock('@/api/entitycore/queries/task', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/entitycore/queries/task')>()),
  getTaskResult: vi.fn(),
}));

vi.mock('@/entity-configuration/domain/requests', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/entity-configuration/domain/requests')>()),
  retrieveEntity: vi.fn(),
}));

function makeResolved(entity: Partial<TOutputEntity>, strategyId = 'circuit'): TResolvedOutput {
  return {
    ref: { id: 'ref-id', type: entity.type },
    strategyId,
    entity: entity as TOutputEntity,
    extendedType: undefined,
  };
}

describe('workflow output strategies', () => {
  it('routes a generated ref to the strategy that claims it', () => {
    expect(resolveOutputStrategy({ id: 'a', type: EntityTypeDict.TaskResult })?.id).toBe(
      'task-result'
    );
    expect(resolveOutputStrategy({ id: 'b', type: EntityTypeDict.Circuit })?.id).toBe('circuit');
    expect(
      resolveOutputStrategy({ id: 'c', type: ExtendedEntitiesTypeDict.CellMorphology })?.id
    ).toBe('registered-entity');
  });

  it('gives the validation results of a run no row, since the task result summarises them', async () => {
    const strategy = resolveOutputStrategy({ id: 'v', type: EntityTypeDict.ValidationResult });

    expect(strategy?.id).toBe('validation-result');
    // resolving must not reach for an entity configuration that does not exist
    await expect(
      strategy?.resolve({
        ref: { id: 'v', type: EntityTypeDict.ValidationResult },
        context: {} as never,
      })
    ).resolves.toBeNull();
  });

  it('shows a validation summary in the code viewer even though it is stored as plain text', () => {
    const strategy = resolveOutputStrategy({ id: 't', type: EntityTypeDict.TaskResult });
    const summary = { id: 'a-1', label: 'validation_result_details', path: 'summary.txt' };
    const figure = { id: 'a-2', label: 'validation_result_figure', path: 'scores.png' };
    const entity = { id: 'result', type: EntityTypeDict.TaskResult, assets: [summary, figure] };

    const files = strategy?.toFiles(makeResolved(entity as never, 'task-result')) ?? [];

    expect(files.map((file) => (isAssetBackedFile(file) ? file.enforcedRenderType : null))).toEqual(
      ['application/json', undefined]
    );
  });

  it('has no strategy for a ref with no type, rather than guessing one', () => {
    // the typeless case is handled by resolveStrategyForRef, which looks the type up first
    expect(resolveOutputStrategy({ id: 'd' })).toBeNull();
  });

  it('survives a record whose assets came back null', () => {
    // `hasAssets` treats null as present and the field is typed non-nullable, so a naive
    // guard here dereferences null and takes down the output panel
    const taskResult = resolveOutputStrategy({ id: 'h', type: EntityTypeDict.TaskResult });
    const circuit = resolveOutputStrategy({ id: 'i', type: EntityTypeDict.Circuit });
    const nullAssets = { id: 'x', type: EntityTypeDict.TaskResult, assets: null };

    expect(() =>
      taskResult?.toFiles(makeResolved(nullAssets as never, 'task-result'))
    ).not.toThrow();
    expect(taskResult?.toFiles(makeResolved(nullAssets as never, 'task-result'))).toEqual([]);
    expect(() => circuit?.toFiles(makeResolved(nullAssets as never))).not.toThrow();
    expect(() =>
      circuit?.refetchInterval?.({ data: makeResolved(nullAssets as never), dataUpdateCount: 1 })
    ).not.toThrow();
  });

  it('lists every asset a task result carries, not just the first', () => {
    // the whole point of the result is the artefacts it holds; a run writes more than one
    const strategy = resolveOutputStrategy({ id: 'e', type: EntityTypeDict.TaskResult });

    const files = strategy?.toFiles(
      makeResolved(
        {
          id: 'result-id',
          type: EntityTypeDict.TaskResult,
          assets: [
            { id: 'asset-1', path: 'features.json' },
            { id: 'asset-2', path: 'protocols.json' },
          ],
        } as Partial<TOutputEntity>,
        'task-result'
      )
    );

    expect(files).toHaveLength(2);
    expect(files?.map((file) => file.id)).toEqual(['asset-1', 'asset-2']);
    expect(files?.map((file) => file.name)).toEqual(['features.json', 'protocols.json']);
    expect(files?.every((file) => file.renderer === ActivityCustomFileRenderer.Default)).toBe(true);
  });

  it('lists a task result itself ahead of its assets when it has a detail view', () => {
    const strategy = resolveOutputStrategy({ id: 'e2', type: EntityTypeDict.TaskResult });

    const files = strategy?.toFiles({
      ref: { id: 'ref-id', type: EntityTypeDict.TaskResult },
      strategyId: 'task-result',
      entity: {
        id: 'result-id',
        name: 'Efeature extraction 0',
        type: EntityTypeDict.TaskResult,
        assets: [{ id: 'asset-1', path: 'extracted_features.json' }],
      } as unknown as TOutputEntity,
      extendedType: ExtendedEntitiesTypeDict.EFeatureExtractionResult,
    });

    expect(files?.map((file) => file.id)).toEqual(['result-id', 'asset-1']);
    const first = files?.[0];
    expect(first?.renderer).toBe(ActivityCustomFileRenderer.MiniDetailView);
    expect(first && !isAssetBackedFile(first) ? first.dataType : undefined).toBe(
      ExtendedEntitiesTypeDict.EFeatureExtractionResult
    );
  });

  it('shows an entity output as a single mini-detail row', () => {
    const strategy = resolveOutputStrategy({ id: 'f', type: EntityTypeDict.Circuit });

    const files = strategy?.toFiles(
      makeResolved({
        id: 'circuit-id',
        name: 'Extracted circuit',
        type: EntityTypeDict.Circuit,
        assets: [{ id: 'asset-1', path: 'circuit_config.json' }],
      } as Partial<TOutputEntity>)
    );

    expect(files).toHaveLength(1);
    expect(files?.[0].renderer).toBe(ActivityCustomFileRenderer.MiniDetailView);
    expect(files?.[0].name).toBe('Extracted circuit');
  });

  it('resolves a cell morphology ref to a mini-detail row of that morphology', async () => {
    const morphology = {
      id: 'morph-id',
      name: 'L5 TPC morphology',
      type: EntityTypeDict.CellMorphology,
    };
    vi.mocked(retrieveEntity).mockResolvedValue(morphology as never);
    const ref = { id: 'morph-id', type: ExtendedEntitiesTypeDict.CellMorphology };
    const strategy = resolveOutputStrategy(ref);

    const resolved = await strategy?.resolve({ ref, context: {} as never });
    const files = resolved ? strategy?.toFiles(resolved) : undefined;

    expect(retrieveEntity).toHaveBeenCalledWith(
      expect.objectContaining({ type: ExtendedEntitiesTypeDict.CellMorphology, id: 'morph-id' })
    );
    expect(files).toHaveLength(1);
    const row = files?.[0];
    expect(row?.renderer).toBe(ActivityCustomFileRenderer.MiniDetailView);
    expect(row?.name).toBe('L5 TPC morphology');
    expect(row && !isAssetBackedFile(row) ? row.dataType : undefined).toBe(
      ExtendedEntitiesTypeDict.CellMorphology
    );
    expect(row && !isAssetBackedFile(row) ? row.entity : undefined).toBe(morphology);
  });

  it('shows a me-model (which carries no top-level asset) as a mini-detail entity row', () => {
    // a me-model's content lives in its nested morphology and e-model, so it has no assets of its
    // own; the row appears as an entity mini-detail row, keyed on the entity id, with no asset
    const strategy = resolveOutputStrategy({ id: 'm', type: EntityTypeDict.Memodel });

    const files = strategy?.toFiles(
      makeResolved(
        { id: 'memodel-id', name: 'Draft me-model', type: EntityTypeDict.Memodel },
        'registered-entity'
      )
    );

    expect(files).toHaveLength(1);
    const row = files?.[0];
    expect(row?.renderer).toBe(ActivityCustomFileRenderer.MiniDetailView);
    expect(row?.id).toBe('memodel-id');
    expect(row?.name).toBe('Draft me-model');
    expect(row && isAssetBackedFile(row)).toBe(false);
  });

  it('stops polling a circuit once its visualization asset lands', () => {
    const strategy = resolveOutputStrategy({ id: 'g', type: EntityTypeDict.Circuit });

    const pending = strategy?.refetchInterval?.({
      data: makeResolved({ type: EntityTypeDict.Circuit, assets: [] } as Partial<TOutputEntity>),
      dataUpdateCount: 1,
    });
    expect(pending).toBe(2_000);

    const settled = strategy?.refetchInterval?.({
      data: makeResolved({
        type: EntityTypeDict.Circuit,
        assets: [{ id: 'vis', label: 'circuit_visualization' }],
      } as Partial<TOutputEntity>),
      dataUpdateCount: 1,
    });
    expect(settled).toBe(false);
  });
});

describe('task result extended type', () => {
  const ref = { id: 'r', type: EntityTypeDict.TaskResult };
  const resolvedTypeOf = async (taskResultType: string) => {
    vi.mocked(getTaskResult).mockResolvedValue({
      id: 'r',
      type: EntityTypeDict.TaskResult,
      task_result_type: taskResultType,
    } as never);
    const strategy = resolveOutputStrategy(ref);
    return (await strategy?.resolve({ ref, context: {} as never }))?.extendedType;
  };

  it('resolves the registered result kinds to their entity configuration', async () => {
    await expect(resolvedTypeOf(TaskResultType.EFeatureExtractionResult)).resolves.toBe(
      ExtendedEntitiesTypeDict.EFeatureExtractionResult
    );
    await expect(
      resolvedTypeOf(TaskResultType.OptimizedEModelAnalysisValidationResult)
    ).resolves.toBe(ExtendedEntitiesTypeDict.EModelValidationResult);
  });

  it('leaves an unregistered result kind without one, so only its assets render', async () => {
    await expect(resolvedTypeOf(TaskResultType.CircuitSimulationResult)).resolves.toBeUndefined();
  });
});
