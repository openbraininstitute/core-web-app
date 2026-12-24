import { chooseParts, colorsByAcronym } from '@/features/brain-atlas-viewer/helpers';

import type { BrainView } from '@/features/brain-atlas-viewer/engine/brain-view';
import type {
  IBrainPart,
  ICellVolume,
  IPartBudget,
  IPlacedSurface,
  IPlacement,
  IRegionMeasure,
  IRegionNode,
} from '@/features/brain-atlas-viewer/types';

const DOWNLOADS_AT_ONCE = 8;

export interface IBrainSource {
  isReady(regionId: string): boolean;
  measures(): Promise<ReadonlyMap<string, IRegionMeasure>>;
  surface(regionId: string, placement: IPlacement | null): Promise<IPlacedSurface>;
  cells(
    region: IRegionNode,
    colors: Record<string, string>,
    placement: IPlacement
  ): Promise<ICellVolume | null>;
}

export interface IShowBrainRequest {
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
  'hasShell' | 'setShell' | 'startRegion' | 'addPart' | 'focusRegion' | 'settleRegion'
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
  const isFirst = !view.hasShell;
  if (isFirst) {
    view.setShell(shell.surface, root.name, isArriving);
    onShown();
  } else {
    view.startRegion();
  }

  const isWhole = region.id === root.id;
  const cells = source.cells(region, colorsByAcronym(root), placement).catch((error: unknown) => {
    if (!signal.aborted) onCellsError(region, error);
    return null;
  });

  const measures = await source.measures().catch(() => new Map<string, IRegionMeasure>());
  if (signal.aborted) return;
  const chosen = chooseParts(region, measures, budget);
  const parts = isWhole ? chosen.filter((part) => part.id !== root.id) : chosen;
  let shown = 0;
  await eachOf(parts, DOWNLOADS_AT_ONCE, async (part) => {
    if (signal.aborted) return;
    try {
      const { surface } = await source.surface(part.id, placement);
      if (signal.aborted) return;
      view.addPart(part, surface);
      shown += 1;
      if (shown === 1) onShown();
    } catch (error) {
      if (!signal.aborted) onMeshError(part, error);
    }
  });
  if (signal.aborted) return;
  view.focusRegion(isWhole);
  onArrived();
  const volume = await cells;
  if (signal.aborted) return;
  view.settleRegion({ cells: volume });
  onShown();
}
