import { isNotNil } from 'es-toolkit';

import { chooseParts, colorsByAcronym, standIns } from '@/features/brain-atlas-viewer/helpers';

import type { BrainView } from '@/features/brain-atlas-viewer/engine/brain-view';
import type {
  IBrainPart,
  ICellVolume,
  IPartBudget,
  IPlacedSurface,
  IPlacement,
  IRegionMeasure,
  IRegionNode,
  IShownPart,
} from '@/features/brain-atlas-viewer/types';

const DOWNLOADS_AT_ONCE = 8;
const ENOUGH_PARTS = 12;

export interface IBrainSource {
  whole: IBrainPart[] | null;
  isReady(regionId: string): boolean;
  measures(): Promise<ReadonlyMap<string, IRegionMeasure>>;
  surface(regionId: string, placement: IPlacement | null): Promise<IPlacedSurface>;
  cells(
    region: IRegionNode,
    colors: Record<string, string>,
    placement: IPlacement
  ): Promise<ICellVolume | null>;
}

interface IShowBrainRequest {
  root: IRegionNode;
  region: IRegionNode;
  budget: IPartBudget;
  signal: AbortSignal;
  onShown: () => void;
  onArrived: () => void;
  onMeshError: (part: IBrainPart, error: unknown) => void;
  onCellsError: (region: IRegionNode, error: unknown) => void;
}

type TBrainStage = Pick<
  BrainView,
  'hasShell' | 'partIds' | 'setShell' | 'startRegion' | 'showParts' | 'focusRegion' | 'settleRegion'
>;

async function eachOf<T>(items: T[], lanes: number, run: (item: T) => Promise<void>) {
  const pending = [...items];
  const lane = async () => {
    for (let item = pending.shift(); item !== undefined; item = pending.shift()) await run(item);
  };
  await Promise.all(Array.from({ length: lanes }, lane));
}

export async function showBrain(
  view: TBrainStage,
  source: IBrainSource,
  { root, region, budget, signal, onShown, onArrived, onMeshError, onCellsError }: IShowBrainRequest
): Promise<void> {
  const isArriving = !source.isReady(root.id);
  let shell: IPlacedSurface;
  try {
    shell = await source.surface(root.id, null);
  } catch (error) {
    if (signal.aborted) return;
    onMeshError(root, error);
    onShown();
    onArrived();
    return;
  }
  if (signal.aborted) return;
  const { placement } = shell;
  const isWhole = region.id === root.id;
  const cells = source.cells(region, colorsByAcronym(root), placement).catch((error: unknown) => {
    if (!signal.aborted) onCellsError(region, error);
    return null;
  });

  const load = async (parts: IBrainPart[]) => {
    const loaded: (IShownPart | undefined)[] = parts.map(() => undefined);
    await eachOf([...parts.entries()], DOWNLOADS_AT_ONCE, async ([at, part]) => {
      if (signal.aborted) return;
      try {
        loaded[at] = { part, surface: (await source.surface(part.id, placement)).surface };
      } catch (error) {
        if (!signal.aborted) onMeshError(part, error);
      }
    });
    return loaded.filter(isNotNil);
  };
  const known = new Set([...(source.whole ?? []).map(({ id }) => id), ...view.partIds]);
  const near = isWhole ? (source.whole ?? []) : standIns(root, region.id, known);
  const nearby = await load(near);
  if (signal.aborted) return;

  const isComplete = isWhole
    ? source.whole !== null
    : near.length >= ENOUGH_PARTS || (near[0]?.id === region.id && region.children.length === 0);
  if (view.hasShell) view.startRegion();
  else view.setShell({ surface: shell.surface, name: root.name, isArriving });
  if (nearby.length > 0 || !isWhole || isComplete) view.showParts(nearby);
  if (nearby.length > 0 || isComplete) {
    view.focusRegion(isWhole);
    onArrived();
  }
  onShown();

  if (!isComplete) {
    const measures = await source.measures().catch(() => new Map<string, IRegionMeasure>());
    if (signal.aborted) return;
    const chosen = chooseParts(region, measures, budget);
    const parts = await load(isWhole ? chosen.filter(({ id }) => id !== root.id) : chosen);
    if (signal.aborted) return;
    if (parts.length > 0) view.showParts(parts);
    view.focusRegion(isWhole);
    onArrived();
  }

  const volume = await cells;
  if (signal.aborted) return;
  view.settleRegion({ cells: volume });
}
