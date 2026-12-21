import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MorphologyPackState } from '@/api/small-scale-simulator/circuit/morphology-pack';
import { SpinyMorphologyPanes } from '@/features/skeletonized-morphology-viewer/components/spiny-morphology-panes';

import { morphology, READY } from '../fixtures';

import type { TSpinyMorphologyPackStatus } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import type { ResultsSidePanel } from '@/features/scan-config/components/shared/results-layout';
import type { TSpinyMorphology } from '@/features/skeletonized-morphology-viewer/types';

const h = vi.hoisted(() => ({
  panel: null as ResultsSidePanel | null,
  morphology: null as TSpinyMorphology | null,
  status: null as TSpinyMorphologyPackStatus | null,
}));

vi.mock('@/features/scan-config/components/shared/results-layout', () => ({
  useResultsSidePanel: () => h.panel,
}));

vi.mock('@/features/skeletonized-morphology-viewer/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/skeletonized-morphology-viewer/hooks')>()),
  useSpinyPackStatus: () => h.status,
  useSpinyMorphology: () => ({ data: h.morphology, isError: false }),
  usePackBuildSeconds: () => null,
}));

vi.mock('@/features/skeletonized-morphology-viewer/components/spiny-view', () => ({
  default: () => <div data-testid="stub-3d-view" />,
}));
vi.mock('@/features/skeletonized-morphology-viewer/components/arbors-pane', () => ({
  ArborsPane: () => <div data-testid="stub-arbors" />,
}));
vi.mock('@/features/skeletonized-morphology-viewer/components/statistics-pane', () => ({
  StatisticsPane: () => <div data-testid="stub-statistics" />,
}));
vi.mock('@/features/skeletonized-morphology-viewer/components/selection-statistics', () => ({
  SelectionStatistics: () => <div data-testid="stub-selection" />,
}));

function sidePanel(open: boolean): ResultsSidePanel {
  const target = document.createElement('div');
  target.dataset.testid = 'panel-target';
  document.body.append(target);
  return {
    target,
    open,
    setOpen: vi.fn(),
    shuts: {},
    setShut: vi.fn(),
    fileStrip: null,
    panelStrip: null,
    openColumns: vi.fn(),
    sliding: false,
  };
}

const show = () =>
  render(
    <SpinyMorphologyPanes
      morphologyId="m"
      sourceBytes={null}
      meshId={null}
      entityCard={<div data-testid="stub-card" />}
    />
  );

const precedes = (first: HTMLElement, second: HTMLElement) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

beforeEach(() => {
  h.morphology = morphology();
  h.status = READY;
});

afterEach(() => {
  h.panel = null;
  document.body.innerHTML = '';
});

describe('the panes of a morphology with spines', () => {
  it('shows the 3D view over the arbors before the panel opens', async () => {
    h.panel = sidePanel(false);
    const { container } = show();
    const view = await within(container).findByTestId('stub-3d-view');
    expect(precedes(view, within(container).getByTestId('stub-arbors'))).toBe(true);
    expect(screen.getByRole('button', { name: /Selection · Statistics/ })).toBeTruthy();
    expect(screen.queryByTestId('stub-statistics')).toBeNull();
    expect(screen.queryByTestId('stub-selection')).toBeNull();
  });

  it('opens the selection over the statistics in the panel, and keeps the 3D view', async () => {
    h.panel = sidePanel(true);
    const { container } = show();
    const panel = screen.getByTestId('panel-target');
    expect(
      precedes(
        within(panel).getByTestId('stub-selection'),
        within(panel).getByTestId('stub-statistics')
      )
    ).toBe(true);
    expect(await within(container).findByTestId('stub-3d-view')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Selection · Statistics/ })).toBeNull();
  });

  it('shows the pack build once, in the 3D view over the greyed-out arbors', () => {
    h.panel = sidePanel(false);
    h.status = { state: MorphologyPackState.Building, queue_position: null };
    h.morphology = null;
    const { container } = show();
    expect(container.contains(screen.getByTestId('spiny-pack-progress'))).toBe(true);
    expect(within(container).queryByTestId('stub-arbors')).toBeNull();
    expect(screen.queryByRole('button', { name: /Selection · Statistics/ })).toBeNull();
  });

  it("shows the morphology's card under the note where it can't be shown", () => {
    h.panel = sidePanel(false);
    h.status = { state: MorphologyPackState.Failed };
    const { container } = show();
    const note = within(container).getByText("Couldn't prepare the morphology");
    expect(precedes(note, within(container).getByTestId('stub-card'))).toBe(true);
    expect(within(container).queryByTestId('stub-3d-view')).toBeNull();
    expect(screen.queryByRole('button', { name: /Selection · Statistics/ })).toBeNull();
  });
});
