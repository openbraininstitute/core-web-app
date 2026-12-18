import { render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { beforeAll, expect, test, vi } from 'vitest';

import { useSceneTablePane } from '@/features/circuit-viewer/scene-table-pane';
import CircuitDetailScene from '@/features/entities/circuit/detail-scene';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';

const fixtures = vi.hoisted(() => ({ preview: vi.fn() }));

// The scene as the real one takes the host's pane: it claims it, then draws its table there.
function SceneWithTable(props: Record<string, unknown>) {
  fixtures.preview(props);
  const pane = useSceneTablePane();
  const claim = pane?.claim;
  useEffect(() => claim?.(), [claim]);
  return (
    <>
      <p>3D scene</p>
      {pane?.target ? createPortal(<p>nodes table</p>, pane.target) : null}
    </>
  );
}
vi.mock('@/features/scan-config/components/model-preview', () => ({
  ModelPreview: SceneWithTable,
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

test('a circuit’s detail page lays its nodes table in a pane under the 3D view, with no form', async () => {
  const circuit = { id: 'c-1', type: 'circuit', name: 'Circuit' } as unknown as ICircuit;
  render(<CircuitDetailScene circuit={circuit} features={{ nodesTable: true }} />);

  expect(await screen.findByText('3D scene')).toBeTruthy();
  expect(await screen.findByText('nodes table')).toBeTruthy();
  expect(fixtures.preview).toHaveBeenLastCalledWith(
    expect.not.objectContaining({ form: expect.anything() })
  );
  expect(fixtures.preview.mock.lastCall?.[0]).toMatchObject({
    model: circuit,
    viewerFeatures: { nodesTable: true },
  });
});
